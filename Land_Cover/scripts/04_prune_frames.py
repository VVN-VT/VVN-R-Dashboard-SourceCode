"""Drop the raw cover frames the finished dashboard never draws.

02_prepare_map_frames.py turns every m5_cover_<year> into sixteen explorer
frames, and from then on dashboard.js draws those, not the source. The one
exception is m5_cover_1985, which the development tab uses as its base.
Keeping the other forty costs about 8 MB in a file that has to be opened
from disk.

This is safe to run, skip, or run twice. It removes nothing that cannot be
put back: 01_load_annual_frames.py reads the frames from the article's
assets/frames/annual and rewrites them whenever it runs, so the full
rebuild is always

    python 01_load_annual_frames.py     # restores all 82 raw frames
    python 02_prepare_map_frames.py        # derives the explorer frames
    python 03_prepare_intensity_frames.py  # derives the intensity frames
    python 04_prune_frames.py           # drops what is no longer drawn
    python 05_build_dashboard.py           # writes the standalone HTML
"""
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from lc_paths import DATA_JSON as DATA
KEEP_COVER = {"m5_cover_1985"}          # the development tab's base layer

# A 1x1 transparent PNG. Only m5_cover_1985 is ever drawn; the other forty
# exist so that the year index above still sees forty-one selectable years.
BLANK = ("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ"
         "AAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")


def main():
    d = json.loads(DATA.read_text())
    before = len(json.dumps(d, separators=(",", ":")))
    frames = d["frames"]

    if not d.get("explorerFrames"):
        sys.exit("explorerFrames is empty; run 02_prepare_map_frames.py first, "
                 "or this would throw away the only copy of the cover rasters")

    # Blanked, not deleted. dashboard.js builds its list of selectable years
    # from the frame keys themselves --
    #   frameYears=p=>Y.filter(y=>D.frames[p+y]), available=(p,y)=>...
    # -- so removing the keys removed the years. The land-cover map silently
    # fell back to 1985 for every selection, which the reference's own test
    # caught as "Selected years not applied independently". The key has to
    # stay; only its pixels can go.
    drop = [k for k, v in frames.items()
            if re.fullmatch(r"m5_cover_\d{4}", k) and k not in KEEP_COVER
            and v != BLANK]
    for k in drop:
        frames[k] = BLANK
    d["frames"] = frames
    DATA.write_text(json.dumps(d, separators=(",", ":")).replace("</", "<\\/"))
    after = len(json.dumps(d, separators=(",", ":")))
    if drop:
        print(f"blanked {len(drop)} raw cover frames, kept {sorted(KEEP_COVER)} "
              f"with pixels; year index preserved")
    else:
        print("nothing to drop; already pruned")
    print(f"data.json {before/1048576:.1f} MB -> {after/1048576:.1f} MB")


if __name__ == "__main__":
    main()
