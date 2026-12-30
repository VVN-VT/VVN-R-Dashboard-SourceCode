from pathlib import Path
import argparse,base64,io,zipfile
from lc_paths import DATA_JSON, OUTPUT
p=argparse.ArgumentParser()
p.add_argument('--output',type=Path,default=OUTPUT/'VVN_Land_Cover_Dashboard_v2.html')
a=p.parse_args()
a.output.parent.mkdir(parents=True,exist_ok=True)
r=Path(__file__).parent
# Website fonts, subset to Latin and embedded so the dashboard needs nothing external.
# (family, weight, style, file in ./fonts) -- matches the site's @font-face rules in
# vvn/client/src/style/base/fonts.css and its Typography component.
FONTS=[('GinesoCond',400,'normal','GinesoCond-400.woff2'),
       ('GinesoCond',600,'italic','GinesoCond-600-italic.woff2'),
       ('GinesoCond',700,'normal','GinesoCond-700.woff2'),
       ('AcherusGrotesque',400,'normal','AcherusGrotesque-400.woff2'),
       ('AcherusGrotesque',700,'normal','AcherusGrotesque-700.woff2')]
font_css=''.join("@font-face{font-family:'%s';font-weight:%d;font-style:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}"%(f,w,st,base64.b64encode((Path(__file__).parent/'fonts'/fn).read_bytes()).decode()) for f,w,st,fn in FONTS)
source_names=('README.md','lc_paths.py','00_build_base_data.py','01_load_annual_frames.py','02_prepare_map_frames.py','03_prepare_intensity_frames.py','04_prune_frames.py','verify_rebuild.py','check_insight_consistency.py','05_build_dashboard.py','dashboard.js','style.css','template.html','test_render.js','test_interaction.js','test_data_integrity.js')+tuple('fonts/'+f[3] for f in FONTS)+tuple('base_assets/'+q.name for q in sorted((Path(__file__).parent/'base_assets').iterdir()))
import re
def scope_theme(css,scope='html[data-theme=light] '):
    # Rules between the markers apply only when the light theme is on.
    a=css.index('/* @theme-light'); z=css.index('/* @end-theme-light */')
    block=re.sub(r'/\*.*?\*/','',css[a:z],flags=re.S)
    def one(m):
        sels=[x.strip() for x in m.group(1).split(',')]
        sels=[x if x.startswith('html[data-theme') else scope+x for x in sels]
        return ','.join(sels)+'{'+m.group(2)+'}'
    return css[:a]+re.sub(r'([^{}]+)\{([^{}]*)\}',one,block)+css[z:]
style_css=scope_theme((r/'style.css').read_text())
bundle=io.BytesIO()
with zipfile.ZipFile(bundle,'w',zipfile.ZIP_DEFLATED) as z:
    for name in source_names:
        if (r/name).exists():   # the published repo carries only the generators
            z.write(r/name,name)
import datetime
# Published date = the date on this computer when the dashboard is built.
_d=datetime.date.today(); published=_d.strftime('%B ')+str(_d.day)+_d.strftime(', %Y')
s=(r/'template.html').read_text().replace('__PUBLISHED__',published).replace('__STYLE__',font_css+style_css).replace('__DATA__',DATA_JSON.read_text()).replace('__SOURCE_BUNDLE__',base64.b64encode(bundle.getvalue()).decode()).replace('__SCRIPT__',(r/'dashboard.js').read_text())
a.output.write_text(s)
print(a.output)
