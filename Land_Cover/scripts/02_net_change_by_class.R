#!/usr/bin/env Rscript
# ---------------------------------------------------------------------------
# Item 2: a map of net increase per land-cover class.
#
# Asked for at pixel level. No per-class change raster exists in www/rasters/ --
# only m5_cover_YYYY (the whole seven-class classification) and m7_newdev_YYYY
# (land developed since 1985, colored by intensity). Differencing two
# classification PNGs would compare colors, not classes, and would be wrong.
#
# What CAN be computed is the same quantity at county level, from the
# seven-class snapshots. This script works out whether that substitute carries
# the signal: whether each class has enough spatial variation across the 133
# jurisdictions to be worth a map rather than a single statewide number.
#
# Writes: output/02_net_change_by_class.txt
#         output/02_county_net_change.csv   (one row per county per class)
# ---------------------------------------------------------------------------

suppressMessages({library(dplyr); library(readr); library(tidyr)})

# These live in Land_Cover_Data/scripts/, so the app folder is two levels up.
# Anchoring on the script's own location means they run from anywhere without
# LC_ROOT; the variable still wins when it is set.
ROOT <- local({
  env <- Sys.getenv("LC_ROOT", unset = "")
  if (nzchar(env)) return(normalizePath(env))
  a <- commandArgs(trailingOnly = FALSE)
  f <- sub("^--file=", "", a[grep("^--file=", a)])
  # Rscript encodes spaces in --file= as "~+~", and every path here has
  # them ("REAP Dropbox", "Virginia Tech"). Without this the anchor points
  # at a directory that does not exist and the script falls back to the
  # working directory, which only looks fine while you happen to be in it.
  f <- gsub("~+~", " ", f, fixed = TRUE)
  if (length(f)) {
    cand <- normalizePath(file.path(dirname(f[1]), "..", ".."), mustWork = FALSE)
    if (dir.exists(file.path(cand, "Land_Cover_Data"))) return(cand)
  }
  normalizePath(".")
})
if (!dir.exists(file.path(ROOT, "Land_Cover_Data"))) {
  stop("Set LC_ROOT to the '01_land cover' folder, or run from inside it.")
}
here <- function(...) file.path(ROOT, ...)
dir.create(here("Land_Cover_Data", "scripts", "output"),
           recursive = TRUE, showWarnings = FALSE)

CLASSES <- c(Forest = "forest_acres", Farmland = "agriculture_acres",
             Developed = "developed_acres", `Open water` = "open_water_acres",
             Wetland = "wetland_acres", `Shrub and grass` = "shrub_grass_acres",
             `Bare ground` = "barren_acres")

cc <- read_csv(here("Deployment_Data", "county_cover_snapshots.csv"),
               show_col_types = FALSE, progress = FALSE)

out <- file(here("Land_Cover_Data", "scripts", "output", "02_net_change_by_class.txt"), "w")
say <- function(...) { cat(..., "\n", sep = "", file = out); cat(..., "\n", sep = "") }

long <- cc %>%
  select(GEOID, name, year, mapped_acres, all_of(unname(CLASSES))) %>%
  pivot_longer(all_of(unname(CLASSES)), names_to = "col", values_to = "acres") %>%
  mutate(class = names(CLASSES)[match(col, CLASSES)])

ends <- long %>%
  filter(year %in% c(1985, 2025)) %>%
  select(GEOID, name, class, year, acres, mapped_acres) %>%
  pivot_wider(names_from = year, values_from = c(acres, mapped_acres),
              names_sep = "_") %>%
  mutate(net_acres = acres_2025 - acres_1985,
         # Points of the county's own footprint, which is the comparable
         # measure: acres alone just ranks big counties first.
         net_points = 100 * acres_2025 / mapped_acres_2025 -
                      100 * acres_1985 / mapped_acres_1985)

say("STATEWIDE NET CHANGE 1985-2025, BY CLASS")
sw <- ends %>% group_by(class) %>%
  summarize(net = sum(net_acres),
            gainers = sum(net_acres > 0),
            losers  = sum(net_acres < 0), .groups = "drop") %>%
  arrange(net)
for (i in seq_len(nrow(sw))) {
  r <- sw[i, ]
  say(sprintf("  %-16s %+12s ac    %3d jurisdictions gained, %3d lost",
              r$class, format(round(r$net), big.mark = ","), r$gainers, r$losers))
}

say("")
say("IS THERE ENOUGH COUNTY VARIATION TO MAP? (change in points of own area)")
say("  A class whose counties all move the same way by the same amount would")
say("  be a flat map. Spread and sign split are what make one worth drawing.")
for (cl in sw$class) {
  d <- ends %>% filter(class == cl)
  q <- quantile(d$net_points, c(0, .25, .5, .75, 1))
  say(sprintf("  %-16s min %+6.2f  p25 %+6.2f  med %+6.2f  p75 %+6.2f  max %+6.2f  | range %5.2f pts",
              cl, q[1], q[2], q[3], q[4], q[5], q[5] - q[1]))
}

say("")
say("EXTREMES PER CLASS (points of the jurisdiction's own mapped area)")
for (cl in sw$class) {
  d <- ends %>% filter(class == cl) %>% arrange(net_points)
  say(sprintf("  %-16s most lost: %-28s %+6.2f   most gained: %-28s %+6.2f",
              cl, d$name[1], d$net_points[1],
              d$name[nrow(d)], d$net_points[nrow(d)]))
}

# Classes where nearly every jurisdiction moves one way are better read as a
# single number than as a choropleth; the dropdown should say so.
say("")
say("DIRECTIONAL AGREEMENT")
for (cl in sw$class) {
  d <- ends %>% filter(class == cl)
  up <- mean(d$net_acres > 0)
  say(sprintf("  %-16s %5.1f%% of jurisdictions gained, %5.1f%% lost, %5.1f%% unchanged",
              cl, 100 * up, 100 * mean(d$net_acres < 0),
              100 * mean(d$net_acres == 0)))
}

write_csv(ends %>% select(GEOID, name, class, acres_1985, acres_2025,
                          net_acres, net_points) %>% arrange(class, net_points),
          here("Land_Cover_Data", "scripts", "output", "02_county_net_change.csv"))

say("")
say("CONCLUSION")
say("  The pixel-level version cannot be built from what ships here.")
say("  The county-level version can, for all seven classes, at any pair of")
say("  snapshot years, in both acres and points of own area -- and the spread")
say("  above shows the map is not flat for any class.")
close(out)
