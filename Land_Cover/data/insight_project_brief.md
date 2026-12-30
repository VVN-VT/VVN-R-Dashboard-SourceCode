# Prompt — VVN Insights 01: Land Cover

The brief that produces *Forty Years of Development in Virginia, Seen from
Space*. It is a complete specification, not a revision note: following it from
an empty folder should produce the published article.

Read §9 before writing any verification. Most of the real failures in this
project were tests that passed while the output was broken.

---

## 1. What to build

A data-journalism article on how Virginia's land cover changed between 1985 and
2025, for a general Virginia audience — Pew Research "short read" register, not
a technical report. Two published pages from one source:

- `virginia_land_cover_1985_2025.html` — the article, self-contained, no
  network dependencies at run time.
- `virginia_land_cover_scroll.html` — a scrolling version with a pinned figure
  stage. **Derive it from the finished article**; do not write its prose twice.
  An earlier version kept its own copy of the headings and a shortened
  paragraph per figure, and the two had drifted apart within a day.

Each ships as one file: figures are `srcdoc` iframes, rasters are data URIs.

**Insights tells the story; the dashboard lets readers explore it.** Anything
that answers *what happened in Virginia* belongs here. Anything that answers
*what happened where I live* — per-county series, rankings, comparisons,
downloadable tables — belongs in the dashboard at
`dashboard/01_landcover/index.html`, and this page links to it rather than
reproducing it. That split is the main reason the article is seven figures
and not twelve.

## 2. Data

| | |
|---|---|
| Source | USGS Annual NLCD Collection 1.2 |
| Earth Engine asset | `projects/sat-io/open-datasets/USGS/ANNUAL_NLCD/LANDCOVER` |
| Years | 1985–2025 annual; nine five-year snapshots for heavier reductions |
| Resolution | 30 m |
| Geography | 133 Virginia counties and independent cities, 2018 Census TIGER |
| Bounding box | W −83.9, S 36.35, E −75.15, N 39.55 |
| Footprint | 27,375,145 acres — cells classified in **both** 1985 and 2025 |

Group the 16 NLCD classes into seven: Forest (41,42,43), Agriculture (81,82),
Developed (21,22,23,24), Wetlands (90,95), Open water (11), Shrub/grass
(52,71), Barren (31).

**Reduce per jurisdiction, not statewide.** A whole-state `reduceRegion` at
30 m runs for tens of minutes and times out; per-county parallelizes, and a
failed batch costs only a batch. Cache every reduction to disk keyed by year
and jurisdiction so reruns are free and the article rebuilds offline.

### The one decision that changes every number

"Newly developed land" means **first observed as developed in any year since
1985, counted from that year onward** — the annual cumulative basis. Two other
bases are easy to compute by accident and give different totals: five-year
cumulative (844,668 acres) and endpoint comparison (1985 vs 2025 only).

The annual cumulative total is **848,490 acres**. Every figure and every
sentence uses it. A figure quoting one basis beside a caption quoting another
is the single most likely error in this piece; it has happened.

Related trap: net change and gross conversion are different quantities. Forest
fell by about 1.42 million acres net and supplied 398,153 acres to development.
Never subtract one from the other, and never describe the difference as
"the rest became shrub".

## 3. Title and framing

> **A Satellite View of Virginia: Where Developed Land Expanded and What It
> Replaced, 1985–2025**

No subtitle — the title names the method, both halves of the finding and the
span, so a deck would only repeat the section headings.

The lede establishes that this is built from satellite imagery, names the
dataset, and says why an annual 30-meter raster answers questions the Census
of Agriculture cannot: the Census is taken every five years and reports county
totals, while the satellite record reports every year and reports *where*.
Hovering the dataset name gives a one-paragraph description and links to the
USGS page and the Earth Engine Community Catalog.

Three stat cards under the lede: **848K** acres newly developed, **51%** of it
open space, **2.8×** farmland's conversion rate relative to forest's.

## 4. The findings

Three numbered sections, each headed by a sentence stating the finding, not a
topic label, and each broken into numbered subsections headed by the question
that subsection answers. Seven subsections, one figure each:

| | Subsection | Figure |
|---|---|---|
| 1.1 | A first look at how Virginia's landscape has evolved | 1 |
| 1.2 | A closer look at land-cover changes across communities | 2 |
| 2.1 | How has the pace of development changed? | 3 |
| 2.2 | Where has development been concentrated? | 4 |
| 2.3 | What does Virginia's new development look like? | 5 |
| 3.1 | What has Virginia's new development replaced? | 6 |
| 3.2 | Where have farmland and forests been converted to developed land? | 7 |

Every figure also carries its own finding as a sentence in its rubric, so a
figure lifted out of the page still states what it shows. Each of the three
sections ends with an invitation into the dashboard worded for what that
section was about, and the article ends with one larger call to action.

1. **Forest has given ground, and development has spread unevenly across
   Virginia.** Forest 15,501,013 → 14,083,521 acres (−1,417,492); farmland
   5,531,831 → 5,263,736; developed 2,254,822 → 3,054,326. Dominant cover in
   2025: 82 jurisdictions forest, 35 developed, 11 open water, 3 farmland,
   2 wetland — and the leading cover changes in only three places across the
   whole record (Isle of Wight to farmland, Prince William and Buena Vista to
   developed), which is why the maps encode the *share* a cover holds and not
   just which one leads.

2. **Development has slowed, concentrated in Northern Virginia, and about half
   of it is open space.** Three sub-headings, one per claim:
   - Peak 2000–2005 at ~141,000 acres per five-year interval; 2020–2025 at
     ~84,000, about **41% below** the peak, and flat for about fifteen years.
   - Nine Northern Virginia jurisdictions hold **3.3%** of Virginia's land and
     account for **17.1%** of all new development — about five times the
     state's own rate. Loudoun alone is 7.4%; Prince William and Fairfax add
     9.4% between them.
   - Composition in 2025: **51%** open space, **28%** low, **17%** medium,
     **4%** high. In 1990 it was 71 / 20 / 8 / 1. It moved sharply to 2005 and
     has barely moved since, while the total grew another 40%.

3. **Farmland has been developed at nearly three times the rate of forest.**
   394,500 acres of 1985 farmland and 398,153 acres of 1985 forest have been
   built on — within 1% of each other, and together over nine tenths of all new
   development. Against what each started with: **7.1%** of farmland against
   **2.6%** of forest, a ratio of **2.8**. Locally the mix flips: Rockingham
   86% farmland, Chesterfield 82% forest; the Shenandoah Valley and Northern
   Neck are farmland-led, the counties around and south of Richmond
   forest-led.

Close with a short "What these changes mean for Virginia" section — four
bullets, no new numbers — then references, the data CSV and the citation.

## 5. The seven figures

| # | Figure | What it is |
|---|---|---|
| 1 | Virginia lost 1.4M acres of forest and gained 800K of developed land | 1985 and 2025 wiped against each other, with all seven covers as shares below |
| 2 | Forest still dominates, while developed land clusters around urban centers | Leaflet map, two tabs |
| 3 | The pace has fallen about 41% from its early-2000s peak | Line of five-year increments, drawn left to right |
| 4 | Northern Virginia accounts for a disproportionate share | Jurisdictions extruded by share developed since 1985 |
| 5 | About half of the new land is developed open space | 100% stacked bar, eight snapshots, four classes |
| 6 | Farmland has been developed at nearly three times the rate of forest | Two annual rate lines with the gap between them shaded |
| 7 | Development has transformed farmland and forest differently | Development extruded over the 1985 forest and farmland |

**Figure 6 is the one that carries section 3, and it has to be rates.** Acres
cannot make this argument: farmland and forest gave up almost exactly the same
number of acres, so a chart of acres draws two lines on top of each other and
says "these are the same". Divide each by what it started with and they
separate immediately. Annual, not the nine snapshots. Both lines are revealed
by **one** clip wiping left to right, never two independent dash animations —
the distance between the lines is the subject, and the moment they fall a
frame out of step that distance is wrong. Shade the gap. Put the two
endpoints, their labels and the ratio on screen only once the lines arrive.
Hovering a year gives the acreage behind both rates; the chart face shows only
the rates.

**Figure 2** has two tabs, **County View first and open by default**, then
**Local View**. County View names the cover holding the most of each
jurisdiction, in that cover's own color, with color depth set by the share it
holds. Local View is the classified raster; hovering anywhere reads out the
1985 class, the selected-year class and whether they differ. The readout
samples the rendered frame at about 250 m per pixel and says so: carrying nine
40-megapixel frames would put the page past 100 MB, and the native 30 m
classification needs a tile service.

**Clicking a place is how the reader zooms.** Buttons zoom the middle of the
map, which is almost never where the reader is looking — they zoom, then drag,
then correct. A click says where and how far in one gesture, and it is the
obvious thing to try. Keep the +/−/ALL buttons as a fallback, put a small
"click anywhere to zoom in on that spot" label beside them that disappears
once it has been followed, and cap the ceiling four steps above the state
view, because past that the 250 m frames have no more detail to give. Past the
state view, draw the cells as cells (`image-rendering: pixelated`): this is a
raster of categories, and smoothing between two classes invents a third.

**The wheel stays disabled** on every figure — capturing it traps the reader's
scroll inside the map. **Every zoom is `{animate:false}`.** Leaflet ends its
zoom animation on a CSS `transitionend`, and when that does not arrive the map
is stranded part-way.

**Figure 5** is the only chart that has to separate four bands of one hue, so
it gets the widest ramp and lives on the light surface with the maps. Its bars
grow out of the axis in year order, 85 ms apart, replaying on the same 4.6 s
cycle as Figure 3 so the two read as a pair.

**Figure 7** is one map, not a set of readings behind tabs. The ground is the
1985 land cover with forest and farmland at full strength and every other cover
washed most of the way to the plate; the bars are new development, drawn
see-through at 72% so that ground stays readable, in a single light
development color. Height is acres. Nothing else is encoded.

**Resist putting the origin in the bar color.** Two tones of one hue is a
lightness ramp, and a lightness ramp reads as *more and less* — which is
exactly what Figure 5's pale-to-deep rose genuinely means, so two tones of
rose cannot also say "forest or farmland". Two different hues avoids that but
asks the reader to learn a second color language for something the ground
underneath already says. Figure 6 makes the forest-against-farmland
comparison properly, as rates, which leaves this figure one job — where the
development landed on the 1985 landscape — and one flat color does it.

### Encoding rules that matter

- **Scale to the distribution, not to the extreme.** Virginia's extremes are
  tiny independent cities — Manassas Park has developed 38.4% of its own land.
  Linear scaling against that leaves three quarters of the state flat. Use a
  square root, say that you have, and say that order is preserved but magnitude
  is not proportional.
- **Absolute, not relative, geometry.** An effect sized relative to a polygon
  vanishes in small polygons — which is exactly where this data's signal lives.
  Extrusion height is in screen pixels.
- **One quantity per channel.** If height already carries the amount, color
  carries something else or nothing.
- **Where a figure has nothing to say about a jurisdiction, show the land.**
  Below threshold, fall back to that jurisdiction's land cover held well back,
  rather than a gray "no data" category.
- **Never animate backwards through time.** An early version ping-ponged the
  wipe, so for half of every cycle development visibly disappeared.
- **Interpolated frames are not readings.** Where an animation moves between
  two measured snapshots, say that only the ends are measurements.
- **The animated state is opt-in.** Put the finished chart in the resting
  rule and add an `anim` class from script. A chart whose resting style is
  `scaleY(0)` renders *empty* if the animation ever fails to run.

## 6. House style

**Palette.** Covers follow the Amazon "Factors of Impact" map: forest
`#2E7D5B`, farmland `#3E5FA3`, shrub/grass `#D9C23A`, wetland `#2FA89B`, water
`#3FBEDC`, bare `#D98FB4`. Development is `#B5527A` — *not* the Virginia Tech
maroon `#861F41`, which the chrome uses. At L\* 30 the maroon read as a dark
blot wherever development is dense and the eye went to it before anything else;
L\* 49 is free, because the palette's worst pair stays at wetland/water (17.2
CIEDE2000) and developed's nearest neighbor is bare ground at 18.1. A step
lighter and developed/bare becomes the worst pair, which is why it stops there.
Surface `#FBFAF6`, plate `#F3F1EA`, ink `#222A24`, muted `#656B62`, hairline
`#DFDCD2`, brand maroon `#861F41` for rubrics, rules and hover boxes.

Derived ramps: Figure 4 runs eight even Lab steps from `#FBEFF3` to `#B5527A`;
Figure 5's four classes are `#F7E2E9 #D6A7B6 #B36D85 #8E3357` (closest pair
15.2, protan 13.7, deutan 12.1); Figure 6's two lines are the cover colors themselves,
with the gap shaded in `#8E8AA8` at 16% — neither cover's hue, because the gap
belongs to neither. Figure 7's bars are a single `#D696AC`, the middle of
Figure 4's ramp, which composited at 72% stays 28.7 CIEDE2000 from farmland
blue, 40.9 from forest green and 22.4 from the held-back ground, so a bar
never reads as a cover.

**Check every palette change numerically.** Compute CIEDE2000 across all pairs
under normal, protanopic and deuteranopic vision *before* adopting one, and
record the numbers in a comment. A palette that looks good and tests worse is
not an improvement — and the four-step ramp that looked fine across four
separate maps scored 8.1 and was unreadable the moment it became one stacked
bar.

**Typography.** Libre Franklin throughout; Lora for large figures. Figure
rubrics small, uppercase, letter-spaced, maroon.

**American spelling everywhere** — color, center, gray, meter, analyze. Never
British.

**Figure structure, every time:**

1. One or two paragraphs before the figure saying what the finding is and what
   the reader can find in it. No label.
2. A single sentence of interaction instructions, set apart, only where there
   is something to press.
3. The figure.
4. A note beneath: source line plus how it was measured. Short.
5. A hover overlay in the map's free corner inviting the reader to the
   dashboard — hidden until the pointer is over the figure, reachable by
   keyboard through `:focus-within`, pinned below the map under
   `@media (hover:none)`. Seven copies of the same sentence stacked down the
   page is worse than none.

No separate methodology section. Measurement detail lives in the notes and in
a collapsed "Behind the Scenes" box, whose summary itself hovers to reveal the
dashboard link.

**Terminology is plain on the face and technical on hover.** Open space is
"golf courses, parks and lawns"; low is "lower-density residential
neighborhoods"; medium is "more densely developed neighborhoods"; high is
"commercial centers and large paved parking areas". The impervious thresholds
(under 20 / 20–49 / 50–79 / 80–100%) appear only in tooltips and in the
methodology box.

## 7. A Note to Our Readers

A collapsible directly below the byline, holding four things:

1. What VVN is — a data science platform at Virginia Tech doing descriptive
   analysis and interactive visualization.
2. An invitation that asks for two kinds of feedback: errors and claims the
   data does not support, *and* better ways to draw it — a chart that would
   have made the point better, a comparison that should have been drawn, a
   color or scale doing the reader no favors. Then an invitation to work on
   the code together, and an explicit welcome to researchers, planners,
   farmers and anyone who knows a place better than a satellite does.
3. **An AI transparency statement that is specific about where.** Name what
   was written with AI assistance (the reductions, the figure code, the raster
   processing, the page build, the prose, the palettes) and state plainly that
   every number was computed from source data by code in the repository, not
   generated by a language model, and verified before publication. Findings,
   framing and editorial judgments are the authors'.
4. **A link to this prompt**, introduced as what it is: not a summary but the
   brief itself, so a reader can see how the post was made and reuse it.

## 8. Honesty rules

- Satellite classifications are estimates. Say where the surface changed, never
  why or who decided it.
- *Farmland* means land classified as pasture, hay or crops. A field
  reclassified as developed has not necessarily stopped being farmed.
- A patch's intensity is the class it held at the last year it was observed as
  developed; *what it was before* means the 1985 baseline class, not the cover
  immediately preceding first development.
- Shares of intensity are shares of the cumulative footprint in each year, not
  of the land entering development in that period. State this wherever a share
  is shown.
- When two legitimate encodings conflict, state the trade with numbers and pick
  one.
- Verify every descriptive geographic claim against the data before writing it.
  "The Shenandoah Valley is farmland-led" is checkable in one query; check it.

## 9. Build and verification

Numbered scripts, one step each, all paths relative to the folder they live in,
which is the folder they publish to.

```
00_download_nlcd   imagery, boundaries, per-jurisdiction reductions
01-04              annual series: source by year, cumulative, by class
05_rasters         map frames
10_maps            the tabbed Leaflet figure
12                 the pace chart
21_conversion      the two-line conversion-rate chart
16_maps_3d         the two extruded figures
17_swipe_change    the wipe
19_county_cover    seven-class composition per jurisdiction per snapshot
20_composition     the stacked-bar chart
11_embed_maps      inline rasters as data URIs
14_summary_table   the county CSV
15_build_pages     render the article
18_scrolly         derive the scrolling version from it
```

Steps 10–20 read cached reductions, so the article rebuilds offline.

**The recurring failure here was never bad code. It was tests that passed while
the output was broken.** Guard against each of these by name:

- **A string in a file does not mean it renders.** A legend entry referencing
  an undefined identifier threw at load and blanked an entire figure, while a
  grep for its text passed — the text was in dead code. Load every figure
  headless and assert nothing throws.
- **`node --check` catches syntax, not runtime.**
- **Headless virtual time does not advance CSS transitions or animations, and
  does not follow programmatic scrolls.** Three separate probes reported a
  working animation as broken. Test animation through
  `element.getAnimations()` and `.finish()`, test hover by injecting
  `transition:none` before forcing the state, and move the viewport by setting
  a negative margin rather than calling `scrollTo`.
- **Check the build is not stale.** A shell `&&` chain that short-circuits
  halfway leaves the page serving an older figure while the source looks
  correct. Assert on the *built* file, and rebuild everything before believing
  a result.
- **An edit script that asserts must write nothing.** A partial apply that
  still builds is worse than a clean failure; write per file only after every
  assertion in the run has passed.
- **Pandoc renders two adjacent bracketed spans as siblings, not parents.**
  `[x]{.tip}[y]{.tipbox}` will not match a `.tip > .tipbox` rule; nest the
  brackets.
- **A `srcdoc` iframe resolves relative URLs against its parent**, so links
  inside a figure need the path from the article, not from the figure's own
  folder on disk.
- After any layout change, measure frame height against content height for
  every figure and assert the difference is zero.
- Re-run the spelling sweep after any large prose edit, with a matcher that
  crosses line breaks — a line-based `sed` silently misses a phrase that wraps.
