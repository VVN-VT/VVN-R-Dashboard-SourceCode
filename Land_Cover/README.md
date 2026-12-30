# Land Cover — build scripts and source data

Code and data behind the `land_cover_dashboard` HTML dashboard:
https://connect.posit.cloud/vvn-vt/content/01a2c3a7-3216-877c-de48-311064e5101b

Land cover for Virginia's 133 counties and independent cities, 1985–2025
(USGS Annual NLCD, Collection 1.2; boundaries from 2018 Census TIGER/Line).

## `scripts/`

Numbered in the order they run. Python only; steps 02-03 need numpy and pillow.

| Step | File | What it does |
|---|---|---|
| 00 | `00_build_base_data.py` | Builds the base `data.json` from the source tables in `data/`: county outlines, the annual statistics table, the base map layers and the About photos (`base_assets/`). |
| 01 | `01_load_annual_frames.py` | Adds the 41 annual map frames and the seven-class cover table. Needs the VVN Insights article's annual frames folder, which is not in this repository. |
| 02 | `02_prepare_map_frames.py` | Recolors the land-cover frames and derives the explorer and origin map frames. |
| 03 | `03_prepare_intensity_frames.py` | Makes the four development-type map frames. |
| 04 | `04_prune_frames.py` | Blanks the raw frames nothing draws, to keep the file small. |
| 05 | `05_build_dashboard.py` | Builds the self-contained HTML from `template.html`, `style.css`, `dashboard.js`, the embedded fonts and `data/data.json`. Standard library only. |

Support files: `dashboard.js` (the charts, maps and interaction), `style.css`, `template.html` (page shell), `lc_paths.py` (where the scripts find `data/` and write the HTML), `fonts/` and `base_assets/`.

`data/data.json` is already the output of steps 00-04, so step 05 alone rebuilds the dashboard from this repository. Steps 00-04 regenerate `data.json` from the source tables and need the Insight's frames folder for step 01.

## `data/`

| File | What it is |
|---|---|
| `data.json` | Everything the dashboard embeds: county statistics, boundaries, display map frames. |
| `vvn_data.json`, `county_cover_annual.csv`, `county_cover_snapshots.json`, `county_cumulative_development_annual.csv`, `county_development_intensity_annual.csv` | Source statistics by county and year. |
| `raw_rasters/` | Classified display renders (`m5_cover_<year>.png`), before recoloring. |

## `prompts/`

`VVN_Landcover_Dashboard_Plan.md` is the design plan and prompt for the dashboard: tabs, controls, visual system and wording rules.

## Rebuild

```bash
python scripts/05_build_dashboard.py            # writes Land_Cover/VVN_Land_Cover_Dashboard_v2.html
python scripts/05_build_dashboard.py --output path/to/file.html
```

## Notes

- The website fonts are not included. Without `data/fonts/` the build skips them and the page uses fallback fonts. To match the live page, add the five `.woff2` files (GinesoCond 400, 600 italic, 700; AcherusGrotesque 400, 700) to `data/fonts/`.
- `01_load_annual_frames.py` expects the annual frame images from the original article build, which are not in this repository. Its result is already in `data.json`.
- The frame scripts edit `data.json` in place; work on a copy.
- This does not include the original 30 m satellite processing in Earth Engine.
