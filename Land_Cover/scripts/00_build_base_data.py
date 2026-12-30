"""Step 0: build the base data.json from the original inputs.

Everything in data.json that is not a map raster is made here, so the build
chain can start from nothing:

    python3 00_build_base_data.py        # this script: writes data.json
    python3 01_load_annual_frames.py     # annual map frames + 41-year cover
    python3 02_prepare_map_frames.py
    python3 03_prepare_intensity_frames.py
    python3 04_prune_frames.py
    python3 05_build_dashboard.py

Inputs (in datasets/, or beside this script):
  ../../datasets/vvn_data.json                           county outlines (GeoJSON) and names
  ../../datasets/county_cover_annual.csv                 seven land-cover classes, per county and year
  ../../datasets/county_cumulative_development_annual.csv  new development and its 1985 origins
  ../../datasets/county_development_intensity_annual.csv   open / low / medium / high split
  base_assets/terrain.png, m7_hillshade.png     the two map base layers
  base_assets/about_*.jpg + about_images.json   the About-page photographs and credits
  base_assets/all_developed_snapshots.csv       all developed land at the nine snapshots (from the article's checkpoints)

What it writes:
  counties   id, name, label position and an SVG outline for each of the 133
             counties and independent cities, drawn on a 1200 x 557 map.
  years      1985 ... 2025.
  annual     for each county, 41 rows of 15 numbers:
               0 mapped area (all seven classes, including open water)
               1 mapped land area excluding open water
               2 cumulative new development (sum of the five origin columns)
               3-7 ... from: forest, farmland, shrub/grass, wetland, other
               8-11 open space, low, medium, high intensity
               12 all developed land (the class itself), at the nine five-year
                  snapshots only (null in between); the article's
                  all_developed_acres column
               13 forest   14 farmland
  frames     terrain and hillshade (the annual frames are added by step 1).
  aboutImages  the two About-page photographs with their credits.
"""
import base64
import csv
import json
import math
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
from lc_paths import DATA as LCD, DATA_JSON   # the source tables
BASE = HERE / "base_assets"
YEARS = list(range(1985, 2026))
ORIGIN_COLS = ["from_forest_acres", "from_farmland_acres", "from_shrub_grass_acres",
               "from_wetland_acres", "from_other_acres"]

# --- map projection -------------------------------------------------------
# Web Mercator onto the 1200 x 557 frame that every raster in the dashboard
# uses. These bounds were recovered from the published outlines and reproduce
# all 133 of them exactly.
WEST, EAST, NORTH, SOUTH = -83.9, -75.15, 39.55, 36.35
W_PX, H_PX = 1200, 557


def merc(lat):
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def project(lon, lat):
    return ((lon - WEST) / (EAST - WEST) * W_PX,
            (merc(NORTH) - merc(lat)) / (merc(NORTH) - merc(SOUTH)) * H_PX)


def rings(geom):
    c = geom["coordinates"]
    return [r for poly in c for r in poly] if geom["type"] == "MultiPolygon" else c


def svg_path(geom):
    return "".join("M" + "L".join("%.1f,%.1f" % project(*p) for p in r) + "Z"
                   for r in rings(geom))


def centroid(pts):
    a = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        k = x0 * y1 - x1 * y0
        a += k
        cx += (x0 + x1) * k
        cy += (y0 + y1) * k
    a /= 2
    return cx / (6 * a), cy / (6 * a), abs(a)


# Where a county's own centroid would put its label somewhere unhelpful (an
# independent city inside it, a long thin shape), the label sits at a chosen
# whole-pixel position instead.
LABEL_OVERRIDES = {
    "51081": (870.0, 502.0),   # Greensville County
    "51087": (892.0, 353.0),   # Henrico County
    "51089": (552.0, 503.0),   # Henry County
    "51161": (529.0, 401.0),   # Roanoke County
}


def label_xy(geoid, geom):
    if geoid in LABEL_OVERRIDES:
        return LABEL_OVERRIDES[geoid]
    big = max(([project(*p) for p in r] for r in rings(geom)),
              key=lambda r: centroid(r)[2])
    x, y, _ = centroid(big)
    return round(x, 2), round(y, 2)


def read(name):
    with (LCD / name).open() as f:
        return list(csv.DictReader(f))


def uri(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


def main():
    vvn = json.loads((LCD / "vvn_data.json").read_text())
    feats = {f["properties"]["GEOID"]: f for f in vvn["outlines"]["features"]}
    ids = sorted(feats)
    assert len(ids) == 133, len(ids)

    counties = []
    for g in ids:
        f = feats[g]
        x, y = label_xy(g, f["geometry"])
        counties.append({"id": g, "name": f["properties"]["NAMELSAD"],
                         "x": x, "y": y, "path": svg_path(f["geometry"])})

    cover = {(r["GEOID"], int(r["year"])): r for r in read("county_cover_annual.csv")}
    cum = {(r["GEOID"], int(r["year"])): r
           for r in read("county_cumulative_development_annual.csv")}
    inten = {(r["GEOID"], int(r["year"])): r
             for r in read("county_development_intensity_annual.csv")}
    classes = ["forest", "agriculture", "developed", "wetlands",
               "open_water", "shrub_grass", "barren"]
    snapshots = set(range(1985, 2026, 5))
    # all developed land (the class itself) at the nine snapshots, from the
    # article's cumulative checkpoints
    with (BASE / "all_developed_snapshots.csv").open() as f:
        alldev = {(r["geoid"], int(r["year"])): r["all_developed_acres"]
                  for r in csv.DictReader(f)}
    annual = {}
    for g in ids:
        # The mapped footprint is one fixed mask per county, so slots 0 and 1
        # take their 1985 values for every year.
        c0 = cover[(g, 1985)]
        total0 = sum(float(c0[k + "_acres"]) for k in classes)
        rows = []
        for y in YEARS:
            c = cover[(g, y)]
            u = cum[(g, y)]
            i = inten[(g, y)]
            rows.append([
                round(total0), round(total0 - float(c0["open_water_acres"])),
                # the sum of the five origin columns, as the article's own table
                # computes it (not the rounded total column)
                round(sum(float(u[k]) for k in ORIGIN_COLS)),
                *[round(float(u[k])) for k in ORIGIN_COLS],
                round(float(i["open_space_acres"]), 1),
                round(float(i["low_acres"]), 1),
                round(float(i["medium_acres"]), 1),
                round(float(i["high_acres"]), 1),
                round(float(alldev[(g, y)])) if y in snapshots else None,
                round(float(c["forest_acres"])),
                round(float(c["agriculture_acres"])),
            ])
        annual[g] = rows


    about = []
    for m in json.loads((BASE / "about_images.json").read_text()):
        m = dict(m)
        m["uri"] = uri(BASE / m.pop("file"), "image/jpeg")
        about.append(m)

    data = {
        "counties": counties,
        "years": YEARS,
        "annual": annual,
        "cover": {},
        "frames": {"terrain": uri(BASE / "terrain.png", "image/png"),
                   "m7_hillshade": uri(BASE / "m7_hillshade.png", "image/png")},
        "aboutImages": about,
    }
    DATA_JSON.write_text(
        json.dumps(data, separators=(",", ":")).replace("</", "<\\/"))
    print(f"base data.json: {len(counties)} counties x {len(YEARS)} years, "
          f"{len(about)} About photos")


if __name__ == "__main__":
    main()
