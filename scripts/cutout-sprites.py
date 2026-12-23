#!/usr/bin/env python3
"""
High-craft transparent sticker cutout for Mini Eason sprites.
Supports both white-bg flood-fill and chroma-green flood-fill + green despill
(ideal for white spacesuits and white bridal veils!).
"""
import sys
from collections import deque
from pathlib import Path
from PIL import Image


def is_green_bg(r: int, g: int, b: int) -> bool:
    # Strong green dominance matching chroma-key green (#00D855 and JPEG compression neighbors)
    max_rb = max(r, b)
    return g >= 120 and (g - max_rb) >= 34 and g > r * 1.18 and g > b * 1.15


def is_green_soft(r: int, g: int, b: int) -> bool:
    max_rb = max(r, b)
    return g >= 85 and (g - max_rb) >= 18


def cutout_chroma_green(src_path: Path, dst_path: Path, target_size: int = 420, is_pixel: bool = False):
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    # 1. Remove ALL strong chroma-green pixels (exterior AND enclosed gaps inside arms/legs/veil!)
    # None of our white spacesuit, DUO black-white suit, white bridal dress/veil, or skin uses bright chroma green!
    visited = [[False] * w for _ in range(h)]
    q = deque()

    # Seed from borders AND any pure bright chroma-green pockets
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            on_border = x == 0 or y == 0 or x == w - 1 or y == h - 1
            if (on_border and is_green_soft(r, g, b)) or (g >= 155 and g - max(r, b) >= 58):
                if not visited[y][x]:
                    visited[y][x] = True
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_green_bg(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # 2. Clean 2-pass anti-aliased edge fringe & despill any green bounce on outlines/white veil
    for _pass in range(2):
        updates = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                touches_bg = (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                )
                if not touches_bg:
                    continue
                excess = g - max(r, b)
                if excess >= 26:
                    updates.append((x, y, (0, 0, 0, 0)))
                elif excess > 4:
                    # Smooth green despill & slight alpha feathering
                    new_g = max(r, b)
                    if is_pixel and excess >= 14:
                        updates.append((x, y, (0, 0, 0, 0)))
                    else:
                        new_a = int(max(40, min(255, a * (1.0 - excess / 42.0))))
                        updates.append((x, y, (r, new_g, b, new_a)))
        for x, y, rgba in updates:
            px[x, y] = rgba

    # 3. Mild global despill on any faint green reflection along veil/suit edges
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and g > max(r, b) + 12 and g > 100:
                # Preserve only tiny natural green rose leaf if dark olive (r>40, g<145, b<70); despill bright chroma
                if not (r < 95 and b < 75 and g < 150):
                    px[x, y] = (r, max(r, b), b, a)

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    cw, ch = img.size
    max_inner = int(target_size * 0.90)
    scale = min(max_inner / cw, max_inner / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    resample = Image.Resampling.NEAREST if is_pixel else Image.Resampling.LANCZOS
    resized = img.resize((nw, nh), resample)

    out = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    ox = (target_size - nw) // 2
    oy = target_size - nh - int(target_size * 0.04)
    out.paste(resized, (ox, oy), resized)

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst_path, "PNG", optimize=True)
    print(f"Chroma cutout saved: {dst_path} ({nw}x{nh} inside {target_size}x{target_size})")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: cutout-sprites.py <src> <dst> [pixel|cartoon]")
        sys.exit(1)
    src = Path(sys.argv[1])
    dst = Path(sys.argv[2])
    mode = sys.argv[3] if len(sys.argv) > 3 else "cartoon"
    cutout_chroma_green(src, dst, target_size=420, is_pixel=(mode == "pixel"))
