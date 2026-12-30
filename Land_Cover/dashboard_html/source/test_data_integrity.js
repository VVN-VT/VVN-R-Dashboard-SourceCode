// Data checks for the embedded dashboard data. Run: node test_data_integrity.js [data.json]
const fs=require('fs'),path=require('path');
const D=JSON.parse(fs.readFileSync(process.argv[2]||path.join(__dirname,'data.json'),'utf8'));
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const ids=Object.keys(D.annual),Y=D.years;
ok(ids.length===133,'133 counties and independent cities ('+ids.length+')');
ok(Y.length===41&&Y[0]===1985&&Y.at(-1)===2025,'41 years, 1985-2025');
ok(D.counties.length===133&&new Set(D.counties.map(c=>c.id)).size===133,'county list unique');
ok(ids.every(i=>D.annual[i].length===41),'one record per county-year ('+ids.length*41+' observations)');
let neg=0,dec=0,orig=0,typ=0,maxTyp=0,maxOrig=0;
for(const i of ids){const r=D.annual[i];
 r.forEach((a,k)=>{ if(a.slice(2,8).some(v=>v<0)||a.slice(8,12).some(v=>v!==null&&v<0))neg++;
  if(k&&a[2]<r[k-1][2]-1e-6)dec++;
  {const d=Math.abs(a.slice(3,8).reduce((s,v)=>s+v,0)-a[2]);maxOrig=Math.max(maxOrig,d);if(d>3)orig++}
  if(a[8]!==null){const d=Math.abs(a.slice(8,12).reduce((s,v)=>s+v,0)-a[2]);maxTyp=Math.max(maxTyp,d);if(d>1)typ++}});}
ok(neg===0,'no negative development acreage');
ok(dec===0,'cumulative new development never decreases');
ok(orig===0,'original land-cover classes sum to new development (max diff '+maxOrig.toFixed(1)+' acres, integer rounding)');
ok(typ===0,'development types sum to new development (max diff '+maxTyp.toFixed(2)+' acre)');
for(const pre of ['m5_cover_','m7_newdev_','annual_new_'])ok(Y.filter(y=>y>1985||pre!=='annual_new_').every(y=>D.frames[pre+y]),'raster for every year: '+pre);
ok(Y.every(y=>D.cover.years.includes(y)),'land-cover composition for every year');
// statewide = sum of counties by construction in dashboard.js (agg); assert here too
const st=Y.map((_,k)=>ids.reduce((s,i)=>s+D.annual[i][k][2],0));
ok(st.every((v,k)=>!k||v>=st[k-1]),'statewide cumulative new development is non-decreasing ('+Math.round(st.at(-1)).toLocaleString()+' acres in 2025)');
process.exit(fail?1:0);
