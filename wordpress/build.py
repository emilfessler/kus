#!/usr/bin/env python3
"""Assemble le thème WordPress KUS : dist/kus/ et dist/kus.zip (à téléverser dans WordPress).

    python3 wordpress/build.py

- wordpress/theme/   -> fichiers PHP du thème
- racine du dépôt    -> site/ (HTML, CSS, JS, images, 3D), sans les photos produits ni portraits :
                        elles vont dans la médiathèque WordPress via Produits > Importer KUS
- catalogue.js, designers.js -> import/*.json (photos en adresse complète sur GitHub Pages)
"""
import json
import shutil
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
THEME = ROOT / "wordpress" / "theme"
DIST = ROOT / "dist"
OUT = DIST / "kus"
# Adresse publique des photos à importer (site statique publié depuis main)
PUBLIC = "https://emilfessler.github.io/kus/"

SITE_FILES = ["index.html", "categorie.html", "produit.html", "designer.html",
              "styles.css", "produit.css", "categorie.css", "designer.css",
              "catalogue-ui.js", "categorie.js", "produit.js", "designer.js", "main.js",
              "chair3d.js", "cats3d.js", "stool3d.js"]
SKIP_ASSETS = {"p", "d"}


def read_js_array(path: Path) -> list:
    s = path.read_text(encoding="utf-8")
    return json.loads(s[s.index("["): s.rindex("]") + 1])


def absolute(url):
    if not url or url.startswith(("http://", "https://")):
        return url
    return PUBLIC + url


def main() -> int:
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(THEME, OUT)

    site = OUT / "site"
    site.mkdir()
    for name in SITE_FILES:
        shutil.copy2(ROOT / name, site / name)
    shutil.copytree(ROOT / "assets", site / "assets",
                    ignore=lambda d, names: [n for n in names if Path(d) == ROOT / "assets" and n in SKIP_ASSETS])

    catalogue = read_js_array(ROOT / "catalogue.js")
    for p in catalogue:
        p["imgs"] = [absolute(u) for u in p["imgs"]]
    designers = read_js_array(ROOT / "designers.js")
    for d in designers:
        d["img"] = absolute(d.get("img"))
    (OUT / "import").mkdir()
    for name, data in (("catalogue", catalogue), ("designers", designers)):
        (OUT / "import" / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    zpath = DIST / "kus.zip"
    zpath.unlink(missing_ok=True)
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(OUT.rglob("*")):
            if f.is_file() and f.name != ".DS_Store":
                z.write(f, Path("kus") / f.relative_to(OUT))
    size = zpath.stat().st_size / 1e6
    print(f"{zpath.relative_to(ROOT)} : {size:.1f} Mo — {len(catalogue)} produits, {len(designers)} designers")
    return 0


if __name__ == "__main__":
    sys.exit(main())
