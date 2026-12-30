"""Where the build scripts find their inputs and write their output.

Two layouts are supported, so the same scripts run in both:

  published repo      Land_Cover/scripts/ + Land_Cover/data/   -> HTML in Land_Cover/
  working project     scripts/html/ + datasets/                -> HTML in dashboard_html/
                      (data.json stays beside the scripts)
"""
from pathlib import Path

HERE = Path(__file__).resolve().parent

if (HERE.parent / "data").is_dir():                 # published repo
    DATA = HERE.parent / "data"
    DATA_JSON = DATA / "data.json"
    OUTPUT = HERE.parent
else:                                               # working project
    DATA = HERE.parent.parent / "datasets"
    DATA_JSON = HERE / "data.json"
    OUTPUT = HERE.parent.parent / "dashboard_html"
