"""Alpha threshold for transparent renders (design bible 10, "Post-processing").

The image model leaves a faint low-alpha fringe around shapes on a transparent background.
This maps alpha below `zero_below` to 0, `full_from` and above to 255 and stretches the band
between to a 0..255 ramp. Colours are untouched.

    python tools/cut-icon-sheet/alpha_threshold.py in.png [out.png] [--zero-below 40] [--full-from 200]

Without `out.png` the file is rewritten in place. Needs Pillow.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image

ZERO_BELOW = 40
FULL_FROM = 200


def alpha_threshold(image: Image.Image, zero_below: int = ZERO_BELOW, full_from: int = FULL_FROM) -> tuple[Image.Image, float]:
    """Returns the cleaned RGBA image and the share of pixels whose alpha changed (0..1)."""
    rgba = image.convert("RGBA")
    alpha = rgba.getchannel("A")
    span = max(1, full_from - 1 - zero_below)
    table = []
    for a in range(256):
        if a < zero_below:
            table.append(0)
        elif a >= full_from:
            table.append(255)
        else:
            table.append(round((a - zero_below) * 255 / span))
    cleaned = alpha.point(table)
    changed = sum(1 for a, b in zip(alpha.getdata(), cleaned.getdata()) if a != b)
    rgba.putalpha(cleaned)
    return rgba, changed / (rgba.width * rgba.height)


def describe(zero_below: int = ZERO_BELOW, full_from: int = FULL_FROM) -> str:
    """The post-processing line written into generation records."""
    return f"alpha cleanup (Pillow): alpha < {zero_below} -> 0, {zero_below}..{full_from - 1} -> linear 0..255, >= {full_from} -> 255; colours untouched"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path, nargs="?")
    parser.add_argument("--zero-below", type=int, default=ZERO_BELOW)
    parser.add_argument("--full-from", type=int, default=FULL_FROM)
    args = parser.parse_args(argv)
    target = args.target or args.source
    with Image.open(args.source) as image:
        cleaned, share = alpha_threshold(image, args.zero_below, args.full_from)
    target.parent.mkdir(parents=True, exist_ok=True)
    cleaned.save(target, optimize=True)
    print(f"{target}: alpha changed on {share * 100:.1f} % of pixels")
    return 0


if __name__ == "__main__":
    sys.exit(main())
