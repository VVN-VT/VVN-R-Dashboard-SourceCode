# Land Cover — build scripts and source data

Code and data behind the `land_cover_dashboard` HTML dashboard:
https://connect.posit.cloud/vvn-vt/content/01a2c3a7-3216-877c-de48-311064e5101b

Land cover for Virginia's 133 counties and independent cities, 1985–2025
(USGS Annual NLCD, Collection 1.2; boundaries from 2018 Census TIGER/Line).

## `scripts/`

| File | What it does |
|---|---|
| `build_dashboard.py` | Builds the self-contained HTML from `template.html`, `style.css`, `dashboard.js` and `data/data.json`. Python standard library only. |
| `dashboard.js`, `style.css`, `template.html` | The dashboard's charts, maps, styling and page shell. |
| `prepare_map_frames.py` | Recolors the land-cover map frames in `data.json` (needs numpy, pillow). |
| `prepare_intensity_frames.py` | Makes the four development-type map frames in `data.json` (needs numpy, pillow). |
| `01_load_annual_frames.py`, `02_prune_frames.py` | Load the annual map frames into `data.json`, then trim the ones the dashboard does not draw. |
| `prepare_data.R` | Builds the runtime tables and recolored rasters from the source files in `data/`. Writes to `output/`. |

## `data/`

| File | What it is |
|---|---|
| `data.json` | Everything the dashboard embeds: county statistics, boundaries, display map frames. |
| `vvn_data.json`, `county_cover_annual.csv`, `county_cover_snapshots.json`, `county_cumulative_development_annual.csv`, `county_development_intensity_annual.csv` | Source statistics by county and year. |
| `raw_rasters/` | Classified display renders (`m5_cover_<year>.png`), before recoloring. |
| `insight_project_brief.md` | The VVN Insights brief, embedded in the About tab. |

## Rebuild

```bash
python scripts/build_dashboard.py            # writes Land_Cover/VVN_Land_Cover_Dashboard_v2.html
python scripts/build_dashboard.py --output path/to/file.html
Rscript scripts/prepare_data.R               # writes Land_Cover/output/
```

## Notes

- The website fonts are not included. Without `data/fonts/` the build skips them and the page uses fallback fonts. To match the live page, add the five `.woff2` files (GinesoCond 400, 600 italic, 700; AcherusGrotesque 400, 700) to `data/fonts/`.
- `01_load_annual_frames.py` expects the annual frame images from the original article build, which are not in this repository. Its result is already in `data.json`.
- `prepare_data.R` warns about two 3D figures (`fig5`, `fig6`). They come from a separate figure script and the build does not need them.
- The frame scripts edit `data.json` in place; work on a copy.
- This does not include the original 30 m satellite processing in Earth Engine.
