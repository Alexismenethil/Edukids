"""Escenas del panel docente a partir de los mundos del juego (WebP livianos).

Cada tarjeta de mecánica o de capítulo es un recorte de 1280 × 720 del mundo del juego, con su cielo de
día y su personaje, igual que en la tablet. Necesita rsvg-convert y ImageMagick (magick).

Uso: python3 web/tools/build_scenes.py   (después de prepare_art.py)
"""
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORLDS = ROOT / "android" / "assets" / "art" / "worlds"
ART = ROOT / "web" / "public" / "art"
OUT = ART / "scenes"
SKY = ["#4FAEEA", "#9AD6F2", "#FFF0D6", "#FFD9AE"]
TOP, WIDTH, HEIGHT = 120, 1280, 720

# mundo → capas en orden de dibujo: (archivo, y superior del viewBox)
LAYERS = {
    "valley": [("valley_far", 250), ("valley_mid", 410), ("valley_near", 300), ("valley_ground", 596), ("valley_front", 650)],
    "canyon": [("canyon_far", 420), ("canyon_mid", 320), ("canyon_near", 200)],
    "lagoon": [("lagoon_far", 360), ("lagoon_mid", 340), ("lagoon_near", 360)],
    "jungle": [("jungle_far", 250), ("jungle_mid", 410), ("jungle_near", 300), ("jungle_ground", 596), ("jungle_front", 650)],
    "coast": [("coast_far", 250), ("coast_mid", 410), ("coast_near", 300), ("coast_ground", 596), ("coast_front", 650)],
}

# tarjeta → (mundo, desplazamiento x del recorte, personajes: (svg, ancho, x, y del pie, espejo))
SCENES = {
    "mechanic-chase": ("valley", 0, [("quwi-feliz", 150, 300, 742, False), ("atoq-risa", 330, 840, 742, True)]),
    "mechanic-bridge": ("canyon", 750, [("kuntur", 250, 820, 330, False)]),
    "mechanic-caiman": ("lagoon", 330, [("coco-asombro", 330, 990, 772, True)]),
    "mechanic-classic": ("valley", 500, [("quwi-asombro", 210, 640, 742, False)]),
    "chapter-sierra": ("cover", 400, [("quwi", 150, 760, 790, False)]),
    "chapter-selva": ("jungle", 300, [("tunki", 170, 640, 742, False)]),
    "chapter-costa": ("coast", 300, [("humbi", 170, 640, 742, False)]),
}

# Fondos sin personajes para «Probar» y la vista previa: el panel pone encima a los personajes.
WORLD_BACKGROUNDS = {
    "world-valley": ("valley", 240, []),
    "world-canyon": ("canyon", 750, []),
    "world-lagoon": ("lagoon", 330, []),
    "world-jungle": ("jungle", 300, []),
    "world-coast": ("coast", 300, []),
}

COVER = ROOT / "android" / "assets" / "art" / "worlds" / "cover"
LAYERS["cover"] = [("horizon", 190), ("hills", 400), ("village", 470), ("land", 380), ("front", 700)]


def run(*args: str) -> None:
    subprocess.run(args, check=True)


def water(canvas: Path) -> None:
    """La laguna: el juego la pinta con un sombreador; aquí, un degradado con dos brillos."""
    run("magick", str(canvas), "(", "-size", f"{WIDTH}x{HEIGHT - 520}", "gradient:#8FD3EA-#2F8DB8", ")",
        "-geometry", "+0+520", "-composite",
        "-stroke", "rgba(255,255,255,0.55)", "-strokewidth", "5", "-fill", "none",
        "-draw", "path 'M 620,600 q 40,-14 80,0 t 80,0'", "-draw", "path 'M 980,660 q 40,-14 80,0 t 80,0'",
        str(canvas))


def bridge(canvas: Path, work: Path) -> None:
    """Tablas del puente colgante entre las dos orillas, con sus cuerdas."""
    plank = work / "plank.png"
    run("rsvg-convert", "-w", "58", str(WORLDS / "canyon" / "plank_wood.svg"), "-o", str(plank))
    left, right, y, count = 250, 1030, 352, 12
    step = (right - left - 58) / (count - 1)
    run("magick", str(canvas), "-stroke", "#7A4B2A", "-strokewidth", "5", "-fill", "none",
        "-draw", f"path 'M {left},{y - 46} Q 640,{y + 40} {right},{y - 46}'", str(canvas))
    for index in range(count):
        x = int(left + index * step)
        t = (index - (count - 1) / 2) / ((count - 1) / 2)
        sag = int(44 * (1 - t * t))
        run("magick", str(canvas), str(plank), "-geometry", f"+{x}+{y - 8 + sag}", "-composite", str(canvas))
    run("magick", str(canvas), "-stroke", "#8E5A33", "-strokewidth", "4", "-fill", "none",
        "-draw", f"path 'M {left},{y} Q 640,{y + 88} {right},{y}'", str(canvas))


def swimmers(canvas: Path, characters: list, work: Path) -> None:
    """Los que nadan (Coco): el cuerpo entero y encima el agua translúcida desde la línea de flotación."""
    for svg, width, x, foot, mirror in characters:
        png = work / f"char_{svg}_{width}.png"
        run("rsvg-convert", "-w", str(width), str(ART / "characters" / f"{svg}.svg"), "-o", str(png))
        if mirror:
            run("magick", str(png), "-flop", str(png))
        height = int(subprocess.run(["magick", "identify", "-format", "%h", str(png)], check=True, capture_output=True, text=True).stdout)
        run("magick", str(canvas), str(png), "-geometry", f"+{x - width // 2}+{foot - TOP - height}", "-composite", str(canvas))
        line = foot - TOP - 64
        run("magick", str(canvas), "(", "-size", f"{WIDTH}x{HEIGHT - line}", "gradient:#62B7DA-#2F8DB8", "-alpha", "set",
            "-channel", "A", "-evaluate", "set", "78%", "+channel", ")", "-geometry", f"+0+{line}", "-composite",
            "-stroke", "rgba(255,255,255,0.85)", "-strokewidth", "5", "-fill", "none",
            "-draw", f"path 'M {x - width // 2 - 30},{line + 2} q 30,-12 60,0 t 60,0 t 60,0 t 60,0 t 60,0 t 60,0 t 60,0'",
            str(canvas))


def build(name: str, world: str, shift: int, characters: list, work: Path) -> Path:
    canvas = work / f"{name}.png"
    stops = ",".join(SKY)
    run("magick", "-size", f"{WIDTH}x{HEIGHT}", f"gradient:{SKY[0]}-{SKY[2]}", str(canvas))
    for index, (layer, top) in enumerate(LAYERS[world]):
        png = work / f"{world}_{layer}.png"
        if not png.exists():
            source = COVER / f"cover_{layer}.svg" if world == "cover" else WORLDS / world / f"{layer}.svg"
            run("rsvg-convert", str(source), "-o", str(png))
            # Las capas de los mundos se repiten a lo ancho: tres copias alcanzan para cualquier recorte.
            if world != "cover":
                run("magick", str(png), str(png), str(png), "+append", str(png))
        if world == "lagoon" and index == 2:
            water(canvas)
            swimmers(canvas, characters, work)
        run("magick", str(canvas), str(png), "-geometry", f"+{-shift}+{top - TOP}", "-composite", str(canvas))
        if world == "canyon" and index == 2:
            bridge(canvas, work)
    for svg, width, x, foot, mirror in ([] if world == "lagoon" else characters):
        png = work / f"char_{svg}_{width}.png"
        run("rsvg-convert", "-w", str(width), str(ART / "characters" / f"{svg}.svg"), "-o", str(png))
        if mirror:
            run("magick", str(png), "-flop", str(png))
        height = int(subprocess.run(["magick", "identify", "-format", "%h", str(png)], check=True, capture_output=True, text=True).stdout)
        shadow = work / f"shadow_{svg}.png"
        run("magick", "-size", f"{width}x{max(12, width // 9)}", "xc:none", "-fill", "rgba(40,30,20,0.22)",
            "-draw", f"ellipse {width // 2},{max(6, width // 18)} {int(width * 0.36)},{max(5, width // 22)} 0,360", str(shadow))
        run("magick", str(canvas), str(shadow), "-geometry", f"+{x - width // 2}+{foot - TOP - max(6, width // 18)}", "-composite", str(canvas))
        run("magick", str(canvas), str(png), "-geometry", f"+{x - width // 2}+{foot - TOP - height}", "-composite", str(canvas))
    target = OUT / f"{name}.webp"
    size = "1600x900" if name.startswith("world-") else "960x540"
    run("magick", str(canvas), "-resize", size, "-quality", "82" if name.startswith("world-") else "84", str(target))
    return target


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        for name, (world, shift, characters) in {**SCENES, **WORLD_BACKGROUNDS}.items():
            print(build(name, world, shift, characters, Path(folder)))
