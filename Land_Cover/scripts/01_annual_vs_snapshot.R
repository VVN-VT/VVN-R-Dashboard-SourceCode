#!/usr/bin/env Rscript
# ---------------------------------------------------------------------------
# Item 1: can the maps step year by year?
#
# The dashboard's pixel maps are pre-rendered PNGs and only exist at the nine
# five-year snapshots. The question this script answers is not "is annual data
# available" -- county_year.csv is annual -- but "how much does five-year
# stepping actually hide", and therefore whether an annual COUNTY-level map is
# worth building in place of the annual pixel map that cannot be built.
#
# Writes: output/01_annual_vs_snapshot.txt
#         output/01_annual_statewide.csv
#         output/01_peak_years_by_county.csv
# ---------------------------------------------------------------------------

suppressMessages({library(dplyr); library(readr); library(tidyr)})

# Run from anywhere: LC_ROOT points at the '01_land cover' dashboard folder, and defaults to the
# parent of this scripts/ folder so "Rscript scripts/01_..." works unchanged.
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

cy <- read_csv(here("Deployment_Data", "county_year.csv"),
               show_col_types = FALSE, progress = FALSE)

SNAPSHOTS <- seq(1985, 2025, by = 5)
out <- file(here("Land_Cover_Data", "scripts", "output", "01_annual_vs_snapshot.txt"), "w")
say <- function(...) { cat(..., "\n", sep = "", file = out); cat(..., "\n", sep = "") }

# --- annual first-entry acreage, statewide ---------------------------------
# cumulative_new_development_acres counts each pixel once, in the first year it
# becomes developed. Its year-on-year difference is therefore the acreage that
# first entered development in that year -- the quantity the gold animation
# calls "annual new development".
annual <- cy %>%
  group_by(year) %>%
  summarize(cum = sum(cumulative_new_development_acres), .groups = "drop") %>%
  arrange(year) %>%
  mutate(new = cum - lag(cum))

say("STATEWIDE ANNUAL NEW DEVELOPMENT, 1986-2025")
say("  total 1985-2025            ", format(round(max(annual$cum)), big.mark = ","), " acres")
say("  mean per year              ", format(round(mean(annual$new, na.rm = TRUE)), big.mark = ","), " acres")
say("  busiest year               ", annual$year[which.max(annual$new)], " (",
    format(round(max(annual$new, na.rm = TRUE)), big.mark = ","), " acres)")
say("  quietest year              ",
    annual$year[which.min(replace(annual$new, is.na(annual$new), Inf))], " (",
    format(round(min(annual$new, na.rm = TRUE)), big.mark = ","), " acres)")
say("  ratio busiest:quietest     ",
    sprintf("%.1fx", max(annual$new, na.rm = TRUE) / min(annual$new, na.rm = TRUE)))

# --- what five-year stepping hides -----------------------------------------
# Within each five-year interval, how far does the busiest single year sit
# from an even fifth of the interval's total? A snapshot-stepped map implicitly
# shows every year of the interval as one undifferentiated block.
intervals <- tibble(from = head(SNAPSHOTS, -1), to = tail(SNAPSHOTS, -1)) %>%
  rowwise() %>%
  mutate(
    block   = sum(annual$new[annual$year > from & annual$year <= to], na.rm = TRUE),
    peak    = max(annual$new[annual$year > from & annual$year <= to], na.rm = TRUE),
    trough  = min(annual$new[annual$year > from & annual$year <= to], na.rm = TRUE),
    peak_yr = annual$year[annual$year > from & annual$year <= to][
                which.max(annual$new[annual$year > from & annual$year <= to])],
    peak_sh = 100 * peak / block,
    spread  = peak / trough) %>%
  ungroup()

say("")
say("WITHIN EACH FIVE-YEAR BLOCK (an even split would be 20.0% per year)")
for (i in seq_len(nrow(intervals))) {
  r <- intervals[i, ]
  say(sprintf("  %d-%d  block %9s ac   busiest %d = %4.1f%% of it   peak:trough %.2fx",
              r$from, r$to, format(round(r$block), big.mark = ","),
              r$peak_yr, r$peak_sh, r$spread))
}
say("")
say("  worst within-block concentration: ",
    sprintf("%.1f%% in one year (%d-%d)", max(intervals$peak_sh),
            intervals$from[which.max(intervals$peak_sh)],
            intervals$to[which.max(intervals$peak_sh)]))

# --- do counties peak in the same year? ------------------------------------
# If every county's busiest year fell inside the same interval, a snapshot map
# would at least rank places correctly. This is the test of that.
peaks <- cy %>%
  arrange(GEOID, year) %>%
  group_by(GEOID, name, type) %>%
  mutate(new = cumulative_new_development_acres -
               lag(cumulative_new_development_acres)) %>%
  filter(!is.na(new)) %>%
  summarize(total = sum(new),
            peak_year = year[which.max(new)],
            peak_acres = max(new),
            peak_share = 100 * max(new) / sum(new),
            .groups = "drop")

say("")
say("COUNTY PEAK YEARS (n = ", nrow(peaks), ")")
say("  distinct peak years        ", length(unique(peaks$peak_year)),
    " of 40 possible")
say("  median peak year           ", median(peaks$peak_year))
say("  share of counties peaking in a snapshot year (1990,1995,...,2025): ",
    sprintf("%.1f%%", 100 * mean(peaks$peak_year %in% SNAPSHOTS)),
    "  (9 of 40 years = 22.5% if peaks were uniform)")
say("  median share of a county's own total falling in its busiest year: ",
    sprintf("%.1f%%", median(peaks$peak_share)))

tab <- sort(table(peaks$peak_year), decreasing = TRUE)
say("  most common peak years     ",
    paste(sprintf("%s (%d counties)", names(tab)[1:5], as.integer(tab)[1:5]),
          collapse = ", "))

write_csv(annual, here("Land_Cover_Data", "scripts", "output", "01_annual_statewide.csv"))
write_csv(peaks %>% arrange(desc(total)),
          here("Land_Cover_Data", "scripts", "output", "01_peak_years_by_county.csv"))

say("")
say("CONCLUSION")
say("  Annual stepping is impossible for the PIXEL maps: the renders exist")
say("  only at the nine snapshots, and nothing in Land_Cover_Data carries")
say("  pixel locations. It is fully possible, and the numbers above show it")
say("  is worth doing, for a COUNTY-level map: county_year.csv is annual for")
say("  all 41 years and 133 jurisdictions, and development is concentrated")
say("  unevenly enough inside each five-year block that stepping in fives")
say("  flattens real timing.")
close(out)
