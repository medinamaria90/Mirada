"""Páginas para compartir: app/h/<pintor>-1.html por historia de nivel 1, app/h/epoca-<id>.html por época con tarjetas y
app/h/cuadro-<n>.html por día del calendario del Cuadro del día (su imagen es el recorte del detalle del paso 1, sin título ni
pintor; el enlace abre siempre el cuadro de hoy, #cuadro-del-dia).

La app es una página sin servidor y WhatsApp (o Telegram, iMessage…) no ejecuta su código: para que el enlace enseñe el
cuadro, el título y una frase, cada cosa que se comparte tiene su página estática con sus etiquetas og:. Las historias y
las épocas enseñan sus tarjetas y un botón a la app (#historia-<pintor>-1 o #epoca-<id>), para que Google tenga texto que
leer; el Cuadro del día salta a la app al momento y no se indexa (plantillas en tools/share_templates.py). También
reescribe el mapa del sitio, app/sitemap.xml (tools/sitemap.py). Se generan desde app/data/historias/, app/data/epocas/ y
app/data/catalog.json (las llama tools/sync_historias.py; también a mano: python3 -I tools/share_pages.py). La imagen es una
versión ligera del cuadro de la primera tarjeta (img/og/<nombre de la página>.jpg: WhatsApp no enseña las pesadas), que se
pinta al desplegar con tools/fetch_images.sh: python3 -I tools/share_pages.py --images <carpeta con las w*.jpg> (las deja en
su og/; necesita Pillow).
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import share_templates as tpl  # noqa: E402
import sitemap  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app")
STORIES = os.path.join(APP, "data", "historias")
ERAS = os.path.join(APP, "data", "epocas")
OUT = os.path.join(APP, "h")
SITE = "https://sfumato.dibulios.com"  # dirección principal; la antigua se pasa sola a esta (app/js/state/mudanza.js)
SHARE_LEVEL = 1  # como SHARE_LEVEL de app/js/engine/stories.js
OG_DIR = "og"  # dentro de img/: las imágenes ligeras para la vista previa
OG_MAX_SIDE = 1200  # px del lado mayor
OG_MAX_BYTES = 250 * 1024  # WhatsApp no enseña la vista previa de las imágenes pesadas
OG_QUALITIES = (82, 74, 66, 58, 50)  # se baja la calidad JPEG hasta que quepa; si ni así, se reduce el tamaño
OG_SHRINK = 0.85

ERA_PREFIX = "epoca-"  # como eraRoute de app/js/ui/router.js
CUADRO_PREFIX = "cuadro-"
CUADRO_ROUTE = "cuadro-del-dia"  # como CUADRO_ROUTE de app/js/engine/cuadro-dia.js
CUADRO_TITLE = "Cuadro del día"
CUADRO_TEXT = "¿De quién es? Un detalle, seis pintores y cuatro intentos."
CUADRO_ALT = "Detalle de un cuadro"
CUADRO_ZOOM = 3  # el detalle del paso 1 (CUADRO_STEPS de app/js/engine/cuadro-dia.js)
CUADRO_SIDE = 1080  # lado del recorte cuadrado para la vista previa
DETAIL_DIR = "dia"  # dentro de img/: el detalle de cada día para los pasos 1 y 2 del juego (img/dia/<n>.jpg)
DETAIL_ZOOM = 1.6  # el recorte del paso 2, que contiene el del paso 1 (WIDE_ZOOM de app/js/engine/cuadro-calendar.js)
DETAIL_SIDE = 1200  # px: el detalle del paso 1 (0,53 del recorte) queda a 1,52 px de imagen por px CSS en un marco de 420 px
DETAIL_QUALITIES = (74, 68, 62, 56, 50)
DETAIL_MAX_BYTES = 250 * 1024


def read_json(*parts):
    with open(os.path.join(*parts), encoding="utf8") as f:
        return json.load(f)


def shared_cards():
    """[(pintor, nombre, nivel, primera tarjeta, obra)] de las historias que se comparten."""
    cat = read_json(APP, "data", "catalog.json")
    works = {w["id"]: w for w in cat["artworks"]}
    artists = {a["id"]: a for a in cat["artists"]}
    index = read_json(STORIES, "index.json")
    out = []
    for artist_id, levels in sorted(index.items()):
        if SHARE_LEVEL not in levels or artist_id not in artists:
            continue
        story = read_json(STORIES, f"{artist_id}.json")
        lv = next(l for l in story["levels"] if l["level"] == SHARE_LEVEL)
        card = lv["cards"][0]
        work = works.get(card["artwork"])
        if work:
            out.append((artist_id, artists[artist_id]["name"], lv, card, work))
    return out


def shared_eras():
    """[(movimiento, obra de su primera tarjeta, nombre del pintor)] de las épocas con tarjetas."""
    cat = read_json(APP, "data", "catalog.json")
    works = {w["id"]: w for w in cat["artworks"]}
    artists = {a["id"]: a for a in cat["artists"]}
    movements = {m["id"]: m for m in cat["movements"]}
    out = []
    for movement_id in sorted(read_json(ERAS, "index.json")):
        cards = read_json(ERAS, f"{movement_id}.json").get("cards") or []
        work = works.get(cards[0]["artwork"]) if cards else None
        if movement_id in movements and work:
            out.append((movements[movement_id], work, artists[work["artistId"]]["name"]))
    return out


def shared_items():
    """[(nombre sin extensión, título, frase, obra, pintor de la obra, ruta de la app)] de todo lo que se comparte."""
    items = [
        (f"{artist_id}-{SHARE_LEVEL}", lv.get("title") or name, card["text"], work, name, f"historia-{artist_id}-{SHARE_LEVEL}")
        for artist_id, name, lv, card, work in shared_cards()
    ]
    items += [
        (f"{ERA_PREFIX}{m['id']}", m["name"], m["blurb"], work, painter, f"{ERA_PREFIX}{m['id']}")
        for m, work, painter in shared_eras()
    ]
    return items


def cuadro_items():
    """[(nombre sin extensión, obra, foco del detalle)] de los días del calendario del Cuadro del día."""
    path = os.path.join(APP, "data", "dia", "index.json")
    if not os.path.isfile(path):
        return []
    works = {w["id"]: w for w in read_json(APP, "data", "catalog.json")["artworks"]}
    return [(f"{CUADRO_PREFIX}{d['n']}", works[d["artwork"]], d["focus"]) for d in read_json(path)["days"] if d["artwork"] in works]


def crop_rect(ratio, focus, zoom):
    """Como cropRect de app/js/engine/cuadro-calendar.js en un marco cuadrado: [x0, y0, x1, y1] de 0 a 1."""
    rw, rh = (1 / ratio, 1.0) if ratio > 1 else (1.0, ratio)
    rw, rh = rw / zoom, rh / zoom
    cx = min(max(focus[0], rw / 2), 1 - rw / 2)
    cy = min(max(focus[1], rh / 2), 1 - rh / 2)
    return cx - rw / 2, cy - rh / 2, cx + rw / 2, cy + rh / 2


def build_pages():
    """{nombre de archivo: html} de todo lo que se comparte."""
    cat = read_json(APP, "data", "catalog.json")
    works = {w["id"]: w for w in cat["artworks"]}
    artists = {a["id"]: a for a in cat["artists"]}
    movements = {m["id"]: m for m in cat["movements"]}
    pages = {}

    def head(stem, title, text, alt):
        return tpl.head_fields(title, text, page_url(f"{stem}.html"), f"{SITE}/img/{OG_DIR}/{stem}.jpg", alt)

    for artist_id, name, lv, card, work in shared_cards():
        stem, artist = f"{artist_id}-{SHARE_LEVEL}", artists[artist_id]
        title = lv.get("title") or name
        movement = movements.get(artist.get("movementId"), {})
        pages[f"{stem}.html"] = tpl.article_page(
            head(stem, title, card["text"], tpl.caption(work, name)), tpl.STORY_KICKER,
            tpl.artist_meta(artist, movement.get("name")),
            tpl.cards_html(lv["cards"], works, artists, f"../img/{OG_DIR}/{stem}.jpg"),
            f"historia-{stem}", tpl.STORY_CTA,
        )
    for m, work, painter in shared_eras():
        stem = f"{ERA_PREFIX}{m['id']}"
        cards = read_json(ERAS, f"{m['id']}.json")["cards"]
        pages[f"{stem}.html"] = tpl.article_page(
            head(stem, m["name"], m["blurb"], tpl.caption(work, painter)), tpl.ERA_KICKER, tpl.era_meta(m),
            tpl.cards_html(cards, works, artists, f"../img/{OG_DIR}/{stem}.jpg"), stem, tpl.ERA_CTA,
        )
    for stem, _work, _focus in cuadro_items():
        pages[f"{stem}.html"] = tpl.redirect_page(head(stem, CUADRO_TITLE, CUADRO_TEXT, CUADRO_ALT), CUADRO_ROUTE)
    return pages


def page_url(fname):
    return f"{SITE}/h/{fname}"


def indexable_pages(pages):
    """Las páginas de app/h/ que van al mapa del sitio: todas menos las del Cuadro del día (no se indexan)."""
    return sorted(f for f in pages if not f.startswith(CUADRO_PREFIX))


def save_light(src, dst, crop=None):
    """Copia ligera de src en dst: lado mayor de OG_MAX_SIDE px como mucho y menos de OG_MAX_BYTES. Devuelve los bytes.
    crop: (x0, y0, x1, y1) de 0 a 1, el trozo de la imagen que se guarda (el detalle del Cuadro del día)."""
    from PIL import Image  # solo al desplegar (fetch_images.sh se asegura de que esté)

    with Image.open(src) as im:
        im = im.convert("RGB")
        if crop:
            W, H = im.size
            im = im.crop((round(crop[0] * W), round(crop[1] * H), round(crop[2] * W), round(crop[3] * H)))
            im = im.resize((CUADRO_SIDE, CUADRO_SIDE), Image.LANCZOS)
        side = OG_MAX_SIDE
        while True:
            im.thumbnail((side, side), Image.LANCZOS)
            for q in OG_QUALITIES:
                im.save(dst, "JPEG", quality=q, optimize=True, progressive=True)
                size = os.path.getsize(dst)
                if size <= OG_MAX_BYTES:
                    return size
            side = int(side * OG_SHRINK)


def save_detail(src, dst, crop):
    """El detalle de los pasos 1 y 2 del Cuadro del día: el recorte del paso 2 a DETAIL_SIDE px (unos 200 KB frente a los
    1-3 MB de la imagen HD entera)."""
    from PIL import Image

    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with Image.open(src) as im:
        im = im.convert("RGB")
        W, H = im.size
        im = im.crop((round(crop[0] * W), round(crop[1] * H), round(crop[2] * W), round(crop[3] * H)))
        side = min(DETAIL_SIDE, max(im.size))
        im = im.resize((side, round(side * im.size[1] / im.size[0])), Image.LANCZOS)
        for q in DETAIL_QUALITIES:  # se baja la calidad hasta que quepa en DETAIL_MAX_BYTES (las pinceladas pesan)
            im.save(dst, "JPEG", quality=q, optimize=True, progressive=True)
            if os.path.getsize(dst) <= DETAIL_MAX_BYTES:
                break
    return os.path.getsize(dst)


def make_images(img_dir):
    """Pinta <img_dir>/og/<página>.jpg desde las imágenes de img_dir (en el despliegue, app/img). Devuelve cuántas.
    Con MIRADA_BUILD_CACHE reutiliza las ya pintadas si no cambió nada de lo que las determina (tools/build_cache.py)."""
    import PIL

    from build_cache import FileCache, key_of, sha_file

    out = os.path.join(img_dir, OG_DIR)
    detail_dir = os.path.join(img_dir, DETAIL_DIR)
    os.makedirs(out, exist_ok=True)
    cache = FileCache("compartir")
    params = key_of(sha_file(os.path.abspath(__file__)), PIL.__version__)
    made, missing = 0, []
    for stem, _title, _text, work, _painter, _route in shared_items():
        src = os.path.join(img_dir, os.path.basename(work["img"]))
        if not os.path.isfile(src):
            missing.append(work["id"])
            continue
        dst = os.path.join(out, f"{stem}.jpg")
        key = key_of(params, "og", sha_file(src))
        if not cache.fetch(key, [dst]):
            save_light(src, dst)
            cache.store(key, [dst])
        made += 1
    for stem, work, focus in cuadro_items():
        name = os.path.basename(work["img"])
        hd = os.path.join(img_dir, "hd", name)  # el detalle, de la HD si la hay (la de 1200 px se ve borrosa tan ampliada)
        src = hd if os.path.isfile(hd) else os.path.join(img_dir, name)
        if not os.path.isfile(src):
            missing.append(work["id"])
            continue
        ratio = work["w"] / work["h"]
        preview, detail = crop_rect(ratio, focus, CUADRO_ZOOM), crop_rect(ratio, focus, DETAIL_ZOOM)
        dsts = [os.path.join(out, f"{stem}.jpg"), os.path.join(detail_dir, f"{stem[len(CUADRO_PREFIX):]}.jpg")]
        key = key_of(params, "dia", sha_file(src), preview, detail)
        os.makedirs(detail_dir, exist_ok=True)
        if not cache.fetch(key, dsts):
            save_light(src, dsts[0], preview)
            save_detail(src, dsts[1], detail)
            cache.store(key, dsts)
        made += 1
    print(f"{made} imágenes para compartir -> {out} ({cache.summary()})")
    if missing:
        print(f"sin imagen de origen: {', '.join(missing)}", file=sys.stderr)
    cache.prune()
    return made


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--images":
        make_images(sys.argv[2])
        return
    pages = build_pages()
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if old.endswith(".html") and old not in pages:
            os.remove(os.path.join(OUT, old))
    for fname, text in pages.items():
        with open(os.path.join(OUT, fname), "w", encoding="utf8") as f:
            f.write(text)
    print(f"{len(pages)} páginas para compartir -> app/h/")
    sitemap.write(APP, SITE, [f"h/{f}" for f in indexable_pages(pages)])


if __name__ == "__main__":
    main()
