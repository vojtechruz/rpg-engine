# cut-icon-sheet

Post-processing allowed by the design bible (10, "Post-processing" and "Icon sheet cutter"),
as Python with Pillow:

- `alpha_threshold.py in.png [out.png]`: removes the faint low-alpha fringe the image model
  leaves around shapes on a transparent background (alpha below 40 becomes 0, 200 and above
  becomes 255, the band between is stretched to a 0..255 ramp; colours untouched). Used on
  every transparent render: items, enemies, icon sheets.
- `cut_icon_sheet.py --sheet <sheet.png> --family <family> --names a,b,c,... --out-dir <dir>`:
  applies the threshold, finds the icons on a 3 x 2 (or `--grid 3x1`) sheet by the gutters
  between them, fits each into a 64 px tile with 6 px of margin and writes
  `icon-<family>-<subject>.png` with a `.gen.json` record pointing back at the sheet and its
  record. The names come in the order the subject prompt listed the icons (left to right,
  top to bottom). The sheet stays committed as the source.

```
python tools/cut-icon-sheet/cut_icon_sheet.py --sheet content/universes/lovecraft/images/icons/icons-status.png \
  --family status --names shaken,wounded,old-wound,nightmares,aiming,overloaded \
  --out-dir content/universes/lovecraft/images/icons
```

Content then points at the tiles: `icon: images/icons/icon-status-shaken.png` on the
condition, attribute or skill in the universe's YAML.
