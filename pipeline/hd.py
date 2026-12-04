"""Imágenes HD de las obras que las historias enseñan en detalle (`region` o `focus` con zoom grande) y de las del Cuadro del día
(contenido/cuadro-del-dia/calendario.json: su detalle del paso 1 se ve a zoom ×3).

La imagen normal de la app (1200 px, pack.py) se queda corta para un trozo de la obra a sangre: un panel del tríptico de El
Bosco saldría a 0,7 píxeles de imagen por píxel CSS. Este paso calcula, con tools/nitidez.py, qué obras de
contenido/historias/ bajan de MIN_DENSITY y qué lado mayor necesitan para llegar a HD_DENSITY (hasta HD_MAX_SIDE), baja de
Commons la miniatura justa y las empaqueta en <out>/app-img-hd.zip (+ .sha256), que run.sh sube a la release catalogo-img.
Escribe catalogo/hd.json ({id: {archivo, w, h, bytes}}): lo lee tools/catalog_from_pipeline.py para que la app sepa qué obras
tienen HD (img/hd/<id>.jpg). Log en pipeline/logs/hd.txt.
Uso: hd.py --out <carpeta>   (código 0 = bien, 1 = algún fallo: no se sube nada)
"""
import glob, hashlib, io, json, os, sys, urllib.parse, zipfile
from PIL import Image, ImageOps
from lib import *

sys.path.insert(0, os.path.join(ROOT, "tools"))
import nitidez as N  # noqa: E402
import sync_cuadro_dia as C  # noqa: E402  (detalle del paso 1 del Cuadro del día)

MAX_PIXELS = 120_000_000           # tope de seguridad al abrir lo que llega de Commons
MAX_BYTES = 60_000_000
MAX_JPEG = 2_500_000               # peso máximo de cada HD: si se pasa, baja la calidad
QUALITIES = (82, 78, 74, 70)
STEPS = [1280, 1920, 2560, 3840]   # anchos de miniatura estándar de Commons
PREVIOUS_ZIP = "https://github.com/medinamaria90/Mirada/releases/download/catalogo-img/app-img-hd.zip"
MAX_PREVIOUS_ZIP = 600_000_000     # tope del paquete HD anterior (hoy ~210 MB)
Image.MAX_IMAGE_PIXELS = MAX_PIXELS

log = print  # main() lo cambia por el log de pipeline/logs/hd.txt (importar el módulo no lo pisa)


def needs():
    """{id: lado mayor necesario} de las obras con algún detalle que la imagen de 1200 px no da nítido."""
    sel = {e["id"]: e for e in load(os.path.join(CAT, "seleccion.json"), [])}
    out = {}
    for path in sorted(glob.glob(os.path.join(ROOT, "contenido", "historias", "*.json"))):
        with open(path, encoding="utf-8") as f:
            story = json.load(f)
        for lv in story.get("levels", []):
            for c in lv.get("cards", []):
                e = sel.get(c.get("artwork"))
                if not e or not N.is_detail(c):
                    continue
                W, H = e["srcW"], e["srcH"]
                if N.density(c, *N.served(W, H)) >= N.MIN_DENSITY:
                    continue
                side = min(N.side_needed(c, W, H), N.HD_MAX_SIDE, max(W, H))
                if side > N.APP_SIDE:
                    out[e["id"]] = max(out.get(e["id"], 0), side)
    # Cuadro del día: el detalle del paso 1 (zoom ×3 en un marco cuadrado) pide HD_DENSITY píxeles por píxel CSS.
    for d in load(C.SRC, {}).get("days", []):
        e = sel.get(d.get("artwork"))
        if not e or not d.get("focus"):
            continue
        W, H = e["srcW"], e["srcH"]
        full = C.density(W, H, d["focus"], C.ZOOM_STEPS[0])
        side = min(int(-(-max(W, H) * N.HD_DENSITY / full // 100) * 100), N.HD_MAX_SIDE, max(W, H))
        if side > N.APP_SIDE:
            out[e["id"]] = max(out.get(e["id"], 0), side)
    return out, sel


def thumb_url(e, side):
    W, H = e["srcW"], e["srcH"]
    need = -(-side * W // max(W, H))
    width = next((s for s in STEPS if s >= need), STEPS[-1])
    if width >= W:  # el original, si es JPEG o PNG; si no (TIFF…), la miniatura estándar más grande que haya
        width = W if e.get("mime") in ("image/jpeg", "image/png") else max([s for s in STEPS if s < W] or [W])
    q = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": "2", "prop": "imageinfo",
                                "titles": "File:" + e["archivo"], "iiprop": "url|size", "iiurlwidth": width})
    ii = (get_json("https://commons.wikimedia.org/w/api.php?" + q)["query"]["pages"][0].get("imageinfo") or [None])[0]
    if not ii:
        raise RuntimeError("sin imageinfo")
    return ii.get("thumburl") or ii["url"]


def fallback_sides(side):
    """El lado pedido y, por si Commons no da esa miniatura, los anchos estándar menores que aún superan la imagen normal
    (si se quedan cortos para el detalle, tools/sync_cuadro_dia.py y sync_historias lo avisan)."""
    return [side] + [s for s in sorted(STEPS, reverse=True) if N.APP_SIDE < s < side]


class Previous:
    """Paquete HD ya publicado: si Commons deja de dar una miniatura (422 en todos los anchos), se reutiliza la HD anterior
    de esa obra en vez de no subir nada. Se baja una sola vez y solo si hace falta."""
    def __init__(self, folder):
        self.path, self.zip = os.path.join(folder, "previo.zip"), None

    def image(self, wid, archivo, hd_meta):
        old = hd_meta.get(wid)
        if not old or old.get("archivo") != archivo:  # otra imagen de origen: la HD anterior ya no vale
            return None
        if self.zip is None:
            raw = http(PREVIOUS_ZIP, binary=True, timeout=600)
            if len(raw) > MAX_PREVIOUS_ZIP:
                raise ValueError("paquete HD anterior demasiado grande")
            with open(self.path, "wb") as f:
                f.write(raw)
            self.zip = zipfile.ZipFile(self.path)
        data = self.zip.read(wid + ".jpg")
        with Image.open(io.BytesIO(data), formats=["JPEG"]) as im:
            return data, im.size, "previa"


def make(raw, side):
    """JPEG a lado mayor `side` (sin ampliar), sin metadatos, con la calidad más alta que quepa en MAX_JPEG."""
    if len(raw) > MAX_BYTES:
        raise ValueError("fichero demasiado grande")
    with Image.open(io.BytesIO(raw), formats=["JPEG", "PNG"]) as im:
        im.verify()
    with Image.open(io.BytesIO(raw), formats=["JPEG", "PNG"]) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.thumbnail((side, side), Image.LANCZOS)
    for q in QUALITIES:
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=q, progressive=True, optimize=True, subsampling="4:2:0")
        if buf.tell() <= MAX_JPEG:
            break
    return buf.getvalue(), im.size, q


def main():
    global log
    log = Log("hd")
    out = sys.argv[sys.argv.index("--out") + 1]
    os.makedirs(out, exist_ok=True)
    want, sel = needs()
    log(f"obras con detalle que piden HD: {len(want)}")
    meta, bad = {}, []
    old_meta, previous = load(os.path.join(CAT, "hd.json"), {}), Previous(out)
    zpath = os.path.join(out, "app-img-hd.zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_STORED) as z:
        for wid, side in sorted(want.items()):
            e = sel[wid]
            got, errors = None, []
            for s in fallback_sides(side):  # Commons a veces no genera la miniatura grande (422): se prueba la siguiente
                try:
                    got = make(http(thumb_url(e, s), binary=True, timeout=300), s)
                    break
                except Exception as ex:
                    errors.append(f"{s}: {str(ex)[:120]}")
            if not got:
                try:
                    got = previous.image(wid, e["archivo"], old_meta)
                except Exception as ex:
                    errors.append(f"HD anterior: {str(ex)[:120]}")
                if got:
                    log(f"aviso {wid} Commons no da miniatura ({errors[0]}); se reutiliza la HD anterior")
                    errors = []
            if not got:
                bad.append(wid); log(f"FALLO {wid} {' | '.join(errors)}"); continue
            data, (w, h), q = got
            if errors:
                log(f"aviso {wid} sin miniatura de {side} px ({errors[0]}); se usa una menor")
            zi = zipfile.ZipInfo(wid + ".jpg", date_time=(2026, 1, 1, 0, 0, 0))
            zi.external_attr = 0o644 << 16
            z.writestr(zi, data)
            meta[wid] = dict(archivo=e["archivo"], w=w, h=h, bytes=len(data))
            log(f"ok   {wid:11} {e.get('pintorId', ''):14} pide {side} px -> {w}x{h} q{q} {len(data)//1024} KB")
    digest = hashlib.sha256(open(zpath, "rb").read()).hexdigest()
    with open(os.path.join(out, "app-img-hd.sha256"), "w") as f:
        f.write(f"{digest}  app-img-hd.zip\n")
    total = sum(m["bytes"] for m in meta.values())
    log(f"hd: {len(meta)} imágenes, {total/1e6:.1f} MB, fallos {len(bad)}, sha256 {digest[:16]}…")
    if bad:
        return 1
    save(os.path.join(CAT, "hd.json"), dict(sorted(meta.items())))
    return 0


if __name__ == "__main__":
    sys.exit(main())
