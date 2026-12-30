"""Create disjoint class-only display rasters from existing development snapshots."""
import base64, io, json, re
from pathlib import Path
import numpy as np
from PIL import Image
p=Path(__file__).resolve().parent.parent/'data'/'data.json'
d=json.loads(p.read_text())
palette=np.array([[230,159,0],[86,180,233],[0,158,115],[204,121,167]],dtype=np.int32)
# Light colors for the four development types (match IC in dashboard.js).
OUT=np.array([[184,169,255],[142,209,252],[126,224,180],[247,168,208]],dtype=np.uint8)
out={}
for key,uri in d['frames'].items():
    if not re.fullmatch(r'm7_newdev_\d{4}',key):continue
    year=key.rsplit('_',1)[1]
    src=np.array(Image.open(io.BytesIO(base64.b64decode(uri.split(',')[1]))).convert('RGBA'))
    visible=src[:,:,3]>0
    classification=np.argmin(((src[:,:,:3].astype(np.int32)[:,:,None,:]-palette[None,None,:,:])**2).sum(axis=3),axis=2)
    reconstructed=np.zeros_like(src)
    for k in range(4):
        mask=(classification==k)&visible
        rgba=np.zeros_like(src);rgba[mask]=src[mask]
        # Keep display pixel RGB/alpha unchanged; only other categories become transparent.
        reconstructed[mask]=rgba[mask]
        rgba[mask,:3]=OUT[k]  # light display colors; open space stays apart from the gold new-development footprint
        f=io.BytesIO();Image.fromarray(rgba).save(f,format='PNG',optimize=True)
        out[f'{year}_{k}']='data:image/png;base64,'+base64.b64encode(f.getvalue()).decode()
    assert np.array_equal(reconstructed[visible],src[visible]),year
d['intensityFrames']=out
p.write_text(json.dumps(d,separators=(',',':')).replace('</','<\\/'))
print(f'Prepared {len(out)} disjoint intensity display layers; original visible source pixels preserved.')
