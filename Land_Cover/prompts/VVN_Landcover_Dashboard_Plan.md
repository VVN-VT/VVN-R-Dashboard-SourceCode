# Prompt — VVN Land Cover Dashboard (current version)

The brief for **A Satellite View of Virginia's Changing Landscape**, the interactive
companion to the VVN Insights article *A Satellite View of Virginia: Where Developed
Land Expanded and What It Replaced, 1985–2025*. It describes the dashboard as it is
published: a complete specification, not a revision note.

**VVN · Virginia Tech** · Study period 1985–2025 · Source: USGS Annual National Land
Cover Database (Annual NLCD), Collection 1.2, with VVN analysis and the Insights
data exports.

**Prompt for regenerating this version.** Give a new session this file and the
`Land_Cover/scripts/` folder, and say: *"Rebuild the dashboard exactly as specified
in this plan: six tabs, the right-rail controls in §3, the dark default theme with a
light toggle in §4, and the wording rules in §4. Rebuild with
`python3 05_build_dashboard.py`, then run the data checks in §6."* Every setting
named below is implemented in `dashboard.js`, `style.css`, `template.html` and
`05_build_dashboard.py`; nothing refers to an outside file at run time.

## 1. Purpose and audience

The Insights article tells the story; the dashboard lets readers investigate it:
select places and time periods, compare counties and independent cities, and get
the data. Intended users are Virginia residents, local governments, researchers,
educators and students.

It answers four practical questions: **Where did change occur? When? What type of
change? How does my community compare?**

Two deliverables share one design:

| | What it is | Where |
|---|---|---|
| **Standalone HTML** | Self-contained dashboard, six tabs, opens from disk with no server. **The design authority.** | `dashboard_html/VVN_Land_Cover_Dashboard_v2.html` (built); source in `scripts/html/` |
| **R Shiny app** | The deployable app on Posit Connect, same data, served from `www/`. | `app.R`, `Land_Cover_SMaps.R`, `vvn_ui.R`, `Deployment_Data/`, `www/` |

Live dashboard: <https://vvn-vt-land-cover-dashboard.share.connect.posit.cloud/>

## 2. Information architecture

Each tab answers a different question. Page titles are short and descriptive; the
question lives in the subtitle.

| Tab | Page title | Subtitle / main question |
|---|---|---|
| About | About the project | Four decades of satellite observations offer a new perspective on Virginia's changing landscape. |
| Land Cover | Virginia's changing landscape | What does the landscape look like, and how has it changed since 1985? |
| County Explorer | Land-cover change across communities | Where have the largest changes occurred? |
| New Development | The expansion of developed land | Where has new development occurred, and what has it become? |
| Land Conversion | Forest and farmland conversion | What has new development replaced? |
| Time Trends | Four decades of development | How have the pace and types of development changed? |

**Masthead.** Title **A Satellite View of Virginia's Changing Landscape**; subtitle
"Explore how Virginia's landscape has changed since 1985, where developed land has
expanded, and what it has replaced."; a date line "1985–2025 · Virginia ·
Interactive dashboard"; and a byline **By Yujuan Gao and Le Wang · Published
<date>**. The published date is the build computer's date, written into the page
at build time (`__PUBLISHED__` in `template.html`, filled by
`05_build_dashboard.py`). Nothing sits above the title.

## 3. Per-tab specification

**Layout rule.** Controls live in a sticky right-hand rail (`TAB_RAIL` in
`dashboard.js`) that scrolls with the page below the sticky tab bar (`top:62px`).
The rail is rendered once and never re-rendered; the page body patches in place
(`setHTML`/`morph`), so dropdowns stay usable while the year slider plays.
Rails: Land Cover = Location, Map view, Year; County Explorer = Year (shared by
both maps); New Development = Location, Year; Land Conversion = Location,
Conversion period, Year; Time Trends = Location only.
The maps step one year at a time; all 41 years are rendered and `dashboard.js`
derives the years it offers from the frames it holds.

### About
Sections in order: opening paragraph (no heading), Why this dashboard?, Key
findings (three cards whose numbers are computed from the data), Why these changes
matter, Data and methodology, **Download data and code**, A note to our readers,
Understanding the data.

- Key findings titles: *New development is concentrated in Northern Virginia.* ·
  *Forest and farmland account for most newly developed land.* · *Development has
  slowed, with open space accounting for the largest share* (small text: "Lawns,
  parks, roadsides and golf courses rather than buildings.").
- Data labels: Years covered, Original data resolution, Counties and independent
  cities, Observation frequency, About the data, Understanding the data.
- **Download data and code** has two boxes, both linking to the dashboard folder in
  the source-code repository: *Dashboard source code (GitHub)* — "The full, editable
  project, including the build scripts." — and *Dashboard data (GitHub)* — "County
  statistics, boundaries and display rasters."
- **A note to our readers:** one paragraph (what VVN is, an invitation for
  corrections and contributions, and an AI-use statement: AI tools assisted the
  analytical workflow, the visualization code and the writing; the authors remain
  responsible for the analysis and findings), then "This is the prompt we used to
  generate the dashboard: Read the prompt on GitHub", linking to this file.
- **Understanding the data** defines the denominators (§5) and separates newly
  developed land from net change in developed land.
- The USGS Annual NLCD Collection 1.2 link and the download links share one link
  style.

### Land Cover
- Controls: **Location** (statewide / county or independent city), **Map view**
  (Land cover in selected year / Change since 1985), land-cover type chips (All
  types plus seven classes), county-boundary and terrain-shading toggles, year
  slider with Play.
- Map titles are dynamic: "Virginia's land cover in 2025", "Where land cover
  changed, 1985–2025"; county versions name the county.
- Legend: seven classes. Change view, single class: Gained / Lost / Other or
  unchanged; all types: destination colors plus Unchanged land.
- Composition panel: donut for the land-cover view (All types: **no center number,
  no callouts or boxes**; single class: center shows that class's share) with a
  class list of names and percentages. In change view the donut is replaced by
  diverging percentage-point bars.
- The all-types change badge shows no acreage, because net gains cannot measure
  changed pixels; the single-class net-change badge stays.

### County Explorer
- Map 1 "The largest land-cover type in each county", colored by the seven classes;
  click a county to explore it.
- Map 2 and Top 10 chart, always cumulative since 1985, with a metric toggle: New
  development / Net farmland loss / Net forest loss. Titles, notes and tooltips
  follow the metric. Net-loss notes: "Only places with a net … loss are ranked;
  places with a net gain or no change are not."
- One year slider in the rail drives both maps.

### New Development
- Summary indicators: Newly developed in selected year; Newly developed since
  1985; Share of new development classified as open space.
- Map 1 "Where development expanded" has its own **Development period** dropdown
  (New in selected year / Total since 1985). New-development pixels are drawn
  **gold** (SVG filter `#vvn-gold`) in both periods. Chart below: "New development
  by year"; the vertical-axis description is in the chart note, not on the axis.
- Map 2 "What new development became": development-type dropdown (Open space, Low,
  Medium, High intensity) and a composition bar. It is **always cumulative since
  1985** and ignores the first map's period: land is grouped by its most recent
  development type through the displayed year. An annual split would need a
  county table of the types of land first developed each year, which this build
  does not have, so none is offered.

### Land Conversion
- Map 1: 3D forest and farmland conversion landscape with Conversion period
  (Converted in selected year / Total converted since 1985), Conversion measure
  (Share of 1985 area converted % / Acres converted) and Locations displayed (Top
  10 / All). Beside it, "Forest and farmland conversion by county": a top-10 list
  with values.
- Map 2 "Which land type made way for more development?": county map colored by
  whether more forest or farmland was converted, intensity by conversion rate on a
  fixed scale across years; beside it "What new development replaced over time"
  with its **own** unit toggle (Share of new development % / Acres). The two
  percentages have different denominators and must never share a label.

### Time Trends
Location is the only control. Chart 1 "Annual pace of development" (bars plus a
five-year moving average). Chart 2 "Development across five-year periods"
(1986–1990 … 2021–2025). Chart 3 "The changing mix of new development" (Share % /
cumulative acres), **no data labels**, drawn in the same four development-type
colors as New Development; bars animate with a 0.05 s stagger so all 40 finish
within the 4.6 s cycle.

## 4. Visual design and interactions

**Theme.** Dark by default, with a pill button at the right end of the tab bar
toggling Light/Dark (choice saved in `localStorage` key `vvn-dashboard-theme`,
applied as `html[data-theme]`). `style.css` holds the dark rules plus a shared
typography block; the light palette sits between `/* @theme-light */` and
`/* @end-theme-light */`, and `05_build_dashboard.py` (`scope_theme()`) prefixes
every rule in it with `html[data-theme=light]`. In light, the masthead title uses
`var(--ink)` and the toggle has dark text, a gray border and a white fill.

**Fonts (embedded).** GinesoCond 400/600-italic/700 for headings, buttons and
tabs; AcherusGrotesque 400/700 for body text. Latin subsets in `fonts/*.woff2`
(about 130 KB), written into the page as base64 `@font-face` by
`05_build_dashboard.py` (`FONTS` list). Nothing loads from the website at run
time. The choice follows the VVN website theme (`client/src/style/base/fonts.css`,
`tailwind.config.js`).

**Palette.** VT maroon `#861F41`, burnt orange `#E5751F`, hokie stone `#11787B`,
gray `#D7D2CB`, light page `#E5E7EB`. Development types: dark theme
`#B8A9FF / #8ED1FC / #7EE0B4 / #F7A8D0` (open / low / medium / high; `IC_DARK`);
light theme `#7C4DCC / #1E6FC0 / #16A06B / #D1306F` (`IC_LIGHT`), applied to the
legend, composition bars, the Time Trends chart and, through per-type SVG filters
`#vvn-type-0…3`, the map-2 raster layers. Dark-theme map layers in `data.json` are
recolored by `03_prepare_intensity_frames.py` (`OUT` array); re-run it after
changing them.

**Maps.** Map blocks and map labels are transparent with no box or border. The
year and figure on map labels are maroon in light (white figure, pink year in
dark). Light-theme map bases: County Explorer fills `#DADFE4` (outside the top 10)
and `#B8C0C8` (not classified); the New Development base is a pale blue-gray
duotone (SVG filter `#vvn-base`). The 3D landscape keeps its dark ground texture.

**Wording system.** American spelling throughout. Land cover: Forest, Farmland,
Developed land, Wetlands, Open water, Shrubland and grassland, Barren land, Other
land cover. Statistics: Newly developed acres, Land developed since 1985, Share of
original land converted, Original land cover, Top counties and cities, Displayed
year, Counties and independent cities, Percentage points, Acres, Outside the top
10, Development type, Location, Map view, Development period, Conversion period.
Rules: the page title introduces the topic; the chart title says what is shown;
the legend explains colors; the note (one or two sentences) explains the
measurement. Dates, locations and units update dynamically.

**Interaction.** Axes and legends stay stable during playback; play/pause,
keyboard-accessible inputs and reduced-motion support; consistent class colors;
acres, percentages and years are shown explicitly and net change is kept distinct
from cumulative new development.

## 5. Data model and measurement rules

| Input field | Coverage | Use |
|---|---|---|
| names / outlines / land | 133 jurisdictions | GEOID, name, boundaries, mapped land-only area |
| annual | 133 × 41 years × 15 slots | Cover, cumulative new development, origins, development types |
| countyCls | Nine snapshots × four intensities | County cumulative footprint by latest intensity |
| st | Statewide annual and snapshot tabulations | State totals, intensity, developed acreage |
| frames | 41 annual cover + 41 annual development rasters, plus terrain and hillshade | Animated statewide maps |
| explorerFrames | 41 years × 8 selections × 2 modes = 656 | Land Cover explorer display rasters |
| intensityFrames | 41 years × 4 intensities = 164 | Development-type rasters |
| cover | 41 years × 7 classes × 133 jurisdictions | Composition charts and the dominant-class map |
| endpoints | 1985 and 2025 | Seven-category composition shares |

Definitions:
- **Net forest loss** = forest acres at start − forest acres at end (negative means net gain).
- **New development in a period** = cumulative newly developed acreage at end − at start. Cumulative new development counts land first classified as developed in any year since 1985, once, from then on.
- **New development share** = new acreage in period ÷ mapped jurisdiction land area × 100.
- **Pace** = new acres in period ÷ number of years.
- **Baseline conversion rate** = cumulative area from a specific 1985 cover ÷ its 1985 acreage × 100.
- **Development-type share** = acreage of a type ÷ total cumulative new development at the same year × 100.
- **Denominators.** Land-cover composition: total mapped area, 27,375,151 acres, including water. Share of land newly developed: mapped land excluding open water, about 25.3 million acres. Forest and farmland conversion rates: that class's own 1985 area. Development-type composition: total cumulative new development. The first two differ by about two million acres, so every share names which one it uses.
- One validity mask applies across the pipeline: land carrying a recognized class in all nine snapshots.
- Statewide new development in 2025: **848,490 acres** (the same figure in the Insights article's data table). Northern Virginia's nine counties and independent cities hold **3.3% of Virginia's land area (excluding open water)** and 17.1% of new development; both products use the land denominator for this comparison.
- **All developed land** and **cumulative new development** are different measurements. Net change in developed land (2025 minus 1985: about 799,500 acres) is smaller than cumulative new development (848,490) because some land stops being developed. Variables are named apart everywhere: `developed_acres`, `cumulative_new_development_acres`, `annual_new_development_acres`, `net_developed_change_acres`.
- Five-year periods are labeled by the years in which land first entered development: 1986–1990, 1991–1995, … 2021–2025, in the dashboard and the Insight alike.
- **Display rasters are 1200 px wide** (the source renders are 3000 px); the built HTML is about 23 MB. Dropping the width to 900 px would bring it to roughly 13 MB if a lighter file is needed.

## 6. Reproducible workflow and files

Code and data are split by purpose. Everything that generates a map, a chart or a
data file lives in `datasets/` and `scripts/`; everything the running Shiny app
reads lives in `Deployment_Data/` and `www/`; only the second group is deployed.

```text
01_land cover/                                   (working project)
├── app.R, Land_Cover_SMaps.R, vvn_ui.R          the Shiny app        ships
├── Deployment_Data/                             runtime data         ships
├── www/                                         rasters, figures, CSS ships
├── datasets/                                    shared data          excluded
├── scripts/
│   ├── prepare_data.R                           derives Deployment_Data
│   ├── figures/                                 3D and development-map figure scripts
│   ├── analysis/                                standalone R checks
│   ├── html/                                    the HTML dashboard project
│   └── shiny/                                   standalone Shiny build + extractor
└── dashboard_html/VVN_Land_Cover_Dashboard_v2.html   the built dashboard
```

**Published source-code repository** (`VVN-VT/VVN-R-Dashboard-SourceCode`,
`Land_Cover/`): `scripts/` (the numbered build chain and the files it reads),
`data/` (source tables, `data.json`, `raw_rasters/`) and `prompts/` (this file).

`deploy.R` works from a whitelist (the three R files plus `Deployment_Data/` and
`www/`), so a new source file can never ship by accident. The bundle is 98 files,
about 18 MB.

### Rebuilding the standalone dashboard

Each step is safe to re-run; step 00 builds `data.json` from the original inputs,
so the chain can start from nothing:

```bash
cd scripts/html            # or Land_Cover/scripts in the repository
python 00_build_base_data.py          # counties, annual series, base layers, About photos
python 01_load_annual_frames.py       # 82 annual frames + the 41-year cover table
python 02_prepare_map_frames.py       # derives 656 explorer frames
python 03_prepare_intensity_frames.py # derives 164 development-type frames
python 04_prune_frames.py             # blanks raw frames nothing draws
python 05_build_dashboard.py          # writes the standalone HTML
node test_data_integrity.js           # 133 places, 41 years, sums, rasters
```

`lc_paths.py` finds the inputs and the output folder in either layout. Step 01
reads the annual frames produced by the Insight's `08_annual_frames.py` against
Earth Engine; steps 02–04 need no network. Step 04 replaces 40 raw cover rasters
with a 1×1 transparent PNG rather than deleting the keys, because `dashboard.js`
builds its list of selectable years from the frame keys; running it twice is a
no-op, and step 01 restores the pixels.

`05_build_dashboard.py` also embeds the fonts, scopes the light theme, stamps the
published date and writes the downloadable scripts ZIP.

Checks that ship with the build: `verify_rebuild.py` rebuilds from nothing in a
temporary folder and compares every field with the published `data.json` (map
images identical pixel for pixel); `check_insight_consistency.py` compares the dashboard with the Insight's published
tables measure by measure (coverage of all 5,453 county-years, no blank values,
the seven cover classes, the five origins, the four development types, forest,
farmland, developed land, and statewide totals for every year). Differences up to
one acre per place-year are rounding (the article rounds to whole acres, the
dashboard keeps one decimal) and anything larger fails; `test_data_integrity.js`
runs the 13 data checks (original-cover classes may differ from the total by up
to 3 acres of integer rounding); `test_render.js` renders every block for
statewide and all 133 places and asserts the corrected calculations and wording;
`test_interaction.js` (needs Playwright) checks that dropdowns survive playback. Slot 2 of each annual
row is the sum of the five origin columns and slot 12 comes from
`base_assets/all_developed_snapshots.csv`, so no unrounded Earth Engine output is
needed.

### Regenerating the Shiny data

`scripts/prepare_data.R` derives everything in `Deployment_Data/` from
`datasets/vvn_data.json` and recolors `datasets/raw_rasters/` into `www/rasters/`.
County forest, farmland, developed land and the land-area denominator come from
`county_cover_annual.csv`, and every statewide table is the sum of the county
rows. It calls the Census API through `tigris` for boundaries, so it needs a network,
and it is anchored to its own location so it runs from any working directory.
Re-running it reproduces all eight data files and all 82 rasters byte for byte.

Python is a build-time tool only. The running Shiny app never calls it, and the
standalone HTML has no dependencies once built.

### Keeping the copies in step

Two copies of the project exist: the working project (`VVN Web/VVN Web/dashboard/
01_land cover`, authoritative) and the master (`R Dashboard_Posit/VVN-master/
Land_Cover_Maps`). Run `./sync_master.sh push` from the working project after every
change (`push --dry-run` previews, `check` compares). It finds the master from
`$VVN_MASTER`, or relative to the script, and leaves out `rsconnect/` (each
folder's own publishing record) and `references/`. Syncing does not deploy.

## 7. Scope and acceptance checks

**Included.** Six tabs; annual 41-year rasters for every map; seven-class
composition; 3D conversion landscape; county-level maps and rankings; five-year
and annual trend charts; dark and light themes; downloadable source and data
through GitHub.

**Not included.** The Shiny app still differs from the HTML in layout: it uses
county symbols for the annual new-development map, keeps its own tab structure,
and some of its development-type trend charts use the five-year snapshots. Per-pixel transition records or a year-to-year transition matrix
(the rasters are classified display frames at 1200 px, so they show where a class
is, not what each pixel changed from and to); full-resolution county zoom;
fine-resolution hotspots; regional aggregation; image or chart export. Circle
symbols locate a jurisdiction, not individual development. The Shiny app is updated
separately.

**Acceptance checks.**
- All six tabs render, including empty or zero-length selections, with no
  JavaScript errors in a live browser.
- Map and chart playback share the selected year; end-year comparisons use
  measured endpoints.
- County values, rankings and comparisons match the source aggregates, and the
  statewide figure equals the sum of the counties.
- Annual and five-year data are labeled clearly: maps, composition charts and
  county series are annual; the conversion trend blocks and the five-year chart
  are five-year by design.
- `node test_data_integrity.js`, `node test_render.js`, `verify_rebuild.py` and
  `check_insight_consistency.py` pass.
- Keyboard operation, legends, readability and mobile layout are checked before
  publication.
- American spelling throughout.
