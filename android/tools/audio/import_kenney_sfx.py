"""Importa los efectos elegidos de los paquetes CC0 de Kenney (www.kenney.nl) al banco del juego,
como WAV mono de 16 bits con el pico ajustado para que suenen suaves y parejos.

Paquetes usados: Music Jingles, Interface Sounds, Casino Audio, Impact Sounds y RPG Audio. Se bajan
de kenney.nl/assets/<paquete> y se descomprimen en una misma carpeta. Requiere ffmpeg.

Uso, desde android/:
    python3 tools/audio/import_kenney_sfx.py <carpeta con los paquetes> assets/audio/sfx

Para cambiar un efecto, edita CHOICES (nombre en el juego → archivo del paquete y pico en dBFS) y
vuelve a correrlo; los nombres nuevos se agregan también en Sounds.NAMES (scenes/audio/sounds.gd).
"""
import glob, os, re, subprocess, sys

KENNEY, OUT = sys.argv[1], sys.argv[2]
# nombre en el juego → (archivo de Kenney, pico objetivo en dBFS)
CHOICES = {
    "tap": ("select_002.ogg", -13.0), "check": ("confirmation_001.ogg", -11.0), "card": ("card-slide-2.ogg", -14.0),
    "hint": ("question_003.ogg", -12.0), "pop": ("drop_002.ogg", -12.0),
    "correct": ("jingles_PIZZI16.ogg", -8.0), "wrong": ("jingles_PIZZI09.ogg", -10.0), "streak": ("jingles_PIZZI02.ogg", -7.5),
    "life": ("jingles_PIZZI11.ogg", -9.0), "win": ("jingles_STEEL02.ogg", -7.0), "lose": ("jingles_PIZZI01.ogg", -9.0),
    "draw": ("jingles_PIZZI15.ogg", -8.0),
    "hop": ("cloth1.ogg", -11.0), "land": ("impactSoft_medium_000.ogg", -12.0), "impact": ("impactSoft_heavy_000.ogg", -9.0),
    "plank": ("impactPlank_medium_001.ogg", -9.0), "star": ("impactGlass_light_002.ogg", -12.0), "sparkle": ("glass_001.ogg", -13.0),
    "flip": ("bookFlip3.ogg", -10.0), "stamp": ("impactWood_light_000.ogg", -11.0), "creak": ("creak2.ogg", -12.0),
    "bead": ("chips-stack-1.ogg", -11.0),
}

def peak(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    return float(re.search(r'max_volume: (-?[\d.]+) dB', out).group(1))

for name, (source, target) in CHOICES.items():
    found = glob.glob(os.path.join(KENNEY, '**', source), recursive=True)
    assert found, source
    gain = target - peak(found[0])
    out = os.path.join(OUT, f'sfx_{name}.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', found[0], '-af', f'volume={gain:.2f}dB', '-ac', '1', '-ar', '44100',
                    '-c:a', 'pcm_s16le', out], check=True)
    print(f'{name:8s} ← {source:28s} gain {gain:+.1f} dB → {peak(out):.1f} dBFS')
