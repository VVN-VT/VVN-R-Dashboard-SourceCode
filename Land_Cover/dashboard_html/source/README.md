# VVN map upgrade
Standalone dashboard source including updated Land Cover explorer and Developed Land origin panel. Run `python build_dashboard.py` to reconstruct the HTML. A Python standard library installation is sufficient to rebuild the provided embedded data.

- `dashboard.js`: MapBiomas-inspired but original VVN explorer layout, filters, animation, class-change visualization, linked composition and trend, and an original isometric 1985 map with county-level proportional columns.
- `style.css`: responsive VVN styling, Coastal Blue & Pink palette for the new land cover map.
- `data.json`: earlier dashboard's 5,453 annual county records, display rasters, 144 prepared categorical map frames (nine dates, eight class selections, two modes), and 1985 base and slab rasters.
- `template.html`: page shell with placeholders.
- `prepare_map_frames.py`: optional regeneration of the color/transition images from the embedded original classified PNGs (pip install numpy pillow). Run before the builder when replacing original display snapshots. All source raster categories must use exact original VVN class colors.
- `test_render.js`: dependency-free Node.js render smoke test. Run after building the HTML: `node test_render.js ../VVN_Land_Cover_Dashboard_v2.html` (the test default expects the map package's parent path).

The original annual Earth Engine preparation workflow is not changed. All classified base and transition rasters here are five-year display snapshots. Annual county metrics retain selected annual values. Endpoint transitions on the display raster are visual context; do not infer original 30 m pixel transition acreages. The isometric map is a shaded 1985 display raster with extruded county indicators, not 3D elevation or pixel geolocation. In the paired view, the default top ten ranks jurisdictions by combined converted forest/farmland acreage; the heights show one consistent percent rate scale across dates. Other origin "share" options use cumulative new developed acreage. 

### Dark theme
The dashboard uses a dark GIS-style interface. `style.css` sets the theme; `prepare_map_frames.py` generates the dark neutral colors in the display rasters while preserving the original category colors. The original source rasters and statistical arrays remain unchanged.

### Development destination class maps
Run `python prepare_intensity_frames.py` before building the dashboard to regenerate the four mutually exclusive class-only display rasters at each available snapshot. The map explorer uses the original developed-class colors and unchanged source pixel coverage.

### Downloadable reproducibility materials
The About tab includes working offline downloads of the embedded `data.json` and a ZIP containing the dashboard scripts. Extract the ZIP, save the downloaded data as `data.json` in the same directory, and run `python build_dashboard.py`. These files rebuild the dashboard, not the original USGS satellite imagery or full-resolution Earth Engine processing workflow.

### Image credits
The About tab embeds two real Virginia photographs for offline use: [Stony Man Mountain from Hawksbill](https://commons.wikimedia.org/wiki/File:Stony_Man_Mountain_from_Hawksbill_-_panoramio.jpg) (Fredlyfish4, 2009) and [A downtown view of Richmond, VA](https://commons.wikimedia.org/wiki/File:A_downtown_view_of_Richmond,_VA.jpg) (Bruce Emmerling, 2021). Both are available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); images are cropped in the display only. These contextual photos are not land-cover classification data.

### Dark-background land-cover palette
Option C — Coastal Blue & Pink: forest #409A86, farmland #EEC592, developed #F589B8, wetlands #9BB5D9, open water #4B81CD, shrub/grass #A8CF96, and bare ground #C6B9DB. County ranking ramps derive from their corresponding land-cover colors. Source classification colors and original coverage remain unchanged; the generated explorer frames and related legends use the new palette. Development intensity retains its distinct four-class scheme.

### Independent time selection and animated trends
The Land Cover map and adjacent composition share a snapshot year, with a separate net-change chart year. Both County Explorer blocks and all three Developed Land sections have independent time selectors and playback. Time Trends has no sliders: annual bars highlight in sequence; the five-year interval line and area draw left to right (Insights Figure 5); and the composition stacks grow together in year order with totals above each bar (Insights Figure 6). The three charts use the selected county's existing statistics. Animations loop only while visible, support a pause/play control, and respect reduced-motion preferences. Composition can still be viewed as shares or total acres. The original data are unchanged.

The development-type composition bar follows its map. Optional browser interaction test: install Playwright and Chromium, then run `node test_interaction.js ../VVN_Land_Cover_Dashboard_v2.html` (set `CHROMIUM_PATH` for a separate local Chrome/Chromium binary).

The About tab ends with a reader note about feedback, reproducibility and AI assistance, linked to the original Insights brief obtained from the project’s reference folder. The original brief is also included in the source bundle as `insight_project_brief.md`. Explanatory notes are placed directly below the analytical maps and charts.

### Website theme and fonts
The dashboard follows the VVN website: GinesoCond headings, AcherusGrotesque body text, VT maroon / burnt orange / hokie stone palette on a light gray page with white cards. All of it lives in this folder: `fonts/` holds Latin subsets of the five font files used, `build_dashboard.py` embeds them as base64 `@font-face` rules (the `FONTS` list), and the palette and type scale are the "VVN website theme" block at the end of `style.css`. Nothing is loaded from the website at run time.
