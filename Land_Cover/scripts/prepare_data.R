# ============================================================================
# Derive the dashboard's data files from the Annual NLCD payload
# ============================================================================
# Run this when the upstream payload changes; the app itself only reads the
# CSVs this produces.
#
#   Rscript Land_Cover_Data/prepare_data.R
#
# Input  vvn_data.json  (beside this script)
# Output Land_Cover_Data/county_year.csv       133 x 41 = 5,453 records
#        Land_Cover_Data/statewide_year.csv    41 annual statewide records
#        Land_Cover_Data/statewide_snapshot.csv  9 five-year snapshots
#        Land_Cover_Data/endpoints.csv         seven-class 1985 vs 2025 shares
#
#        Land_Cover_Data/va_jurisdictions.geojson  simplified boundaries
#
# Boundaries are fetched from tigris once, here, and written to disk rather
# than pulled at runtime: it keeps the app off the Census API, and it is what
# lets the Shinylive build work in the browser.
# ============================================================================

library(jsonlite)
library(dplyr)
library(readr)
library(purrr)

# This script lives in Land_Cover_Data/, beside the files it writes. Paths are
# anchored on its own location rather than the working directory, so it runs
# the same from the app root and from inside that folder.
HERE <- local({
  a <- commandArgs(trailingOnly = FALSE)
  f <- sub("^--file=", "", a[grep("^--file=", a)])
  # Rscript encodes spaces in --file= as "~+~", and every path here has them
  # ("REAP Dropbox", "Virginia Tech"). Without this the anchor points at a
  # directory that does not exist and the script silently falls back to the
  # working directory, which only looks fine while you are standing in it.
  f <- gsub("~+~", " ", f, fixed = TRUE)
  if (length(f)) normalizePath(dirname(f[1])) else normalizePath(".")
})
DATA_PATH <- file.path(dirname(HERE), "data")        # sources live in ../data
APP_ROOT  <- file.path(dirname(HERE), "output")      # tables and recolored rasters are written here
# Processed tables go to the app's folder, not back into the source folder.
# Deployment_Data is what ships; Land_Cover_Data is what reproduces it.
OUT_PATH  <- file.path(APP_ROOT, "Deployment_Data")
dir.create(OUT_PATH, recursive = TRUE, showWarnings = FALSE)
SNAPSHOTS <- as.integer(seq(1985, 2025, by = 5))
ANNUAL    <- 1985:2025L
ORIGINS   <- c("forest", "farmland", "shrub_grass", "wetland", "other")
INTENSITY <- c("open_space", "low", "medium", "high")

payload <- fromJSON(file.path(DATA_PATH, "vvn_data.json"), simplifyVector = TRUE)

geoids <- names(payload$names)
stopifnot(length(geoids) == 133, identical(as.integer(payload$years), SNAPSHOTS))

# ---- development intensity, every year ------------------------------------
# The upstream article now publishes county_development_intensity_annual.csv:
# 133 jurisdictions x 41 years x four intensity classes, from the same
# reductions as the nine-snapshot countyCls. Where it is present it replaces
# the forward-fill below, so the open-space share moves every year instead of
# holding still for four years at a time.

# The cumulative series and its origin split, from the same extraction as the
# intensity table above. vvn_data.json carries an older run whose county split
# differs by up to 38 acres -- statewide totals agree, but county by county the
# app and the article disagreed, and the intensity classes could not sum to a
# total drawn from a different run. Where this file is present it wins.
cumulative_src <- file.path(DATA_PATH,
                            "county_cumulative_development_annual.csv")
cumulative_annual <- NULL
if (file.exists(cumulative_src)) {
  ca <- read_csv(cumulative_src, show_col_types = FALSE, progress = FALSE) %>%
    mutate(GEOID = as.character(GEOID)) %>%
    arrange(GEOID, year)
  ocols <- paste0("from_", ORIGINS, "_acres")
  stopifnot(nrow(ca) == 133 * 41,
            all(range(ca$year) == c(1985, 2025)),
            setequal(ca$GEOID, geoids),
            all(ocols %in% names(ca)),
            !anyNA(ca[c("cumulative_new_development_acres", ocols)]))
  # the five origins partition the cumulative total, by construction
  stopifnot(max(abs(rowSums(ca[ocols]) -
                    ca$cumulative_new_development_acres)) < 0.2)
  cumulative_annual <- lapply(split(seq_len(nrow(ca)), ca$GEOID),
                              function(i) ca[i, ])
} else {
  warning("county_cumulative_development_annual.csv not found; cumulative ",
          "development falls back to the older vvn_data.json extraction.")
}

intensity_src <- file.path(DATA_PATH, "county_development_intensity_annual.csv")
intensity_annual <- NULL
if (file.exists(intensity_src)) {
  ia <- read_csv(intensity_src, show_col_types = FALSE, progress = FALSE) %>%
    mutate(GEOID = as.character(GEOID)) %>%
    arrange(GEOID, year)
  stopifnot(nrow(ia) == 133 * 41,
            all(range(ia$year) == c(1985, 2025)),
            setequal(ia$GEOID, geoids),
            !anyNA(ia[paste0(INTENSITY, "_acres")]))
  # One 41 x 4 matrix per jurisdiction, rows in year order, so the lookup
  # below indexes by year exactly as the snapshot version indexed by `snap`.
  icols <- paste0(INTENSITY, "_acres")
  intensity_annual <- lapply(split(seq_len(nrow(ia)), ia$GEOID), function(i) {
    m <- as.matrix(ia[i, icols])
    dimnames(m) <- list(NULL, INTENSITY)
    m
  })
  stopifnot(all(vapply(intensity_annual, nrow, 1L) == length(ANNUAL)))

  # The four classes are a partition of cumulative new development, so they
  # must sum to it. target is stored rounded to whole acres, which alone
  # costs 0.5; the two reductions read the same mask on the same grid to
  # within 0.2. A larger gap means the two series were built from different
  # source versions -- regenerate the checkpoint, do not widen this bound.
  dev_for_check <- function(g) {
    if (is.null(cumulative_annual)) payload$dev[[g]]
    else cumulative_annual[[g]]$cumulative_new_development_acres
  }
  gaps <- vapply(geoids, function(g) {
    max(abs(rowSums(intensity_annual[[g]]) - dev_for_check(g)))
  }, numeric(1))
  if (max(gaps) > 1) {
    stop(sprintf(paste("development intensity does not sum to cumulative",
                       "development: worst gap %.1f acres in %s"),
                 max(gaps), names(which.max(gaps))))
  }
  cat(sprintf("development intensity: annual, worst class-sum gap %.2f ac\n",
              max(gaps)))
} else {
  warning("county_development_intensity_annual.csv not found; development ",
          "intensity falls back to the nine five-year snapshots.")
}

# ---- county-year table -----------------------------------------------------
# srcy is annual x 5 origins; countyCls is 9 snapshots x 4 intensities. With
# the annual table above the intensity columns are the year's own values;
# without it an intermediate year repeats the latest snapshot on or before it,
# and intensity_year names which snapshot that was.

county_year <- map_dfr(geoids, function(g) {
  srcy <- payload$srcy[[g]]          # 41 x 5
  cls  <- payload$countyCls[[g]]     # 9 x 4
  snap <- pmax(1L, (ANNUAL - 1985L) %/% 5L + 1L)
  # the year's own intensity where it exists, the snapshot's where it does not
  icls <- if (is.null(intensity_annual)) cls[snap, ] else intensity_annual[[g]]
  # the article's cumulative series where published, else vvn_data.json's
  cum <- if (is.null(cumulative_annual)) {
    tibble(cumulative_new_development_acres = payload$dev[[g]],
           from_forest_acres      = srcy[, 1],
           from_farmland_acres    = srcy[, 2],
           from_shrub_grass_acres = srcy[, 3],
           from_wetland_acres     = srcy[, 4],
           from_other_acres       = srcy[, 5])
  } else cumulative_annual[[g]]
  iyr  <- if (is.null(intensity_annual)) SNAPSHOTS[snap] else ANNUAL

  tibble(
    GEOID  = g,
    name   = payload$names[[g]],
    type   = if (as.integer(substr(g, 3, 5)) >= 500) "city" else "county",
    year   = ANNUAL,
    land_acres   = payload$land[[g]],
    forest_acres = payload$forest[[g]],
    farm_acres   = payload$farm[[g]],
    cumulative_new_development_acres = cum$cumulative_new_development_acres,
    from_forest_acres      = cum$from_forest_acres,
    from_farmland_acres    = cum$from_farmland_acres,
    from_shrub_grass_acres = cum$from_shrub_grass_acres,
    from_wetland_acres     = cum$from_wetland_acres,
    from_other_acres       = cum$from_other_acres,
    intensity_year     = iyr,
    open_space_acres   = icls[, 1],
    low_acres          = icls[, 2],
    medium_acres       = icls[, 3],
    high_acres         = icls[, 4]
  )
})

stopifnot(nrow(county_year) == 133 * 41)

# A pixel is counted once, in the first year it becomes developed, so the
# cumulative series can never fall. Catch an upstream regression here rather
# than as a nonsensical negative acreage on a map.
regressions <- county_year %>%
  group_by(GEOID) %>%
  filter(any(diff(cumulative_new_development_acres) < 0)) %>%
  distinct(GEOID, name)
if (nrow(regressions)) {
  stop("cumulative development falls in: ",
       paste(regressions$name, collapse = ", "))
}

write_csv(county_year, file.path(OUT_PATH, "county_year.csv"))

# ---- statewide -------------------------------------------------------------

statewide_year <- tibble(
  year = ANNUAL,
  forest_acres = payload$st$forest,
  farm_acres   = payload$st$farm,
  cumulative_new_development_acres = payload$st$dev,
  land_acres = payload$st$land
)
write_csv(statewide_year, file.path(OUT_PATH, "statewide_year.csv"))

statewide_snapshot <- tibble(
  year = SNAPSHOTS,
  # cls = the whole developed footprint; newcls = only what is new since 1985.
  footprint_open_space = payload$st$cls[, 1],
  footprint_low        = payload$st$cls[, 2],
  footprint_medium     = payload$st$cls[, 3],
  footprint_high       = payload$st$cls[, 4],
  new_open_space       = payload$st$newcls[, 1],
  new_low              = payload$st$newcls[, 2],
  new_medium           = payload$st$newcls[, 3],
  new_high             = payload$st$newcls[, 4]
)
write_csv(statewide_snapshot, file.path(OUT_PATH, "statewide_snapshot.csv"))

endpoints <- as_tibble(payload$endpoints) %>%
  transmute(cover = n, color = c, share_1985 = a, share_2025 = b)
write_csv(endpoints, file.path(OUT_PATH, "endpoints.csv"))

# ---- county cover, all seven classes, every year --------------------------
# The upstream article now publishes county_cover_annual.csv: 133
# jurisdictions x 41 years x seven classes, from the same Earth Engine
# reductions as the nine-snapshot JSON below. Where it is present it replaces
# the snapshots entirely, which is what lets every chart on the Land cover tab
# step a year at a time instead of in fives.
#
# Same denominator caveat as the snapshots: the seven sum to the county's
# whole mapped footprint INCLUDING open water, not the land-only land_acres
# that development rates use.

annual_src <- file.path(DATA_PATH, "county_cover_annual.csv")
if (file.exists(annual_src)) {
  # Upstream spells two of these differently from the dashboard's own columns.
  cover_annual <- read_csv(annual_src, show_col_types = FALSE,
                           progress = FALSE) %>%
    rename(wetland_acres = any_of("wetlands_acres")) %>%
    mutate(GEOID = as.character(GEOID),
           name  = unlist(payload$names[GEOID], use.names = FALSE),
           mapped_acres = forest_acres + agriculture_acres + developed_acres +
                          wetland_acres + open_water_acres +
                          shrub_grass_acres + barren_acres) %>%
    relocate(GEOID, name, year, mapped_acres)

  stopifnot(nrow(cover_annual) == 133 * 41,
            !anyNA(cover_annual$name),
            all(range(cover_annual$year) == c(1985, 2025)))
  write_csv(cover_annual, file.path(OUT_PATH, "county_cover_annual.csv"))
  cat(sprintf("county_cover_annual.csv %s rows, %d years\n",
              format(nrow(cover_annual), big.mark = ","),
              dplyr::n_distinct(cover_annual$year)))
} else {
  warning("county_cover_annual.csv not found; the Land cover tab falls back ",
          "to the nine five-year snapshots.")
}

# ---- county cover snapshots: all seven classes ----------------------------
# The annual county table carries only forest, farmland and development. The
# other four classes exist per county at the nine five-year snapshots, which
# is what lets the Land cover tab offer every class rather than three.
#
# Note the denominator: these seven sum to the county's whole mapped
# footprint INCLUDING open water, not the land-only `land_acres` used for
# development rates. Shares computed from this table must say so.

snap_path <- file.path(DATA_PATH, "county_cover_snapshots.json")
if (file.exists(snap_path)) {
  snap <- fromJSON(snap_path, simplifyVector = TRUE)
  stopifnot(identical(as.integer(snap$years), SNAPSHOTS),
            length(snap$counties) == 133)

  COVER_COLS <- c("forest_acres", "agriculture_acres", "developed_acres",
                  "wetland_acres", "open_water_acres", "shrub_grass_acres",
                  "barren_acres")
  stopifnot(length(snap$groups) == length(COVER_COLS))

  county_cover <- map_dfr(names(snap$counties), function(g) {
    m <- snap$counties[[g]]            # 9 snapshots x 7 groups
    out <- as_tibble(m, .name_repair = ~ COVER_COLS)
    out$GEOID <- g
    out$name  <- payload$names[[g]]
    out$year  <- SNAPSHOTS
    out$mapped_acres <- rowSums(m)
    relocate(out, GEOID, name, year, mapped_acres)
  })

  stopifnot(nrow(county_cover) == 133 * length(SNAPSHOTS))
  write_csv(county_cover, file.path(OUT_PATH, "county_cover_snapshots.csv"))
  cat(sprintf("county_cover_snapshots.csv %s rows\n",
              format(nrow(county_cover), big.mark = ",")))
} else {
  warning("county_cover_snapshots.json not found; the Land cover tab will ",
          "fall back to forest/farmland/developed only.")
}

# ---- boundaries ------------------------------------------------------------
# Simplified at 100 m, which keeps county shapes legible at statewide zoom
# while cutting the file to roughly a tenth of the full-resolution version.

library(sf)
library(tigris)
options(tigris_use_cache = TRUE)

boundaries <- counties(state = "VA", cb = TRUE, year = 2022, progress_bar = FALSE) %>%
  st_transform(4326) %>%
  select(GEOID, NAME, LSAD) %>%
  st_make_valid() %>%
  st_simplify(dTolerance = 100, preserveTopology = TRUE) %>%
  st_make_valid()

stopifnot(nrow(boundaries) == 133,
          setequal(boundaries$GEOID, unique(county_year$GEOID)))

st_write(boundaries, file.path(OUT_PATH, "va_jurisdictions.geojson"),
         delete_dsn = TRUE, quiet = TRUE)

cat(sprintf("county_year.csv        %s rows\n", format(nrow(county_year), big.mark = ",")))
cat(sprintf("statewide_year.csv     %s rows\n", nrow(statewide_year)))
cat(sprintf("statewide_snapshot.csv %s rows\n", nrow(statewide_snapshot)))
cat(sprintf("endpoints.csv          %s rows\n", nrow(endpoints)))
cat(sprintf("va_jurisdictions.geojson %s features\n", nrow(boundaries)))

# ---- recolor the display rasters to the Insights palette ------------------
# The PNGs shipped by the Insights pipeline are the RAW renders: land cover in
# MAP_COLORS (forest #238443, agriculture #E6C84F ...) and new development in
# the Okabe-Ito DEV_COLORS. The article recolors them in the browser with the
# lookup tables in 10_maps.py; the dashboard overlays the images directly on a
# Leaflet basemap, so the recolor has to happen here instead -- otherwise the
# legend and the pixels disagree.

library(png)

# Option C, "Coastal Blue & Pink", as set by the v2 HTML dashboard. These are
# chosen to read on a dark basemap, which is why farmland is a warm sand
# rather than the blue of the earlier light-background palette.
COVER_LUT <- c("#238443" = "#409A86",  # forest
               "#E6C84F" = "#EEC592",  # farmland
               "#8A6F5C" = "#F589B8",  # developed
               "#B8AA78" = "#A8CF96",  # shrub and grass
               "#55A8A2" = "#9BB5D9",  # wetland
               "#477BAC" = "#4B81CD",  # open water
               "#969696" = "#C6B9DB")  # bare ground

# For the "1985 landscape" base, land already developed in 1985 is muted so the
# land built on since reads on top of it (BASE85_LUT in 10_maps.py).
BASE85_LUT <- replace(COVER_LUT, "#8A6F5C", "#6E5566")

DEV_LUT <- c("#E69F00" = "#C97E99",    # open space
             "#56B4E9" = "#B55E7E",    # low
             "#009E73" = "#9C3D5D",    # medium
             "#CC79A7" = "#861F41")    # high

recolor <- function(src, dest, lut) {
  a <- readPNG(src)
  if (dim(a)[3] < 4) stop("expected RGBA: ", src)
  hex <- toupper(rgb(a[, , 1], a[, , 2], a[, , 3]))
  hit <- match(hex, names(lut))
  unknown <- unique(hex[is.na(hit) & a[, , 4] > 0.5])
  if (length(unknown)) {
    stop(basename(src), " has colors missing from the lookup: ",
         paste(head(unknown, 5), collapse = ", "))
  }
  new <- col2rgb(lut[hit]) / 255
  for (ch in 1:3) a[, , ch][] <- new[ch, ]
  writePNG(a, dest)
}

RASTER_OUT <- file.path(APP_ROOT, "www", "rasters")
dir.create(RASTER_OUT, recursive = TRUE, showWarnings = FALSE)
# The reorganization split sources from deployment: the raw categorical
# renders are a reproducibility input, so they live beside this script.
raw_dir <- file.path(DATA_PATH, "raw_rasters")

# Every year the raw folder actually holds, rather than the nine snapshots.
# The upstream article now renders all 41 (assets/frames/annual), at half the
# width of the old nine, which is the trade that lets the maps step a year at
# a time. RASTER_BOUNDS is unchanged: same extent, same aspect ratio.
raster_years <- function(stem) {
  f <- list.files(raw_dir, pattern = sprintf("^%s_\\d{4}\\.png$", stem))
  sort(as.integer(sub(sprintf("^%s_(\\d{4})\\.png$", stem), "\\1", f)))
}

if (dir.exists(raw_dir)) {
  cover_years  <- raster_years("m5_cover")
  newdev_years <- raster_years("m7_newdev")
  if (!length(cover_years)) {
    stop("Land_Cover_Data/raw_rasters holds no m5_cover_<year>.png renders")
  }
  for (y in cover_years) {
    recolor(file.path(raw_dir, sprintf("m5_cover_%d.png", y)),
             file.path(RASTER_OUT, sprintf("m5_cover_%d.png", y)), COVER_LUT)
  }
  for (y in newdev_years) {
    recolor(file.path(raw_dir, sprintf("m7_newdev_%d.png", y)),
             file.path(RASTER_OUT, sprintf("m7_newdev_%d.png", y)), DEV_LUT)
  }
  recolor(file.path(raw_dir, "m5_cover_1985.png"),
           file.path(RASTER_OUT, "m5_cover_base85.png"), BASE85_LUT)

  # The app reads this to build its year sliders, so a folder with nine
  # renders and one with forty-one both work without an edit.
  write_csv(tibble(layer = c(rep("cover", length(cover_years)),
                             rep("newdev", length(newdev_years))),
                   year  = c(cover_years, newdev_years)),
            file.path(OUT_PATH, "raster_years.csv"))

  # Stale output from a previous run with a different year set would
  # otherwise be served alongside the new one.
  keep <- c(sprintf("m5_cover_%d.png", cover_years),
            sprintf("m7_newdev_%d.png", newdev_years), "m5_cover_base85.png")
  stale <- setdiff(list.files(RASTER_OUT, pattern = "\\.png$"), keep)
  if (length(stale)) {
    file.remove(file.path(RASTER_OUT, stale))
    cat(sprintf("removed %d stale rasters\n", length(stale)))
  }

  cat(sprintf("recolored %d cover + %d development rasters (%d-%d)\n",
              length(cover_years), length(newdev_years),
              min(cover_years), max(cover_years)))
} else {
  warning("Land_Cover_Data/raw_rasters not found; rasters left in their source colors.")
}

# ---- the two embedded article figures -------------------------------------
# These used to be scraped out of the v1 article's srcdoc attributes. The v1
# article is four versions old, so the two panels carried a basemap, a
# projection and a palette that matched nothing else on the page, and no
# amount of restyling here was going to change that.
#
# They are now built by the article's own 16_maps_3d.py, straight into
# www/figures, from the same county loader and the same basemap_uri() as the
# published Figure 3 -- with the mode pickers rendered as dropdowns, because
# the dashboard frames them inside its own cards. Nothing to do here but
# check they are present.
#
#   cd "insights page/01_land cover" && python scripts/16_maps_3d.py
#
FIGS <- file.path(APP_ROOT, "www", "figures",
                  c("fig5_intensity_3d.html", "fig6_development_types.html"))
missing <- FIGS[!file.exists(FIGS)]
if (length(missing)) {
  warning("missing dashboard figures: ", paste(basename(missing), collapse = ", "),
          " - run scripts/16_maps_3d.py in the insights folder")
} else {
  cat("figures 5 and 6 present, built by 16_maps_3d.py\n")
}
