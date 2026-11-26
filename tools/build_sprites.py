"""Cut pet sprites out of the character sheet and render idle-animation strips.

Usage (from the repo root, needs Pillow):
    python tools/build_sprites.py            # build the sprite strips
    python tools/build_sprites.py --stills   # also export clean still cut-outs to art/stills/
                                             # (source images for SpriteCook animation)

Reads art/devpet-sheet.webp and writes client/public/sprites/<species>/<name>.png:
one horizontal strip of square frames, which is the format PetSprite expects.

If a hand-made or SpriteCook animation of a drawing exists at art/animated/<crop>.png
(e.g. art/animated/cat.png) it is copied as-is to every sheet that uses that
drawing (see art/spritecook-assets.json). Otherwise a light procedural
idle is rendered from the still artwork: breathing for pets, a wobble for eggs.
"""

import shutil
import sys
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "art" / "devpet-sheet.webp"
OUT_DIR = ROOT / "client" / "public" / "sprites"

FRAME_SIZE = 160  # matches the pet screen display size, so no scaling there
FRAMES = 4
PADDING = 0.08  # empty margin around the character, as a fraction of the frame

# (left, top, right, bottom) boxes in the 1536x1024 sheet.
CROPS = {
    "dog": (25, 125, 215, 330),
    "cat": (245, 125, 440, 330),
    "owl": (465, 120, 655, 330),
    "egg": (35, 528, 175, 670),
    "dog_baby": (230, 500, 390, 665),
    "dog_teen": (470, 430, 665, 665),
    "dog_adult": (720, 415, 945, 665),
    "form_coder": (1005, 480, 1160, 665),
    "form_night_owl": (1185, 470, 1350, 665),
    "form_debugger": (1365, 470, 1515, 665),
}

# Extra drawings that aren't in the character sheet: SpriteCook generations made
# with the sheet's art as style references (see art/spritecook-assets.json).
# Already transparent pixel art, cut from art/generated/cat_owl_stages_sheet.png.
GENERATED_DIR = ROOT / "art" / "generated"
GENERATED = ("cat_baby", "cat_teen", "owl_baby", "owl_teen")

# Which drawing each species/stage uses.
SPRITES = {
    "dog": {"egg": "egg", "baby": "dog_baby", "teen": "dog_teen", "adult": "dog_adult"},
    "cat": {"egg": "egg", "baby": "cat_baby", "teen": "cat_teen", "adult": "cat"},
    "owl": {"egg": "egg", "baby": "owl_baby", "teen": "owl_teen", "adult": "owl"},
}

# Special adult forms the sheet has art for, written as <species>/<form>.png.
# Other species/form combinations fall back to the plain adult sheet in the app.
FORM_SPRITES = {
    "dog": {"clean-coder": "form_coder"},
    "owl": {"night-owl": "form_night_owl"},
    "cat": {"debugger": "form_debugger"},
}

# A pixel counts as background when it is light and bluish. The sheet's
# backdrop is a pale lavender, while the characters' whites are warm (the egg's
# pale outline would otherwise let the fill leak inside it). Dark outlines stop
# the flood fill from the crop edges.
BACKGROUND_MIN_CHANNEL = 190
BACKGROUND_MIN_BLUE_TINT = 4  # blue minus red
# The sheet's panel borders are a mid lavender; they count as background too.
BORDER_MIN_CHANNEL = 140
BORDER_MIN_BLUE_TINT = 25


def is_background(r, g, b):
    lightest, tint = min(r, g, b), b - r
    backdrop = lightest >= BACKGROUND_MIN_CHANNEL and tint >= BACKGROUND_MIN_BLUE_TINT
    border = lightest >= BORDER_MIN_CHANNEL and tint >= BORDER_MIN_BLUE_TINT
    return backdrop or border


def remove_background(img):
    """Flood-fills light pixels reachable from the edges to transparent."""
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    seen = bytearray(w * h)
    queue = deque((x, y) for x in range(w) for y in (0, h - 1))
    queue.extend((x, y) for y in range(h) for x in (0, w - 1))

    while queue:
        x, y = queue.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        r, g, b, _ = px[x, y]
        if not is_background(r, g, b):
            continue
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                queue.append((nx, ny))
    return img


def keep_largest_shape(img):
    """Drops everything not connected to the biggest opaque blob.

    This strips the decorations around each character in the sheet
    (bones, hearts, stars, sparkles) while keeping the character itself.
    """
    w, h = img.size
    alpha = img.getchannel("A").load()
    label = [0] * (w * h)
    sizes = {}
    next_label = 0

    for start in range(w * h):
        sx, sy = start % w, start // w
        if label[start] or not alpha[sx, sy]:
            continue
        next_label += 1
        label[start] = next_label
        stack = [start]
        count = 0
        while stack:
            i = stack.pop()
            count += 1
            x, y = i % w, i // w
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                j = ny * w + nx
                if 0 <= nx < w and 0 <= ny < h and not label[j] and alpha[nx, ny]:
                    label[j] = next_label
                    stack.append(j)
        sizes[next_label] = count

    biggest = max(sizes, key=sizes.get)
    px = img.load()
    for i, lab in enumerate(label):
        if lab and lab != biggest:
            px[i % w, i // w] = (0, 0, 0, 0)
    return img.crop(img.getbbox())


def fit_to_frame(img):
    """Scales the character into a square frame, centred and standing on the bottom edge."""
    inner = round(FRAME_SIZE * (1 - 2 * PADDING))
    scale = inner / max(img.size)
    img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    return img


def place(frame_img, dx=0, dy=0):
    frame = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
    margin = round(FRAME_SIZE * PADDING)
    x = (FRAME_SIZE - frame_img.width) // 2 + dx
    y = FRAME_SIZE - margin - frame_img.height + dy
    frame.alpha_composite(frame_img, (x, y))
    return frame


def breathing_frames(char):
    """Squash-and-stretch idle: the body widens slightly as it settles, feet stay planted."""
    frames = []
    for sx, sy in ((1.0, 1.0), (1.015, 0.98), (1.03, 0.965), (1.015, 0.98)):
        size = (round(char.width * sx), round(char.height * sy))
        frames.append(place(char.resize(size, Image.LANCZOS)))
    return frames


def wobble_frames(egg):
    """Egg rocks side to side around its base."""
    frames = []
    for angle in (0, 4, 0, -4):
        # Pad so rotation never clips, then rotate around the bottom centre.
        pad = Image.new("RGBA", (egg.width * 2, egg.height * 2), (0, 0, 0, 0))
        pad.alpha_composite(egg, (egg.width // 2, 0))
        rotated = pad.rotate(angle, resample=Image.BICUBIC, center=(egg.width, egg.height))
        frames.append(place(rotated.crop(rotated.getbbox())))
    return frames


def strip(frames):
    sheet = Image.new("RGBA", (FRAME_SIZE * len(frames), FRAME_SIZE), (0, 0, 0, 0))
    for i, frame in enumerate(frames):
        sheet.alpha_composite(frame, (i * FRAME_SIZE, 0))
    return sheet


STILLS_DIR = ROOT / "art" / "stills"
ANIMATED_DIR = ROOT / "art" / "animated"


def main():
    sheet = Image.open(SHEET)
    cutouts = {name: keep_largest_shape(remove_background(sheet.crop(box))) for name, box in CROPS.items()}
    for name in GENERATED:
        small = keep_largest_shape(Image.open(GENERATED_DIR / f"{name}.png").convert("RGBA"))
        # Small true pixel art: double it with nearest-neighbour first so it stays crisp when fitted.
        cutouts[name] = small.resize((small.width * 2, small.height * 2), Image.NEAREST)

    if "--stills" in sys.argv:
        STILLS_DIR.mkdir(parents=True, exist_ok=True)
        for name, cutout in cutouts.items():
            target = STILLS_DIR / f"{name}.png"
            cutout.save(target, optimize=True)  # native size, transparent background
            print(f"wrote {target.relative_to(ROOT)} ({cutout.width}x{cutout.height})")

    characters = {name: fit_to_frame(cutout) for name, cutout in cutouts.items()}

    sheets = [
        (species, stage, crop) for species, stages in SPRITES.items() for stage, crop in stages.items()
    ] + [(species, form, crop) for species, forms in FORM_SPRITES.items() for form, crop in forms.items()]

    for species, name, crop in sheets:
        target = OUT_DIR / species / f"{name}.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        animated = ANIMATED_DIR / f"{crop}.png"
        if animated.exists():
            shutil.copyfile(animated, target)
            print(f"copied {animated.relative_to(ROOT)} -> {target.relative_to(ROOT)}")
            continue
        char = characters[crop]
        frames = wobble_frames(char) if name == "egg" else breathing_frames(char)
        assert len(frames) == FRAMES
        strip(frames).save(target, optimize=True)
        print(f"wrote {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
