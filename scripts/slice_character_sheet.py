"""
Slices a 1:1 ENE painted character sheet (same layout as Tharun's reference sheet)
into crisp transparent 160x160 sprite frames + 256x256 portrait.png inside
apps/game-client/public/assets/avatars/<characterId>/.

Usage:
  python scripts/slice_character_sheet.py <image_path> <character_id>
"""
import os
import sys
from collections import deque
from PIL import Image, ImageDraw

def extract_sprite(im: Image.Image, box: tuple[int, int, int, int], tol: int = 10, seed_extra: list[tuple[int, int]] | None = None) -> Image.Image:
    crop = im.crop(box).convert("RGBA")
    px = crop.load()
    w, h = crop.size
    # Sample panel background color from top-left pixel (and median of edge corners)
    samples = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
    br = sorted(s[0] for s in samples)[1]
    bg = sorted(s[1] for s in samples)[1]
    bb = sorted(s[2] for s in samples)[1]

    def is_bg(r: int, g: int, b: int) -> bool:
        return abs(r - br) <= tol and abs(g - bg) <= tol and abs(b - bb) <= tol + 2

    visited = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_bg(r, g, b):
                    visited[y][x] = True
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_bg(r, g, b):
                    visited[y][x] = True
                    q.append((x, y))
    if seed_extra:
        for sx, sy in seed_extra:
            if 0 <= sx < w and 0 <= sy < h and not visited[sy][sx]:
                r, g, b, _ = px[sx, sy]
                if is_bg(r, g, b):
                    visited[sy][sx] = True
                    q.append((sx, sy))

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_bg(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Remove tiny leftover detached floating panel-text pixels near very top corners
    bbox = crop.split()[3].getbbox()
    if bbox:
        crop = crop.crop(bbox)
    return crop


def erase_rect_rel(im: Image.Image, box: tuple[int, int, int, int]) -> None:
    d = ImageDraw.Draw(im)
    d.rectangle(box, fill=(26, 29, 37, 255))


def slice_sheet(src_path: str, char_id: str, out_root: str = "apps/game-client/public/assets/avatars", preview_path: str | None = None, tol: int = 10) -> None:
    im = Image.open(src_path).convert("RGBA")
    W, H = im.size
    sx = W / 1254.0
    sy = H / 1254.0

    def sc(b: tuple[int, int, int, int]) -> tuple[int, int, int, int]:
        return (int(round(b[0] * sx)), int(round(b[1] * sy)), int(round(b[2] * sx)), int(round(b[3] * sy)))

    out_dir = os.path.join(out_root, char_id)
    os.makedirs(out_dir, exist_ok=True)

    # Portrait bust (slightly inset from rounded slate card frame)
    portrait_box = sc((822, 38, 1068, 294))
    portrait = im.crop(portrait_box).resize((256, 256), Image.Resampling.LANCZOS)
    portrait.save(os.path.join(out_dir, "portrait.png"), "PNG")

    # Mask out tiny "Jump" / "Hurt" / "Attack" text labels right before slicing those panels so full hair stays intact!
    work = im.copy()
    bg_sample = work.getpixel((int(round(642 * sx)), int(round(822 * sy))))
    ImageDraw.Draw(work).rectangle(sc((630, 795, 725, 832)), fill=bg_sample)
    bg_sample2 = work.getpixel((int(round(642 * sx)), int(round(1022 * sy))))
    ImageDraw.Draw(work).rectangle(sc((630, 1005, 718, 1044)), fill=bg_sample2)
    bg_sample3 = work.getpixel((int(round(915 * sx)), int(round(826 * sy))))
    ImageDraw.Draw(work).rectangle(sc((885, 795, 995, 838)), fill=bg_sample3)

    frames = {
        "idle_0": sc((636, 372, 760, 540)),
        "idle_1": sc((776, 372, 902, 540)),
        "idle_2": sc((914, 372, 1038, 540)),
        "idle_3": sc((1050, 372, 1175, 540)),
        "run_0":  sc((645, 606, 770, 768)),
        "run_1":  sc((770, 606, 898, 768)),
        "run_2":  sc((900, 606, 1042, 768)),
        "run_3":  sc((1042, 606, 1175, 768)),
        "jump":   sc((645, 816, 818, 982)),
        "attack": sc((920, 834, 1152, 986)),
        "hurt":   sc((668, 1018, 810, 1188)),
        "die":    sc((900, 1042, 1152, 1188)),
    }

    # Optional preview contact sheet on warm villa oak wood tone
    sheet_preview = Image.new("RGB", (4 * 160 + 20, 3 * 170 + 20), (211, 156, 98))
    for idx, (name, box) in enumerate(frames.items()):
        extra = None
        if name.startswith("idle_"):
            bw = box[2] - box[0]
            bh = box[3] - box[1]
            # Seed trapped triangle between the feet on idle frames
            extra = [(bw // 2, int(bh * 0.90)), (int(bw * 0.48), int(bh * 0.86)), (int(bw * 0.52), int(bh * 0.86))]
        sp = extract_sprite(work, box, tol=tol, seed_extra=extra)
        sp.thumbnail((144, 144), Image.Resampling.LANCZOS)
        norm = Image.new("RGBA", (160, 160), (0, 0, 0, 0))
        ox = (160 - sp.width) // 2
        oy = 152 - sp.height
        norm.paste(sp, (ox, oy), sp)
        norm.save(os.path.join(out_dir, f"{name}.png"), "PNG")

        gx = 10 + (idx % 4) * 160
        gy = 10 + (idx // 4) * 170
        sheet_preview.paste(norm, (gx, gy), norm)
        ImageDraw.Draw(sheet_preview).text((gx + 8, gy + 152), name, fill=(46, 32, 24))

    if preview_path:
        os.makedirs(os.path.dirname(preview_path), exist_ok=True)
        sheet_preview.save(preview_path)
    print(f"Sliced {char_id} ({W}x{H}) -> {out_dir}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python scripts/slice_character_sheet.py <src_image> <char_id> [preview_png] [tol]")
        sys.exit(1)
    src_arg = sys.argv[1]
    cid_arg = sys.argv[2]
    prev_arg = sys.argv[3] if len(sys.argv) >= 4 else None
    tol_arg = int(sys.argv[4]) if len(sys.argv) >= 5 else 10
    slice_sheet(src_arg, cid_arg, preview_path=prev_arg, tol=tol_arg)
