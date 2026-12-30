# Land Cover — source for the HTML dashboard

Scripts and source data that build the self-contained dashboard published as
`land_cover_dashboard` on Posit Connect Cloud:
https://connect.posit.cloud/vvn-vt/content/01a2c3a7-3216-877c-de48-311064e5101b

| Path | What it is |
|---|---|
| `dashboard_html/source/` | The dashboard itself: `dashboard.js`, `style.css`, `template.html`, `data.json` (embedded county statistics and display rasters), fonts, and the Python build and test scripts. `python build_dashboard.py` rebuilds the HTML (standard library only). See its `README.md`. |
| `dashboard_html/source/prepare_map_frames.py`, `prepare_intensity_frames.py` | Regenerate the display rasters (need numpy and pillow). |
| `prepare_data.R` | Builds the runtime tables from the source files below. |
| `vvn_data.json`, `county_*.csv`, `county_cover_snapshots.json` | Source data: annual county land-cover, cumulative development and development-intensity statistics, 1985–2025 (USGS Annual NLCD, Collection 1.2). |
| `raw_rasters/` | Classified five-year display renders, before recoloring. |
| `scripts/` | R scripts for the article's analysis figures. |

The built HTML is not stored here; run the build or open the live link.
Original 30 m satellite processing (Earth Engine) is not part of this folder.
