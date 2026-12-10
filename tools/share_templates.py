"""Plantillas HTML de las páginas para compartir (app/h/), las que pinta tools/share_pages.py.

Las historias y las épocas son páginas de verdad, con sus tarjetas a la vista: así Google tiene texto que leer y quien
llega desde un enlace compartido ve la historia con un botón para seguirla en la app. El Cuadro del día no enseña nada
(destriparía el juego): salta a la app al momento y no se indexa.
"""
import html

APP_NAME = "Sfumato"
APP_PITCH = "Sfumato es un juego para aprender a reconocer a los grandes pintores de un vistazo."
STORY_KICKER = "Historias de pintores"
ERA_KICKER = "Épocas de la pintura"
STORY_CTA = "Sigue la historia en Sfumato"
ERA_CTA = "Descubre esta época en Sfumato"
HOME_LINK = "Ir a Sfumato"


def esc(value):
    return html.escape(str(value), quote=True)


HEAD = """<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{title} · {app}</title>
  <meta name="description" content="{text}">{robots}
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="{app}">
  <meta property="og:locale" content="es_ES">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{text}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{image}">
  <meta property="og:image:alt" content="{alt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="color-scheme" content="light dark">
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
"""

ARTICLE = HEAD + """  <link rel="canonical" href="{url}">
  <link rel="stylesheet" href="../css/brand.css">
  <link rel="stylesheet" href="../css/compartir.css">
</head>
<body class="comp-body">
  <main class="comp">
    <p class="comp-kicker"><a href="../">{app}</a> · {kicker}</p>
    <h1>{title}</h1>
    <p class="comp-meta">{meta}</p>
{cards}
    <p><a class="comp-cta" href="../#{route}">{cta}</a></p>
    <p class="comp-pie">{pitch} <a href="../">{home}</a></p>
  </main>
</body>
</html>
"""

REDIRECT = HEAD + """  <script>location.replace('../#{route}');</script>
</head>
<body>
  <p><a href="../#{route}">{title}</a></p>
</body>
</html>
"""

FIGURE = """    <figure class="comp-fig">
      <img src="{src}" width="{w}" height="{h}" alt="{alt}" loading="{loading}" decoding="async">
      <figcaption>{caption}</figcaption>
    </figure>
"""

CARD_KICKER = "    <h2>{kicker}</h2>\n"
CARD_TEXT = "    <p class=\"comp-text\">{text}</p>\n"


def head_fields(title, text, url, image, alt):
    return dict(app=APP_NAME, title=esc(title), text=esc(text), url=esc(url), image=esc(image), alt=esc(alt))


def caption(work, painter):
    year = f" ({work['year']})" if work.get("year") else ""
    return f"{work['title']}{year}, de {painter}"


def cards_html(cards, works, artists, first_image):
    """Tarjetas en orden: el cuadro (solo si cambia respecto a la anterior), el antetítulo si lo hay y el texto.
    El primer cuadro es la imagen ligera de la vista previa; los demás, las de la app con carga diferida."""
    out, last_work = [], None
    for card in cards:
        work = works.get(card.get("artwork"))
        if work and work["id"] != last_work:
            first = last_work is None
            label = caption(work, artists[work["artistId"]]["name"])
            out.append(FIGURE.format(
                src=esc(first_image if first else f"../{work['img']}"), w=work["w"], h=work["h"], alt=esc(label),
                loading="eager" if first else "lazy", caption=esc(label),
            ))
            last_work = work["id"]
        if card.get("kicker"):
            out.append(CARD_KICKER.format(kicker=esc(card["kicker"])))
        out.append(CARD_TEXT.format(text=esc(card["text"])))
    return "".join(out)


def article_page(head, kicker, meta, cards, route, cta):
    return ARTICLE.format(
        **head, robots="", kicker=esc(kicker), meta=esc(meta), cards=cards, route=route, cta=esc(cta),
        pitch=esc(APP_PITCH), home=esc(HOME_LINK),
    )


def redirect_page(head, route):
    return REDIRECT.format(**head, robots='\n  <meta name="robots" content="noindex">', route=route)


def artist_meta(artist, movement_name):
    bits = [artist["name"]]
    if artist.get("born") and artist.get("died"):
        bits.append(f"{artist['born']}–{artist['died']}")
    if artist.get("country"):
        bits.append(artist["country"])
    if movement_name:
        bits.append(movement_name)
    return " · ".join(bits)


def era_meta(movement):
    return movement.get("period") or ""
