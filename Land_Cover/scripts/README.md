# scripts/

Standalone analysis that sits behind decisions in the dashboard. Nothing here
runs when the app starts: these are written out once, read by a person, and
their conclusions are what the app implements. Keeping them separate is what
lets a claim in the dashboard be traced to the numbers it came from.

Run from anywhere:

```bash
Rscript Land_Cover_Data/scripts/01_annual_vs_snapshot.R
Rscript Land_Cover_Data/scripts/02_net_change_by_class.R
```

Or from anywhere, with `LC_ROOT` pointing at the `01_land cover` folder:

```bash
LC_ROOT="/path/to/dashboard/01_land cover" Rscript Land_Cover_Data/scripts/01_annual_vs_snapshot.R
```

Each script writes a plain-text summary and its working CSVs into
`scripts/output/`. The outputs are derived and safe to delete.

## 01_annual_vs_snapshot.R

Asks whether the maps can step year by year, and what five-year stepping
hides.

Finding: the **pixel** maps cannot. `www/rasters/` holds nine renders
(1985, 1990 … 2025) and nothing in `Land_Cover_Data/` carries pixel
locations. A **county-level** annual map can, and is worth building:
`county_year.csv` is annual for all 41 years and all 133 jurisdictions, the
busiest year (2005, 32,850 ac) is 2.3x the quietest (1993, 13,994 ac), and
within five-year blocks one year carries up to 27.8% of the block rather than
an even 20%. County peaks fall in 27 distinct years, and only 18.0% of
jurisdictions peak in a snapshot year, against 22.5% if peaks were spread
evenly — so the snapshots are not where the timing lives.

## 02_net_change_by_class.R

Asks whether a net-change-per-class map can be built, and whether the
county-level substitute carries any signal.

Finding: the pixel version cannot be built. There is no per-class change
raster — only `m5_cover_YYYY` (the whole classification) and `m7_newdev_YYYY`
(land developed since 1985, by intensity) — and differencing two
classification PNGs would compare colors, not classes.

The county version can, for all seven classes, and is not flat for any of
them. Statewide, forest is down 1,417,492 acres and farmland 268,095, while
shrub and grass is up 843,099 — close to developed land's 799,505, and a
class the dashboard had been leaving out of its change story.

Note the two developed-land numbers are different measures and should not be
compared: 799,505 acres is the net change in the developed **stock** between
the 1985 and 2025 snapshots, while the 848,489 acres the rest of the
dashboard reports is **cumulative first entry** — every pixel counted once, in
the first year it became developed, and never removed if it later left.
