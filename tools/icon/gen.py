#!/usr/bin/env python3
"""Make the raster app icons from the rendered icon, render.png.

render.png is the export of the "Icon" frame (node 2:2) of the Zirkular icon in Figma, at
1024 px. Its background is one radial gradient (the frame's paint0 below): black up to
57.2 % of a radius of 316/512 of the side, then #2D2D2D at that radius and beyond. The script
draws that gradient wherever an icon needs more room around the render than the render has,
so a smaller render on a bigger canvas has no seam.

The flat marks are vectors and live in the code of each app; this makes only the rasters.
Python's standard library only. Run from the repository root:  python3 tools/icon/gen.py
"""

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RENDER = Path(__file__).resolve().parent / "render.png"

# The background of the render: a radial gradient from the middle, as a share of the side.
GRADIENT_RADIUS = 316 / 512
GRADIENT_START = 0.572115
GRADIENT_EDGE = 0x2D
# The corner of a rounded tile, as a share of its side: the desktop icon's 180 in 824.
TILE_CORNER = 180 / 824
# The outer band of the render, as a share of its side, fades into the drawn gradient.
# The render has only background there (checked against the gradient: within 2 of 255).
FEATHER = 0.0625


def read_png(path: Path) -> tuple[int, int, list[float]]:
    """An 8-bit, non-interlaced PNG as grey values. The render is grey: R, G and B are equal."""
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", f"{path} is not a PNG"
    pos, idat, header = 8, b"", None
    while pos < len(data):
        (length,) = struct.unpack(">I", data[pos : pos + 4])
        kind, body = data[pos + 4 : pos + 8], data[pos + 8 : pos + 8 + length]
        if kind == b"IHDR":
            header = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            idat += body
        pos += 12 + length
    width, height, depth, colour, _, _, interlace = header
    assert depth == 8 and interlace == 0, "only 8-bit, non-interlaced PNGs"
    channels = {0: 1, 2: 3, 4: 2, 6: 4}[colour]
    raw = zlib.decompress(idat)
    stride = width * channels
    prev = bytearray(stride)
    grey = []
    for y in range(height):
        start = y * (stride + 1)
        kind, line = raw[start], bytearray(raw[start + 1 : start + 1 + stride])
        for i in range(stride):
            left = line[i - channels] if i >= channels else 0
            up = prev[i]
            if kind == 1:
                line[i] = (line[i] + left) & 255
            elif kind == 2:
                line[i] = (line[i] + up) & 255
            elif kind == 3:
                line[i] = (line[i] + ((left + up) >> 1)) & 255
            elif kind == 4:
                corner = prev[i - channels] if i >= channels else 0
                p = left + up - corner
                pa, pb, pc = abs(p - left), abs(p - up), abs(p - corner)
                line[i] = (line[i] + (left if pa <= pb and pa <= pc else up if pb <= pc else corner)) & 255
        if channels >= 3:
            for x in range(width):
                r, g, b = line[x * channels : x * channels + 3]
                assert r == g == b, f"{path} is not grey at {x},{y}"
        grey.extend(float(line[x * channels]) for x in range(width))
        prev = line
    return width, height, grey


def write_png(path: Path, size: int, grey: list[float], alpha: list[float] | None) -> None:
    """RGB, or RGBA when there is alpha (Tauri reads only RGBA icons)."""
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            v = max(0, min(255, round(grey[y * size + x])))
            rows += bytes((v, v, v))
            if alpha is not None:
                rows.append(max(0, min(255, round(alpha[y * size + x] * 255))))

    def chunk(kind: bytes, body: bytes) -> bytes:
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    colour = 6 if alpha is not None else 2
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, colour, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)
    print(path.relative_to(ROOT))


def weights(src: int, dst: int) -> list[list[tuple[int, float]]]:
    """For each output pixel, the source pixels it covers and how much: an area average."""
    scale = src / dst
    out = []
    for i in range(dst):
        lo, hi = i * scale, (i + 1) * scale
        taps = []
        for j in range(int(lo), min(src, math.ceil(hi))):
            share = min(hi, j + 1) - max(lo, j)
            if share > 0:
                taps.append((j, share / scale))
        out.append(taps)
    return out


def resize(size: int, grey: list[float], to: int) -> list[float]:
    taps = weights(size, to)
    across = []
    for y in range(size):
        row = grey[y * size : (y + 1) * size]
        across.append([sum(row[j] * w for j, w in t) for t in taps])
    out = []
    for t in taps:
        for x in range(to):
            out.append(sum(across[j][x] * w for j, w in t))
    return out


def gradient(dx: float, dy: float, side: float) -> float:
    """The render's background at an offset from its middle, for a render `side` pixels wide."""
    r = math.hypot(dx, dy) / (GRADIENT_RADIUS * side)
    t = 0.0 if r <= GRADIENT_START else min(1.0, (r - GRADIENT_START) / (1 - GRADIENT_START))
    return GRADIENT_EDGE * t


def compose(
    render: list[float], size: int, canvas: int, side: int, transparent: bool = False
) -> tuple[list[float], list[float]]:
    """The render `side` pixels wide in the middle of a square `canvas`, the gradient around it.

    With `transparent`, the canvas around the render is left empty (the render fades out at its
    edge) instead: an Android foreground over a background layer that draws the gradient.
    """
    assert (canvas - side) % 2 == 0, "the render must sit on whole pixels"
    small = resize(size, render, side)
    off = (canvas - side) // 2
    band = FEATHER * side
    grey, alpha = [], []
    for y in range(canvas):
        for x in range(canvas):
            u, v = x - off, y - off
            bg = gradient(x + 0.5 - canvas / 2, y + 0.5 - canvas / 2, side)
            if 0 <= u < side and 0 <= v < side:
                edge = min(u + 0.5, v + 0.5, side - u - 0.5, side - v - 0.5)
                k = min(1.0, edge / band)
                px = small[v * side + u]
            else:
                k, px = 0.0, 0.0
            if transparent:
                grey.append(px if k > 0 else 0.0)
                alpha.append(k)
            else:
                grey.append(px * k + bg * (1 - k))
                alpha.append(1.0)
    return grey, alpha


def rounded_tile(canvas: int, inset: int, radius: float) -> list[float]:
    """Coverage of a rounded square `inset` pixels in from each side, 4 by 4 samples a pixel."""
    lo, hi = inset, canvas - inset
    out = []
    for y in range(canvas):
        for x in range(canvas):
            hits = 0
            for sy in range(4):
                for sx in range(4):
                    px, py = x + (sx + 0.5) / 4, y + (sy + 0.5) / 4
                    cx = min(max(px, lo + radius), hi - radius)
                    cy = min(max(py, lo + radius), hi - radius)
                    inside = lo <= px <= hi and lo <= py <= hi and (px - cx) ** 2 + (py - cy) ** 2 <= radius**2
                    hits += inside
            out.append(hits / 16)
    return out


def write_desktop_icon(render: list[float], size: int, canvas: int, path: Path) -> None:
    """The desktop icon: the render on a rounded tile with a margin, as macOS lays icons out
    (a tile of 824 in 1024, corner 180)."""
    inset = canvas * 100 // 1024
    tile = canvas - 2 * inset
    grey, _ = compose(render, size, canvas, tile)
    write_png(path, canvas, grey, rounded_tile(canvas, inset, tile * TILE_CORNER))


def main() -> None:
    size, height, render = read_png(RENDER)
    assert size == height == 1024, "render.png is the 1024 px export"
    web = ROOT / "web/public/icons"
    # The `any` icons: the render, full bleed, on a rounded tile with transparent corners, as the
    # desktop icon and the Figma compositions are.
    for name, px in (("icon-192.png", 192), ("icon-512.png", 512)):
        write_png(web / name, px, resize(size, render, px), rounded_tile(px, 0, px * TILE_CORNER))
    # iOS rounds apple-touch-icon itself and needs it opaque: the full square.
    write_png(web / "apple-touch-icon.png", 180, resize(size, render, 180), None)
    # Maskable: everything that matters inside the middle circle of 80 % of the side, where the
    # blade's tips reach the circle as in the Figma round composition.
    grey, _ = compose(render, size, 512, 408)
    write_png(web / "maskable-512.png", 512, grey, None)
    # Android adaptive foreground: 108 dp, of which the 66 dp in the middle are always shown.
    # The render fills those 66 dp; the background layer (ic_launcher_background.xml) draws the
    # same gradient around it.
    res = ROOT / "android/app/src/main/res"
    for bucket, scale in (("mdpi", 1), ("hdpi", 1.5), ("xhdpi", 2), ("xxhdpi", 3), ("xxxhdpi", 4)):
        canvas = round(108 * scale)
        side = int(66 * scale)
        side -= (canvas - side) % 2
        grey, alpha = compose(render, size, canvas, side, transparent=True)
        write_png(res / f"mipmap-{bucket}/ic_launcher_foreground.png", canvas, grey, alpha)
    write_desktop_icon(render, size, 1024, ROOT / "desktop/icons/icon@2x.png")
    write_desktop_icon(render, size, 512, ROOT / "desktop/icons/icon-512.png")


if __name__ == "__main__":
    main()
