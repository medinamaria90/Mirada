"""Mapa del sitio para los buscadores: app/sitemap.xml, con la portada, la privacidad y las páginas de app/h/ que se
indexan. Lo reescribe tools/share_pages.py cada vez que regenera esas páginas; app/robots.txt apunta a él."""
import os
from xml.sax.saxutils import escape

FILE = "sitemap.xml"
FIXED_PAGES = ("", "privacidad.html")  # rutas dentro del sitio; "" es la portada

XML = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{urls}
</urlset>
"""
URL = "  <url><loc>{loc}</loc></url>"


def build(site, paths):
    """El XML del mapa con las FIXED_PAGES y después paths (rutas dentro del sitio, sin barra inicial)."""
    urls = "\n".join(URL.format(loc=escape(f"{site}/{p}")) for p in (*FIXED_PAGES, *paths))
    return XML.format(urls=urls)


def write(app_dir, site, paths):
    with open(os.path.join(app_dir, FILE), "w", encoding="utf8") as f:
        f.write(build(site, paths))
