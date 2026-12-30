# Virginia Land Cover Explorer — Dashboard Plan

**VVN · Virginia Tech**  
**Study period:** 1985–2025  
**Source:** USGS Annual National Land Cover Database (Annual NLCD), Collection 1.2; VVN analysis and existing Insights data exports.

## 0. Status — December 2026

This document began as a design brief and is now the prompt/spec for the current
build. Two things exist:

| | What it is | Where |
|---|---|---|
| **Standalone HTML** | Self-contained dashboard, six tabs, opens from disk with no server. **The design authority.** | `dashboard/01_land cover/Land_Cover_Data/dashboard_html/` |
| **R Shiny app** | The deployable version, same data, served from `www/`. Not yet brought in line with the HTML (see §7). | `dashboard/01_land cover/` |

**Shipped tabs: About, Land Cover, County Explorer, New Development, Land
Conversion, Time Trends.** (Earlier builds had five tabs with "Developed Land" and
"Development Origins"; those were renamed and re-cut by the editorial pass below.)
Sections 1–2 are the intent, §3 the current per-tab spec, §4 the visual system,
§5–7 what is now true.

**The maps step one year at a time.** All 41 years are rendered; `dashboard.js`
derives the years it offers from the frames it holds.

**Prompt for regenerating this version.** Hand the next session this file plus
`Land_Cover_Data/dashboard_html/source/` and say: *"Rebuild the dashboard exactly as
specified in this plan: six tabs, the right-rail controls in §3, the dark default
theme with a light toggle in §4, and the wording rules in §4. Rebuild with
`python3 build_dashboard.py`, then run `node test_data_integrity.js`."* Every
setting named below is implemented in `source/` (`dashboard.js`, `style.css`,
`template.html`, `build_dashboard.py`); nothing refers to an outside file at run time.

## 1. Purpose and audience

Build an interactive companion to *What Happened to Virginia’s Farmland and Forests?* The Insights article communicates three key findings; the dashboard lets readers investigate those findings, select places and time periods, compare jurisdictions, and download the data. The intended users are Virginia residents, local governments, researchers, educators and students.

The dashboard should answer four practical questions: **Where did change occur? When did it occur? What type of change occurred? How does my community compare?**


## 2. Information architecture

Each tab answers a different question. Page titles are short and descriptive; the
question lives in the subtitle.

| Tab | Page title | Main question |
|---|---|---|
| About | About the project | Why study Virginia’s changing landscape? |
| Land Cover | Virginia’s changing landscape | What does the landscape look like, and how has it changed? |
| County Explorer | Land-cover change across communities | Where have the largest changes occurred? |
| New Development | The expansion of developed land | Where has new development occurred, and what has it become? |
| Land Conversion | Forest and farmland conversion | What has new development replaced? |
| Time Trends | Four decades of development | How have the pace and types of development changed? |

Masthead: title **A Satellite View of Virginia’s Changing Landscape**, subtitle
“Explore how Virginia’s landscape has changed since 1985, where developed land has
expanded, and what it has replaced.”, and a separate date line “1985–2025 · Virginia ·
Interactive dashboard”. There is no kicker line above the title.

## 3. Per-tab specification (current build)

**Layout rule.** Controls live in a sticky right-hand rail (`TAB_RAIL` in
`dashboard.js`) that scrolls with the page below the sticky tab bar (`top:62px`).
The rail is rendered once and never re-rendered, and the page body patches in place
(`setHTML`/`morph`), so dropdowns stay usable while the year slider plays.
Rails: Land Cover = Location, Map view, Year; County Explorer = Year (shared by both
maps); New Development = Location, Development period, Year; Land Conversion =
Location (own per-block controls); Time Trends = Location only.

### About
Subtitle “Four decades of satellite observations offer a new perspective on Virginia’s changing landscape.” Opening paragraph (no “Background” heading), Why this dashboard?, Key findings (three dynamically calculated cards), Why these changes matter, Data and methodology, Download data and code, A note to our readers, Understanding the data (denominator definitions; newly developed land vs. net change in developed land). The USGS Annual NLCD Collection 1.2 link and the download links share one link style.

### Land Cover
- Controls: **Location** (statewide / county or independent city), **Map view** (Land cover in selected year / Change since 1985), land-cover type chips (All types + seven classes), county-boundary and terrain-shading toggles, year slider with Play.
- Map titles are dynamic: “Virginia’s land cover in 2025”, “Where land cover changed, 1985–2025”; county versions name the county.
- Legend: seven classes. In change view, single class = Gained / Lost / Other or unchanged; all types = destination colors plus Unchanged land.
- Composition panel: donut for land-cover view (All types: **no center number, no callouts or boxes**; single class: center shows that class’s share) with a class list of names and percentages; in change view the donut is replaced by diverging percentage-point bars.
- The all-types change badge shows no acreage (net gains cannot measure changed pixels); the single-class net-change badge stays.

### County Explorer
- Map 1 “The largest land-cover type in each county”, colored by the seven classes; click to explore a county.
- Map 2 + Top 10 chart, always cumulative since 1985, metric toggle New development / Net farmland loss / Net forest loss; titles, notes and tooltips follow the metric. Net-loss notes: “Only places with a net … loss are ranked; places with a net gain or no change are not.”
- One year slider in the rail drives both maps.

### New Development
- Summary indicators: Newly developed in selected year; Newly developed since 1985; Share of new development classified as open space.
- **Development period** dropdown (New in selected year / Total since 1985) in the rail, applying to **both** maps.
- Map 1 “Where development expanded”: new-development pixels drawn **gold** (SVG filter `#vvn-gold`) in both periods. Chart below: “New development by year”; the vertical-axis description is in the chart note, not on the axis.
- Map 2 “What new development became”: development-type dropdown (Open space, Low, Medium, High intensity) and composition bar. Cumulative mode draws land developed since 1985 by most recent type. **Known limitation:** in “New in selected year” mode the type split is the year-over-year change in cumulative type totals, which also counts reclassification between types; a true annual split needs `county_new_development_type_annual.csv` (see §7).

### Land Conversion
- Map 1: 3D forest/farmland conversion landscape, Conversion period (converted in selected year / total since 1985), Conversion measure (Share of 1985 area converted % / Acres converted), Locations displayed (Top 10 / All). Right of it: “Forest and farmland conversion by county”, a top-10 list with values.
- Map 2 “Which land type made way for more development?”: county map colored by whether more forest or farmland was converted, intensity by conversion rate on a fixed scale; beside it the chart “What new development replaced over time” with its **own** unit toggle (Share of new development % / Acres). The two percentages have different denominators and must never share a label.

### Time Trends
Location is the only control. Chart 1 “Annual pace of development” (bars + five-year moving average). Chart 2 “Development across five-year periods” (1986–1990 … 2021–2025). Chart 3 “The changing mix of new development” (Share % / cumulative acres), **no data labels**, drawn with the same four development-type colors as New Development; bars animate with a 0.05 s stagger so all 40 finish within the 4.6 s cycle.

## 4. Visual design and interactions

**Theme.** Dark by default, with a pill button at the right end of the tab bar toggling Light/Dark (choice saved in `localStorage` key `vvn-dashboard-theme`, applied as `html[data-theme]`). `style.css` holds the dark rules plus a shared typography block; the light palette sits between `/* @theme-light */` and `/* @end-theme-light */`, and `build_dashboard.py` (`scope_theme()`) prefixes every rule in it with `html[data-theme=light]`. In light, the masthead title is `var(--ink)` and the toggle has dark text, a grey border and a white fill.

**Fonts (embedded).** GinesoCond 400/600-italic/700 for headings, buttons and tabs; AcherusGrotesque 400/700 for body text. Latin subsets in `source/fonts/*.woff2` (~130 KB), written into the page as base64 `@font-face` by `build_dashboard.py` (`FONTS` list). Nothing loads from the website at run time. Source of the choice: the VVN website theme (`client/src/style/base/fonts.css`, `tailwind.config.js`).

**Palette.** VT maroon `#861F41`, burnt orange `#E5751F`, hokie stone `#11787B`, grey `#D7D2CB`, light page `#E5E7EB`.
Development types: dark theme `#B8A9FF / #8ED1FC / #7EE0B4 / #F7A8D0` (open / low / medium / high; `IC_DARK`); light theme `#7C4DCC / #1E6FC0 / #16A06B / #D1306F` (`IC_LIGHT`), applied to the legend, composition bars, Time Trends chart and — through per-type SVG filters `#vvn-type-0…3` — the map-2 raster layers. Dark-theme map layers in `data.json` are recolored by `prepare_intensity_frames.py` (`OUT` array); re-run it after changing them.

**Maps.** Map blocks and map labels are transparent with no box or border; the year and figure on map labels are maroon (white figure / pink year in dark). Light-theme map bases: County Explorer fills `#DADFE4` (outside top 10) and `#B8C0C8` (not classified); New Development base is a pale blue-gray duotone (SVG filter `#vvn-base`). The 3D landscape keeps its dark ground texture.

**Wording system.** Land cover: Forest, Farmland, Developed land, Wetlands, Open water, Shrubland and grassland, Barren land, Other land cover. Statistics: Newly developed acres, Land developed since 1985, Share of original land converted, Original land cover, Top counties and cities, Displayed year, Counties and independent cities, Percentage points, Acres, Outside the top 10, Development type, Location, Map view, Development period, Conversion period.
Rules: page title introduces the topic; chart title says what is shown; legend explains colors; note (one or two sentences) explains the measurement. Dates, locations and units update dynamically.

**Interaction.** Keep axes and legends stable during playback; play/pause, keyboard-accessible inputs, reduced-motion support; consistent class colors; show acres, percentages and years explicitly and keep net change distinct from cumulative new development.

## 5. Data model and measurement rules

| Input field | Coverage | Use |
|---|---|---|
| names / outlines / land | 133 jurisdictions | GEOID, name, boundaries, mapped land-only area |
| forest / farm / dev | Annual, 1985–2025 | County total forest/farmland and cumulative new development |
| srcy | Annual × five original covers | Cumulative new development by 1985 classification |
| countyCls | Nine snapshots × four intensities | County cumulative footprint by latest intensity |
| st | Statewide annual and snapshot tabulations | State totals, intensity, developed acreage |
| frames | 41 annual cover + 41 annual development rasters, plus terrain and hillshade | Animated statewide maps |
| explorerFrames | 41 years × 8 selections × 2 modes = 656 | Land Cover explorer display rasters |
| intensityFrames | 41 years × 4 intensities = 164 | Developed-land class rasters |
| cover | 41 years × 7 classes × 133 jurisdictions | Composition charts and the dominant-class map |
| endpoints | 1985 and 2025 | Seven-category composition shares |

Definitions:
- **Net forest loss** = forest acres at start − forest acres at end (negative means net gain).
- **New development in a period** = cumulative newly developed acreage at end − cumulative acreage at start.
- **New development share** = new acreage in period ÷ mapped jurisdiction land area × 100.
- **Pace** = new acres in period ÷ number of years; equal-year selection is a zero-length interval.
- **Baseline conversion rate** = cumulative area from a specific 1985 cover ÷ its 1985 acreage × 100.
- **Intensity share** = acreage of selected intensity ÷ total cumulative footprint at the same snapshot × 100.
- Statewide composition uses the shared mapped-area footprint of **27,375,151 acres**, including water. County land-share indicators use the land-only denominator, about 25.3 million acres. The two are not interchangeable and the difference is about two million acres, so every share should name which one it used.
- The footprint figure moved from 27,375,145 in December 2026, when one validity mask replaced two. The cover tables had been masked on the 1985 and 2025 endpoints while the development series used all nine snapshots; both now use the nine-snapshot mask. Nothing published moved by more than a few hundred acres, but the article's claim that every figure rested on one footprint only became true at that point.
- **Display rasters are 1200 px wide**, matching what the dashboard has always drawn. The source renders are 3000 px; at that width the 41-year cover set alone is about 37 MB and the derived explorer frames push the HTML past 20 MB, for detail no 720-pixel map can show.


## 6. Reproducible workflow and files

The app root separates what **reproduces** the data from what **ships**.
Everything that generates a map, a chart or a data file lives under
`Land_Cover_Data/`; everything the running app reads lives in
`Deployment_Data/` and `www/`. Only the second group is deployed:

```text
01_land cover/
├── app.R, Land_Cover_SMaps.R, vvn_ui.R          the app itself          ships
├── Deployment_Data/                             runtime data, 8 files   ships
│   county_year.csv, statewide_*.csv, endpoints.csv, raster_years.csv,
│   county_cover_annual.csv, county_cover_snapshots.csv, va_jurisdictions.geojson
├── www/                                         rasters, figures, CSS   ships
└── Land_Cover_Data/                             sources                 excluded
    ├── vvn_data.json, county_cover_annual.csv   upstream payloads
    ├── prepare_data.R                           derives Deployment_Data
    ├── raw_rasters/                             82 renders before recoloring
    ├── scripts/                                 standalone analysis + output/
    ├── figure_sources/                          builds www/figures (Python)
    └── dashboard_html/
        ├── VVN_Land_Cover_Dashboard_v2.html     the built dashboard
        └── source/                              the editable project
```

`deploy.R` works from a whitelist rather than a list of things to drop: the
three R files plus `Deployment_Data/` and `www/`. A drop-list silently ships
whatever it has not been told about, which is the wrong failure for a folder
that gains source files over time. The bundle is **98 files, 17.2 MB**.

### Rebuilding the standalone dashboard

Five steps, each safe to re-run:

```bash
cd Land_Cover_Data/dashboard_html/source
python 01_load_annual_frames.py      # 82 annual frames + 41-year cover table
python prepare_map_frames.py         # derives 656 explorer frames
python prepare_intensity_frames.py   # derives 164 intensity frames
python 02_prune_frames.py            # blanks the raw frames nothing draws
python build_dashboard.py            # writes the standalone HTML
node test_data_integrity.js          # data checks (133 places, 41 years, sums, rasters)
```

`build_dashboard.py` also embeds the fonts and scopes the light theme, and writes the downloadable scripts ZIP (including `fonts/` and `test_data_integrity.js`). `test_render.js` and `test_interaction.js` still assert the pre-editorial wording and layout and fail; update them before relying on them.

Step 1 reads the annual frames from the article's
`insights page/01_land cover/assets/frames/annual/`, produced by
`08_annual_frames.py` against Earth Engine. Steps 2–4 need no network. Step 4
is the only destructive-looking one and is not: it replaces 40 raw cover
rasters with a 1×1 transparent PNG rather than deleting the keys, because
`dashboard.js` builds its list of selectable years from the frame keys
themselves — deleting them silently collapsed every map back to 1985. Running
it twice is a no-op, and step 1 restores the pixels.

### Regenerating the data

`prepare_data.R` derives everything in `Deployment_Data/` from
`vvn_data.json` and recolors `raw_rasters/` into `www/rasters/`; it calls the
Census API through `tigris` for boundaries, so it needs a network. It is
anchored to its own location, so it can be run from any working directory,
and re-running it reproduces all eight data files and all 82 rasters
byte-for-byte. The
seven-class annual table comes from the article's `07_county_cover_annual.py`,
which reads the cached Earth Engine reductions and needs a login only if the
cache is cold.

Python is a build-time tool throughout. Nothing in the running Shiny app
calls it, and the standalone HTML has no dependencies at all once built.


## 7. Implementation priorities and acceptance checks

| Priority | Deliverables |
|---|---|
| Phase 1 — **done** | Five tabs, raster and 3D maps, independent per-block year sliders, county profiles, comparisons, ranking, scatter, data filtering and CSV export |
| Phase 2 — **done** | Annual rasters for every map, 41-year seven-class composition, one validity mask across the whole pipeline, a build chain that re-runs from scratch |
| Phase 2b — **done** | Editorial pass (six tabs, question-led titles, notes), VVN-website fonts, dark/light themes, shared right-rail controls, audit fixes in the HTML (cumulative annual type map, total-change badge removed, denominators defined) |
| Phase 3 — outstanding | `county_new_development_type_annual.csv` (types of land first developed each year, from pixels); bring the R Shiny app in line with the HTML (tabs, `dev` split into `developed_acres` / `cumulative_new_development_acres` / `annual_new_development_acres` / `net_developed_change_acres`, development-type colors, statewide tables summed from county tables); refresh `test_render.js` / `test_interaction.js`; regional aggregations, flow diagram, image/chart export |
| Phase 4 — outstanding | Full-resolution county zoom, arbitrary year-to-year transition matrix, fine-resolution hotspots |
| Phase 5 — publication | Browser and mobile QA, accessibility review, deployment, version documentation |

Acceptance checks:
- All five tabs render, including empty or zero-length selections.
- Map and chart playback share the selected snapshot; end-year comparisons use measured endpoints.
- County profiles, rankings and comparison values match the source aggregates.
- Annual and 5-year data are clearly distinguished. The maps, the composition charts and the county series are annual; the conversion and composition **trend** blocks remain five-year by design, and their eight intervals are not a bug.
- `node test_data_integrity.js` passes (13 checks; original-cover classes may differ from the total by up to 3 acres of integer rounding). The older `test_render.js` suite is stale (see §6). When it is refreshed, assertions should derive their expected values from the data rather than restating them: a hard-coded `144` explorer frames and a hard-coded badge year both had to be replaced when the maps went annual, and either would have failed for the right reason but told the wrong story.
- CSV export matches filters and preserves the GEOID and actual intensity snapshot year.
- Verify keyboard operation, legends, readability, mobile layout, and no JavaScript errors in a live browser before publication.

**Current limitations.** The rasters are classified display frames at 1200 px, not analysis-grade pixels: they show where a class is, not a per-pixel transition record, and a true year-to-year transition matrix still needs upstream NLCD processing. Circle-based county symbols locate a jurisdiction, not individual development. Denominators: composition uses total mapped area (incl. water); share of land newly developed uses mapped land excluding open water; conversion rates use that class’s own 1985 area; development-type composition uses total cumulative new development.

The standalone HTML is **20.3 MB**. That is 2.7× the nine-snapshot version for 4.5× the time resolution, and almost all of it is the 656 explorer frames at 24 KB each — the same per-frame weight the reference had, simply more of them. Dropping the display width from 1200 to 900 px would bring the file to roughly 13 MB if that proves too heavy in practice.

Sync: run `./sync_master.sh push` from `01_land cover` (`push --dry-run` previews, `check` compares). It resolves the master from `$VVN_MASTER`, else `R Dashboard_Posit/VVN-master/Land_Cover_Maps` found relative to the script, and excludes `rsconnect/` and `references/`. The two copies were last verified identical after the light-theme work of 2026-12-29. Syncing does not deploy.

Two copies of the Shiny app exist, at `VVN Web/VVN Web/dashboard/01_land cover` and `R Dashboard_Posit/VVN-master/Land_Cover_Maps`. **The first is authoritative.** As of 2026-12-28 VVN-master is a complete mirror of it: every file byte-identical, including the `dashboard_html/` and `figure_sources/` build archives it did not previously carry, 409 files and 79 MB. Both reproduce `Deployment_Data/` byte-for-byte from `prepare_data.R`, and both bundle to the same 98 files / 17.2 MB. Edit the authoritative copy and re-mirror with `rsync -a --delete --exclude='.DS_Store' --exclude='rsconnect/'`, rather than editing both. **`rsconnect/` is excluded from the mirror on purpose:** it is each folder's own publishing record, and a deploy writes a `bundleId` into whichever copy it ran from, so mirroring it would let one copy's deploy history overwrite the other's. Both currently carry the same `appId`, so either folder publishes to the same Posit Connect app.
