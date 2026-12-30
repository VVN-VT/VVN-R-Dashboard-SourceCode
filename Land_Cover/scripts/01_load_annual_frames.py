"""Replace the nine snapshot map frames with all forty-one annual ones.

The dashboard was built around nine five-year rasters, so every map in it
stepped in fives while the sliders, the county series and the charts were
already annual. dashboard.js never assumed nine: available() snaps a
requested year to the nearest frame it has and labels the map accordingly.
Give it forty-one and the snapping becomes a no-op -- the maps step a year
at a time and the label stops apologizing for a nearest-snapshot.

The annual frames come from the article's 08_annual_frames.py at 1500 px,
half the width of the nine. That is deliberate: at full width the cover set
alone is about 37 MB, and the explorer frames derived from it would put this
file past 20 MB for detail no 720-pixel map can show.

Also widens `cover` from nine dates to forty-one, from the same reductions,
so the composition charts move with the maps.

Run before 02_prepare_map_frames.py and 03_prepare_intensity_frames.py; those two
derive everything they draw from `frames` and need no change themselves.
"""
import base64
import csv
import io
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from lc_paths import DATA_JSON as DATA

# the article's build output, found by walking up to the shared root
def find(rel):
    for up in HERE.parents:
        p = up / rel
        if p.exists():
            return p
    sys.exit(f"could not find {rel} above {HERE}")


FRAMES = find("insights page/01_land cover/assets/frames/annual")
COVER_CSV = find("insights page/01_land cover/datasets/county_cover_annual.csv")
INTENSITY_CSV = find("insights page/01_land cover/datasets/county_development_intensity_annual.csv")
YEARS = list(range(1985, 2026))
ORDER = ["forest", "agriculture", "developed", "wetlands",
         "open_water", "shrub_grass", "barren"]


# What the reference actually shipped. Its embedded frames are 1200x557, so
# the 1500 px renders are finer than the dashboard has ever drawn: resampling
# down to 1200 costs nothing visible and takes the derived explorer frames
# from 46 KB each to about 24 KB, which is the difference between a file that
# opens and one that does not.
DISPLAY_W = 1200


def uri(path):
    from PIL import Image
    im = Image.open(path).convert("RGBA")
    if im.width > DISPLAY_W:
        # NEAREST, never a smooth filter: these are categorical rasters and
        # any interpolation invents colors that belong to no class, which the
        # frame derivation asserts against and would fail on.
        im = im.resize((DISPLAY_W, round(im.height * DISPLAY_W / im.width)),
                       Image.Resampling.NEAREST)
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def main():
    d = json.loads(DATA.read_text())
    before = len(json.dumps(d, separators=(",", ":")))

    keep = {k: v for k, v in d["frames"].items()
            if not k.startswith(("m5_cover_", "m7_newdev_", "annual_new_"))}
    frames = dict(keep)
    missing = []
    for y in YEARS:
        for stem in ("m5_cover", "m7_newdev", "annual_new"):
            p = FRAMES / f"{stem}_{y}.png"
            if not p.exists():
                missing.append(p.name); continue
            frames[f"{stem}_{y}"] = uri(p)
    if missing:
        sys.exit(f"missing {len(missing)} annual frames, first: {missing[0]}")
    d["frames"] = frames

    # the seven-class composition, every year, from the same reductions
    rows = list(csv.DictReader(COVER_CSV.open()))
    ids = sorted({r["GEOID"] for r in rows})
    byid = {g: {} for g in ids}
    for r in rows:
        byid[r["GEOID"]][int(r["year"])] = [
            round(float(r[c + "_acres"]), 1) for c in ORDER]
    d["cover"] = {
        "groups": ["Forest", "Agriculture", "Developed", "Wetlands",
                   "Open water", "Shrub/grass", "Barren"],
        "years": YEARS,
        "counties": {g: [byid[g][y] for y in YEARS] for g in ids},
    }

    # Development intensity, every year. It used to exist only at the nine
    # five-year snapshots, so the open-space share sat still for four years at
    # a time while every other figure moved. Slots 8-11 of each annual row are
    # open space, low, medium and high.
    irows = list(csv.DictReader(INTENSITY_CSV.open()))
    cols = ["open_space_acres", "low_acres", "medium_acres", "high_acres"]
    want = len(ids) * len(YEARS)
    if len(irows) != want:
        sys.exit(f"intensity table has {len(irows)} rows, expected {want}")
    if len({(r["GEOID"], int(r["year"])) for r in irows}) != want:
        sys.exit("intensity table has duplicate GEOID/year pairs")
    worst = 0.0
    for r in irows:
        target = d["annual"][r["GEOID"]][int(r["year"]) - 1985]
        vals = [float(r[c]) for c in cols]
        # The four classes are a partition of cumulative new development, so
        # they must sum to it. A mismatch means the two reductions ran on
        # different masks, which is a data problem, not a rounding one.
        gap = abs(sum(vals) - target[2])
        worst = max(worst, gap)
        # 1.0, not 0.5: target[2] is stored rounded to whole acres, which
        # alone costs 0.5, and the two reductions read the same mask on the
        # same grid to within 0.2. Anything past that is two series built
        # from different source versions -- regenerate the checkpoint, do
        # not widen this number.
        if gap > 1.0:
            sys.exit(f"intensity != cumulative development for {r['GEOID']} "
                     f"{r['year']}: {sum(vals):.1f} vs {target[2]:.1f}")
        target[8:12] = [round(v, 1) for v in vals]

    DATA.write_text(json.dumps(d, separators=(",", ":")).replace("</", "<\\/"))
    after = len(json.dumps(d, separators=(",", ":")))
    cov = sum(1 for k in frames if k.startswith("m5_cover_"))
    dev = sum(1 for k in frames if k.startswith("m7_newdev_"))
    new = sum(1 for k in frames if k.startswith("annual_new_"))
    print(f"frames: {cov} cover + {dev} development + {new} first-entry, "
          f"{len(YEARS)} years")
    print(f"cover:  {len(ids)} jurisdictions x {len(YEARS)} years x 7 classes")
    print(f"intensity: {len(irows):,} rows written to slots 8-11, "
          f"worst class-sum gap {worst:.2f} ac")
    print(f"data.json {before/1048576:.1f} MB -> {after/1048576:.1f} MB")


if __name__ == "__main__":
    main()
