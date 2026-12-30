from pathlib import Path
import argparse,base64,io,zipfile
p=argparse.ArgumentParser()
p.add_argument('--output',type=Path,default=Path(__file__).parent.parent/'VVN_Land_Cover_Dashboard_v2.html')
a=p.parse_args()
r=Path(__file__).parent
d=r.parent/'data'   # fonts and data.json live in ../data
# Website fonts, subset to Latin and embedded so the dashboard needs nothing external.
# (family, weight, style, file in ./fonts) -- matches the site's @font-face rules in
# vvn/client/src/style/base/fonts.css and its Typography component.
FONTS=[('GinesoCond',400,'normal','GinesoCond-400.woff2'),
       ('GinesoCond',600,'italic','GinesoCond-600-italic.woff2'),
       ('GinesoCond',700,'normal','GinesoCond-700.woff2'),
       ('AcherusGrotesque',400,'normal','AcherusGrotesque-400.woff2'),
       ('AcherusGrotesque',700,'normal','AcherusGrotesque-700.woff2')]
font_css=''.join("@font-face{font-family:'%s';font-weight:%d;font-style:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}"%(f,w,st,base64.b64encode((d/'fonts'/fn).read_bytes()).decode()) for f,w,st,fn in FONTS if (d/'fonts'/fn).exists())  # fonts optional: skipped if data/fonts is absent
source_names=('README.md','build_dashboard.py','dashboard.js','prepare_intensity_frames.py','prepare_map_frames.py','style.css','template.html','test_render.js','test_interaction.js','test_data_integrity.js','insight_project_brief.md')+tuple('fonts/'+f[3] for f in FONTS)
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
        src=next((q for q in (r/name,d/name) if q.exists()),None)   # scripts here, fonts/brief in ../data
        if src: z.write(src,name)
s=(r/'template.html').read_text().replace('__STYLE__',font_css+style_css).replace('__DATA__',(d/'data.json').read_text()).replace('__SOURCE_BUNDLE__',base64.b64encode(bundle.getvalue()).decode()).replace('__INSIGHT_BRIEF__',base64.b64encode((d/'insight_project_brief.md').read_bytes()).decode()).replace('__SCRIPT__',(r/'dashboard.js').read_text())
a.output.write_text(s)
print(a.output)
