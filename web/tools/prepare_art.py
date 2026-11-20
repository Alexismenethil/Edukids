"""Copia el arte del juego al panel docente (web/public/art) para que el panel se vea del mismo mundo.

- Personajes: de cada SVG maestro (android/art-src/characters) deja una sola expresión de ojos y de boca
  y quita las demás, así cada archivo es una pose lista para la web.
- Paisaje: las capas de la portada (el valle de Huamanga) y las de los mundos de cada mecánica.
- Interfaz: iconos de áreas y mecánicas, y las letras tejidas del logotipo.

Uso: python3 web/tools/prepare_art.py   (desde la raíz del repositorio)
"""
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GAME = ROOT / "android"
OUT = ROOT / "web" / "public" / "art"

# personaje → { nombre del archivo: (ojos, boca) }
POSES = {
    "quwi": {
        "quwi": ("eyes_open", "mouth_smile"),
        "quwi-feliz": ("eyes_happy", "mouth_open"),
        "quwi-asombro": ("eyes_star", "mouth_open"),
        "quwi-ups": ("eyes_squeeze", "mouth_o"),
    },
    "atoq": {"atoq": ("eyes_open", "mouth_grin"), "atoq-risa": ("eyes_happy", "mouth_laugh")},
    "caiman": {"coco": ("eyes_happy", None), "coco-asombro": ("eyes_wow", None)},
    "sisa": {"sisa": ("eyes_happy", "mouth_smile")},
    "condor": {"kuntur": (None, None)},
    "tunki": {"tunki": (None, None)},
    "humbi": {"humbi": (None, None)},
}

PART = re.compile(r'(<g id="part_(eyes|mouth)_[a-z_0-9]+"[^>]*>.*?</g>)', re.S)


def keep_pose(svg: str, eyes: str | None, mouth: str | None) -> str:
    """Quita los grupos part_eyes_* y part_mouth_* que no son la pose pedida."""

    def choose(match: re.Match) -> str:
        block = match.group(1)
        name = re.match(r'<g id="part_([a-z_0-9]+)"', block).group(1)
        wanted = eyes if name.startswith("eyes") else mouth
        if wanted is None:
            return block if name in ("eyes_open", "mouth_smile") else ""
        return block if name == wanted else ""

    # Los grupos de expresión no se anidan dentro de otros part_*: basta con un reemplazo no codicioso.
    return PART.sub(choose, svg)


def characters() -> None:
    target = OUT / "characters"
    target.mkdir(parents=True, exist_ok=True)
    for character, poses in POSES.items():
        source = (GAME / "art-src" / "characters" / f"{character}.svg").read_text(encoding="utf-8")
        for name, (eyes, mouth) in poses.items():
            svg = keep_pose(source, eyes, mouth)
            svg = re.sub(r"<!--.*?-->", "", svg, flags=re.S)
            (target / f"{name}.svg").write_text(svg, encoding="utf-8")


def copy(source: Path, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)


def landscapes() -> None:
    for layer in ("horizon", "hills", "village", "land", "front"):
        copy(GAME / "assets/art/worlds/cover" / f"cover_{layer}.svg", OUT / "valley" / f"{layer}.svg")
    # Las nubes del valle flotan sobre la portada del panel; los mundos de cada mecánica se convierten en
    # escenas WebP con build_scenes.py (los SVG completos pesan varios MB).
    for cloud in sorted((GAME / "assets/art/worlds/valley").glob("cloud_*.svg")):
        copy(cloud, OUT / "clouds" / cloud.name)


def interface() -> None:
    ui = GAME / "assets/art/ui"
    for svg in sorted(ui.glob("ui_icon_*.svg")):
        copy(svg, OUT / "icons" / svg.name.replace("ui_icon_", ""))
    for svg in sorted((ui / "logo").glob("ui_logo_letter_*.svg")):
        copy(svg, OUT / "logo" / svg.name.replace("ui_logo_letter_", ""))
    fonts()


# Latín con tildes, ñ, signos de apertura, comillas latinas, rayas, flechas y algunos símbolos de matemática.
UNICODES = "U+0020-007E,U+00A0-00FF,U+0152-0153,U+2013-2014,U+2018-201E,U+2022,U+2026,U+20AC,U+2190-2194,U+2212,U+00D7,U+00F7,U+2715,U+2713"


def fonts() -> None:
    """Las fuentes del juego (OFL) en WOFF2 y solo con los caracteres del español: de 1,5 MB a unos 150 KB."""
    import subprocess
    import sys

    target = ROOT / "web/public/fonts"
    target.mkdir(parents=True, exist_ok=True)
    for name in ("Fredoka-Variable", "Andika-Regular", "Andika-Bold"):
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(GAME / f"assets/fonts/{name}.ttf"),
                        f"--unicodes={UNICODES}", "--flavor=woff2", "--layout-features=*",
                        f"--output-file={target / (name + '.woff2')}"], check=True)
    for license in ("OFL-Fredoka.txt", "OFL-Andika.txt"):
        copy(GAME / "assets/fonts" / license, target / license)


if __name__ == "__main__":
    characters()
    landscapes()
    interface()
    print("Arte copiado en", OUT)
