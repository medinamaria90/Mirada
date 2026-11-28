"""Caché de construcción por contenido para lo que se pinta al desplegar (atlas, tamaños sueltos, imágenes para compartir).

Render guarda entre despliegues lo que se deja en $XDG_CACHE_HOME; tools/fetch_images.sh lo pasa aquí en la variable
MIRADA_BUILD_CACHE. Cada salida se guarda bajo una clave que es el sha256 de todo lo que la determina (bytes de la imagen
de origen, coordenadas, parámetros, el propio código que la pinta y la versión de Pillow): si nada de eso cambió, se copia
el archivo ya pintado, idéntico byte a byte, en vez de volver a pintarlo. Sin la variable (o con la caché vacía o
corrupta) todo se pinta como siempre: la caché solo ahorra tiempo, nunca cambia el resultado.

Al acabar bien, prune() borra las entradas de ese espacio que no se usaron en esta pasada, para que la caché no crezca con
cada paquete de imágenes nuevo.
"""
import hashlib
import os
import shutil

ENV_VAR = "MIRADA_BUILD_CACHE"
CHUNK = 1 << 20


def sha_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(CHUNK), b""):
            h.update(block)
    return h.hexdigest()


def key_of(*parts):
    """Clave de una salida a partir de las cadenas que la determinan."""
    return hashlib.sha256("\x1f".join(str(p) for p in parts).encode("utf-8")).hexdigest()


class FileCache:
    """Archivos ya pintados, por clave, en <raíz>/<espacio>/<clave>/<n>. Desactivada si la raíz es None o vacía."""

    def __init__(self, namespace, root=None):
        root = root if root is not None else os.environ.get(ENV_VAR, "")
        self.dir = os.path.join(root, namespace) if root else None
        self.used = set()
        self.hits = 0
        self.misses = 0

    def fetch(self, key, dests):
        """Copia a `dests` los archivos guardados bajo `key`. True si estaban todos; si no, no toca nada."""
        if not self.dir:
            return False
        entry = os.path.join(self.dir, key)
        srcs = [os.path.join(entry, str(i)) for i in range(len(dests))]
        if not all(os.path.isfile(s) for s in srcs):
            self.misses += 1
            return False
        for src, dst in zip(srcs, dests):
            shutil.copyfile(src, dst)
        self.used.add(key)
        self.hits += 1
        return True

    def store(self, key, dests):
        """Guarda bajo `key` una copia de los archivos `dests` recién pintados (se escribe aparte y se renombra)."""
        if not self.dir:
            return
        entry = os.path.join(self.dir, key)
        tmp = f"{entry}.tmp"
        shutil.rmtree(tmp, ignore_errors=True)
        os.makedirs(tmp)
        for i, src in enumerate(dests):
            shutil.copyfile(src, os.path.join(tmp, str(i)))
        shutil.rmtree(entry, ignore_errors=True)
        os.rename(tmp, entry)
        self.used.add(key)

    def prune(self):
        """Borra las entradas no usadas en esta pasada."""
        if not self.dir or not os.path.isdir(self.dir):
            return
        for name in os.listdir(self.dir):
            if name not in self.used:
                shutil.rmtree(os.path.join(self.dir, name), ignore_errors=True)

    def summary(self):
        return f"caché {'desactivada' if not self.dir else f'{self.hits} reutilizadas, {self.misses} nuevas'}"
