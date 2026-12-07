"""Cut a generated icon sheet into tiles (design bible 10, "Icon sheet cutter").

A sheet is one transparent PNG with the icons of a family laid out in a grid (3 x 2 by
default, 3 x 1 for short families). The script applies the alpha threshold of
`alpha_threshold.py`, finds the icons by the empty gutters between them (falling back to equal
cells when the gutters do not separate the expected count), fits each one into a square tile
with the bible's padding and writes `icon-<family>-<subject>.png` plus a `.gen.json` record that
points back at the sheet's record.

    python tools/cut-icon-sheet/cut_icon_sheet.py \
        --sheet content/universes/lovecraft/images/icons/icons-attribute.png \
        --family attribute --names strength,agility,intellect,will,perception,charisma \
        --out-dir content/universes/lovecraft/images/icons [--grid 3x2] [--size 64] [--padding 6]

The names are given in the order the subject prompt listed the icons: left to right, top to
bottom. The sheet stays the committed source; the tiles are what the game loads. Needs Pillow.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from alpha_threshold import FULL_FROM, ZERO_BELOW, alpha_threshold, describe  # noqa: E402

Box = tuple[int, int, int, int]


def bands(sums: list[int], expected: int, min_gap: int) -> list[tuple[int, int]]:
    """Runs of non-empty rows or columns, split by gaps of at least `min_gap` empty ones."""
    runs: list[tuple[int, int]] = []
    start: int | None = None
    gap = 0
    for i, value in enumerate(sums):
        if value > 0:
            if start is None:
                start = i
            elif gap >= min_gap:
                runs.append((start, i - gap))
                start = i
            gap = 0
        elif start is not None:
            gap += 1
    if start is not None:
        runs.append((start, len(sums) - gap))
    # Merge the smallest gaps until the expected count is reached (specks inside a gutter).
    while len(runs) > expected:
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        k = gaps.index(min(gaps))
        runs[k : k + 2] = [(runs[k][0], runs[k + 1][1])]
    return runs


def find_cells(mask: Image.Image, columns: int, rows: int) -> list[Box]:
    """Icon bounding boxes in reading order, found by the gutters of the grid."""
    width, height = mask.size
    data = mask.load()
    col_sums = [0] * width
    row_sums = [0] * height
    for y in range(height):
        for x in range(width):
            if data[x, y]:
                col_sums[x] += 1
                row_sums[y] += 1
    col_bands = bands(col_sums, columns, max(4, width // 100))
    row_bands = bands(row_sums, rows, max(4, height // 100))
    if len(col_bands) != columns or len(row_bands) != rows:
        print(f"warning: found {len(col_bands)} x {len(row_bands)} bands, expected {columns} x {rows}; cutting equal cells", file=sys.stderr)
        col_bands = [(round(i * width / columns), round((i + 1) * width / columns)) for i in range(columns)]
        row_bands = [(round(j * height / rows), round((j + 1) * height / rows)) for j in range(rows)]
    boxes: list[Box] = []
    for top, bottom in row_bands:
        for left, right in col_bands:
            cell = mask.crop((left, top, right, bottom))
            bbox = cell.getbbox()
            if bbox is None:
                boxes.append((left, top, right, bottom))
            else:
                boxes.append((left + bbox[0], top + bbox[1], left + bbox[2], top + bbox[3]))
    return boxes


def tile(sheet: Image.Image, box: Box, size: int, padding: int) -> Image.Image:
    """The icon in `box` fitted into a `size` square, keeping its aspect, with `padding` px of margin."""
    icon = sheet.crop(box)
    inner = size - 2 * padding
    scale = min(inner / icon.width, inner / icon.height)
    scaled = icon.resize((max(1, round(icon.width * scale)), max(1, round(icon.height * scale))), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(scaled, ((size - scaled.width) // 2, (size - scaled.height) // 2), scaled)
    return out


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--sheet", type=Path, required=True, help="the generated sheet (PNG with alpha)")
    parser.add_argument("--family", required=True, help="icon family, e.g. attribute, skill, status")
    parser.add_argument("--names", required=True, help="comma-separated subjects in reading order (left to right, top to bottom)")
    parser.add_argument("--out-dir", type=Path, required=True)
    parser.add_argument("--grid", default="3x2", help="columns x rows, default 3x2")
    parser.add_argument("--size", type=int, default=64, help="tile size in px, default 64")
    parser.add_argument("--padding", type=int, default=6, help="margin inside the tile at design size, default 6")
    parser.add_argument("--zero-below", type=int, default=ZERO_BELOW)
    parser.add_argument("--full-from", type=int, default=FULL_FROM)
    parser.add_argument("--asset-type", help="asset type for the records, default icon_<family>")
    parser.add_argument("--canon-id", help="canon id copied into the records (from the sheet's record when omitted)")
    parser.add_argument("--force", action="store_true", help="overwrite existing tiles")
    args = parser.parse_args(argv)

    columns, rows = (int(n) for n in args.grid.lower().split("x"))
    names = [n.strip() for n in args.names.split(",") if n.strip()]
    if len(names) > columns * rows:
        parser.error(f"{len(names)} names do not fit a {columns}x{rows} grid")

    sheet_record_path = args.sheet.with_name(args.sheet.name + ".gen.json")
    sheet_record = json.loads(sheet_record_path.read_text(encoding="utf-8")) if sheet_record_path.exists() else {}
    asset_type = args.asset_type or sheet_record.get("asset_type") or f"icon_{args.family}"
    canon_id = args.canon_id or sheet_record.get("canon_id")

    with Image.open(args.sheet) as image:
        cleaned, share = alpha_threshold(image, args.zero_below, args.full_from)
    mask = cleaned.getchannel("A").point(lambda a: 255 if a > 0 else 0)
    boxes = find_cells(mask, columns, rows)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    written = 0
    for name, box in zip(names, boxes):
        target = args.out_dir / f"icon-{args.family}-{name}.png"
        if target.exists() and not args.force:
            print(f"skip {target} (exists; --force to overwrite)")
            continue
        tile(cleaned, box, args.size, args.padding).save(target, optimize=True)
        record = {
            "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "tool": "tools/cut-icon-sheet/cut_icon_sheet.py",
            "source_sheet": args.sheet.as_posix(),
            "source_record": sheet_record_path.as_posix() if sheet_record_path.exists() else None,
            "source_sha256": sha256(args.sheet),
            "cell": {"index": names.index(name), "box": list(box)},
            "params": {"grid": f"{columns}x{rows}", "size": args.size, "padding": args.padding},
            "post_processing": [describe(args.zero_below, args.full_from), f"cut and fitted into a {args.size} px tile with {args.padding} px margin (LANCZOS)"],
            "asset_type": asset_type,
            "canon_id": canon_id,
            "output": target.name,
            "sha256": sha256(target),
        }
        target.with_name(target.name + ".gen.json").write_text(json.dumps(record, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        written += 1
        print(f"{target}  <- cell {box}")
    print(f"{written} tiles from {args.sheet} (alpha changed on {share * 100:.1f} % of pixels)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
