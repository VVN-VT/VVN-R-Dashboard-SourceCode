import json, base64, io
from pathlib import Path
import numpy as np
from PIL import Image
p=Path(__file__).resolve().parent.parent/'data'/'data.json'
d=json.loads(p.read_text())
old=['#238443','#e6c84f','#8a6f5c','#55a8a2','#477bac','#b8aa78','#969696']
new=['#409A86','#EEC592','#F589B8','#9BB5D9','#4B81CD','#A8CF96','#C6B9DB']
new_pal=new
def rgb(c):return tuple(bytes.fromhex(c[1:]))
def load(y):
 a=np.array(Image.open(io.BytesIO(base64.b64decode(d['frames']['m5_cover_'+str(y)].split(',')[1]))).convert('RGBA'))
 cat=np.zeros(a.shape[:2],np.uint8)
 for i,col in enumerate(old,1):cat[((a[:,:,:3]==rgb(col)).all(2))&(a[:,:,3]>0)]=i
 assert np.count_nonzero(cat)==np.count_nonzero(a[:,:,3])
 return cat
def encode(c,pal):
 # 0 is transparent; all other codes represent real displayed source classifications.
 im=Image.fromarray(c.astype('uint8'),'P')
 palette=[(0,0,0)]+[rgb(v) for v in pal]
 im.putpalette(sum((list(v) for v in palette),[])+[0]*(768-3*len(palette)))
 f=io.BytesIO(); im.save(f,format='PNG',optimize=True,transparency=0)
 return 'data:image/png;base64,'+base64.b64encode(f.getvalue()).decode()
base=load(1985)
ex={}
for y in sorted(d['cover']['years']):
 a=load(y)
 ex[f'cover_{y}_all']=encode(a,new)
 for k in range(1,8):
  c=np.where(a==k,1,np.where(a>0,2,0))
  ex[f'cover_{y}_{k-1}']=encode(c,[new[k-1],'#28343C'])
 valid=(base>0)&(a>0)
 # With every class selected, a single pink for "changed" threw away the one
 # thing the all-classes view can show: what the land turned into. Changed
 # pixels now carry their current class color, unchanged stay dark.
 ch=np.where(valid,np.where(a!=base,a+1,1),0)
 ex[f'change_{y}_all']=encode(ch,['#28343C']+new_pal)
 for k in range(1,8):
  # Endpoint transitions into/from selected class, not annual first entries.
  c=np.where(valid,np.where((a==k)&(base!=k),2,np.where((a!=k)&(base==k),3,1)),0)
  ex[f'change_{y}_{k-1}']=encode(c,['#28343C','#E588A6','#79AFD7'])
d['explorerFrames']=ex
print('Explorer images:',len(ex),'embedded bytes',sum(len(x) for x in ex.values()))
a=np.array(Image.open(io.BytesIO(base64.b64decode(d['frames']['m5_cover_1985'].split(',')[1]))).convert('RGBA'))
valid=a[:,:,3]>0
orig=['#238443','#e6c84f','#8a6f5c','#55a8a2','#477bac','#b8aa78','#969696']
pal=['#285D51','#826C50','#29343B','#29343B','#304E7B','#29343B','#29343B']
def rgb(h):return tuple(bytes.fromhex(h[1:]))
def encode(arr):
 im=Image.fromarray(arr.astype(np.uint8),'RGBA');f=io.BytesIO();im.save(f,format='PNG',optimize=True);return 'data:image/png;base64,'+base64.b64encode(f.getvalue()).decode()
b=np.zeros_like(a);b[:,:,3]=a[:,:,3]
for old,new in zip(orig,pal):b[(a[:,:,:3]==rgb(old)).all(2)&valid,:3]=rgb(new)
d['originLandscape']=encode(b)
b[:,:,:3]=np.where(valid[:,:,None],np.array([72,92,82]),0);d['originSlab']=encode(b)

p.write_text(json.dumps(d,separators=(',',':')).replace('</','<\\/'))
print('Prepared all map explorer and origin display frames.')
