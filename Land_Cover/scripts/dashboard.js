

'use strict';
const D=JSON.parse(document.getElementById('data').textContent), $=id=>document.getElementById(id);
const Y=D.years, C=D.counties, IDS=C.map(c=>c.id), byId=Object.fromEntries(C.map(c=>[c.id,c]));
const COV=['Forest','Farmland','Developed land','Wetlands','Open water','Shrubland and grassland','Barren land'];
const SOURCE_CC=['#238443','#e6c84f','#8a6f5c','#55a8a2','#477bac','#b8aa78','#969696'];
const CC=['#409A86','#EEC592','#F589B8','#9BB5D9','#4B81CD','#A8CF96','#C6B9DB'];
const DOM_COLORS=CC;
const ORG=['Forest','Farmland','Shrubland and grassland','Wetlands','Other land cover'], OC=[CC[0],CC[1],CC[5],CC[3],CC[6]];
const INT=['Open space','Low intensity','Medium intensity','High intensity'], IC_DARK=['#B8A9FF','#8ED1FC','#7EE0B4','#F7A8D0'];
// Light theme: deeper, clearly separated hues that hold up on the pale map base.
const IC_LIGHT=['#7C4DCC','#1E6FC0','#16A06B','#D1306F'];
let IC=IC_DARK;
const IDEFS=['Parks, golf courses and lawns; less than 20% impervious surface','Lower-density residential areas; 20–49% impervious surface','More densely developed neighborhoods; 50–79% impervious surface','Commercial centers and large paved areas; 80–100% impervious surface'];
const TABS=['About','Land Cover','County Explorer','New Development','Land Conversion','Time Trends'];
// origin stays 'compare' (forest vs farmland): the picker that used to set it
// was removed from the origin panel, but every branch keyed off it is still
// exercised by the render tests, so the variable and its cases remain.
let tab=0, county='all', year=2025, cls='all', metric='dev', rankingPeriod='baseline', developmentPeriod='baseline', originPeriod='baseline', origin='compare', intensity='0', timeMode='rate', compMode='share', running=false, timer=null, muted=new Set();
const YEAR_BLOCKS={
 lcMap:{label:'Land-cover map and composition'},
 dominant:{label:'Dominant land cover'},rank:{label:'County rankings'},
 newDev:{label:'New development'},intensity:{label:'Development intensity'},origin:{label:'Development origins'}
};
const BLOCK_TABS={1:['lcMap'],2:['dominant','rank'],3:['newDev','intensity'],4:['origin'],5:['pace','conversion','composition']};
const blockYears=Object.fromEntries(Object.keys(YEAR_BLOCKS).map(k=>[k,2025]));
let activePlayBlock=null;
function withBlockYear(key,fn){const prev=year;year=blockYears[key];try{return fn()}finally{year=prev}}
function setBlockYear(key,value){
 // Each map owns its year: changing the development map's year must not drag
 // the intensity map along with it.
 const b=YEAR_BLOCKS[key];if(!b||!Number.isFinite(+value))return;
 const min=b.min||1985,step=b.step||1;
 blockYears[key]=Math.min(2025,Math.max(min,Math.round((+value-min)/step)*step+min));
 if(SHARED_YEAR_TABS[tab]&&(BLOCK_TABS[tab]||[]).includes(key)){
  BLOCK_TABS[tab].forEach(k=>{if(YEAR_BLOCKS[k])blockYears[k]=blockYears[key]});
  refresh();return;}
 refresh(key);}
let mapSerial=0;const maskCache=new Map();
const LC_COLORS=CC;
let originScope='top',originUnit='rate',originChartUnit='share';
// The first developed-land map used to draw the cumulative footprint and the
// single-year circles on top of each other, which read as one layer. They are
// now separate views.
let newdevView='annual';
let lcMode='cover',lcRelief=false,lcBorders=true,lcViewport=null,lcViewportCounty=null,lcDragging=false;

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>Math.round(x).toLocaleString('en-US'), percent=(a,b)=>b>0?(100*a/b).toFixed(1)+'%':'—', total=a=>a.reduce((x,y)=>x+y,0), sumRows=rows=>rows[0].map((_,j)=>rows.some(r=>r[j]===null)?null:rows.reduce((s,r)=>s+r[j],0));
const getIds=()=>county==='all'?IDS:[county], name=()=>county==='all'?'Virginia statewide':byId[county].name;
const row=(i,y)=>D.annual[i][y-1985], agg=(y,ids=getIds())=>sumRows(ids.map(i=>row(i,y)));
const frameYears=prefix=>Y.filter(y=>D.frames[prefix+y]), available=(prefix,y)=>frameYears(prefix).filter(x=>x<=y).at(-1);
const exactCover=(i,y)=>{const k=D.cover.years.indexOf(y);return k<0?null:D.cover.counties[i][k]};
function coverData(y,ids=getIds(),forceSimple=false){
 const full=D.cover.years.includes(y)&&!forceSimple;
 if(full)return {labels:COV,colors:CC,values:sumRows(ids.map(i=>exactCover(i,y))),full};
 const a=agg(y,ids);return {labels:['Forest','Farmland','All other land cover'],colors:[CC[0],CC[1],'#adb2a5'],values:[a[13],a[14],Math.max(0,a[0]-a[13]-a[14])],full};
}
function finding(){return ''}
const subject=()=>county==='all'?'Virginia':byId[county].name;
const order=(vals)=>vals.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v||a.i-b.i);
const acreage=n=>fmt(n)+' acre'+(Math.round(n)===1?'':'s');
function compositionFinding(labels,values,place,y,kind='mapped land'){
 const den=total(values);if(!den)return 'No '+kind+' area is recorded for '+place+' in '+y+'.';
 const ranked=order(values),a=ranked[0],b=ranked[1];
 const lead=labels[a.i]+' made up '+percent(a.v,den)+' of '+kind+' in '+place+' in '+y;
 return lead+(b&&b.v>0?', followed by '+labels[b.i].toLowerCase()+' at '+percent(b.v,den)+'.':'.');
}
function landMapFinding(fy,filter){
 const d=coverData(fy),den=total(d.values);if(!den)return 'No mapped land cover is recorded for '+subject()+' in '+fy+'.';
 if(filter!==null&&d.full){const v=d.values[filter];return COV[filter]+' covered '+acreage(v)+' ('+percent(v,den)+') in '+subject()+' in '+fy+'.';}
 if(county==='all'){const counts=COV.map((_,i)=>IDS.filter(id=>dominant(id,fy)===i).length),a=order(counts)[0];return a.v?COV[a.i]+' was the largest land-cover class in '+a.v+' of Virginia’s '+IDS.length+' jurisdictions in '+fy+'.':'The dominant land-cover class could not be resolved from the available breakdown.';}
 return compositionFinding(d.labels,d.values,subject(),fy);
}
function netFinding(labels,values){
 const up=order(values)[0],down=order(values.map(v=>-v))[0],period='From 1985 to '+year+', ';
 if(year===1985)return '1985 is the baseline year, so there is no net change yet.';
 const facts=[];if(up.v>=.5)facts.push(labels[up.i]+' had the largest gain ('+acreage(up.v)+')');if(down.v>=.5)facts.push(labels[down.i]+' had the largest loss ('+acreage(down.v)+')');
 return facts.length?period+subject()+' saw these net changes: '+facts.map(x=>x.charAt(0).toLowerCase()+x.slice(1)).join(', while ')+'.':'Mapped land-cover areas in '+subject()+' changed by less than one acre after rounding.';
}
function dominanceFinding(){
 const counts=COV.map((_,i)=>IDS.filter(id=>dominant(id,year)===i).length),ranked=order(counts),a=ranked[0],b=ranked[1],unresolved=IDS.length-total(counts);
 if(!a.v)return 'Dominant classes could not be resolved for any jurisdiction in '+year+' from the available breakdown.';
 return COV[a.i]+' was the most common dominant class in '+year+', ranking first in '+a.v+' of '+IDS.length+' jurisdictions.'+(unresolved?' The dominant class remains unresolved in '+unresolved+' jurisdictions.':b.v?' '+COV[b.i]+' was next, leading in '+b.v+' jurisdictions.':'');
}
function annualMapFinding(newA){
 if(newA<=0)return 'No land entered development in '+subject()+' in '+year+'.';
 if(county!=='all')return subject()+' recorded '+acreage(newA)+' of land first classified as developed in '+year+'.';
 const rank=IDS.map(id=>({id,v:row(id,year)[2]-row(id,Math.max(1985,year-1))[2]})).sort((a,b)=>b.v-a.v);
 return byId[rank[0].id].name+' recorded the most new developed land in '+year+' ('+acreage(rank[0].v)+'), accounting for '+percent(rank[0].v,newA)+' of the statewide total.';
}
function annualBarFinding(){
 const values=Y.map(y=>y===1985?0:agg(y)[2]-agg(y-1)[2]),peak=order(values)[0],v=values[year-1985];
 if(peak.v<=0)return 'No land entered development in '+subject()+' during 1986–2025.';
 return 'New development in '+subject()+' peaked in '+Y[peak.i]+' at '+acreage(peak.v)+'. '+(year===1985?'The series begins at zero in the 1985 baseline.':year===Y[peak.i]?'The selected year is that peak.':'In '+year+', '+acreage(v)+' entered development.');
}
function intensityMapFinding(fy,filter){
 const a=agg(fy),v=a.slice(8,12),den=total(v);if(a[8]===null||!den)return 'No newly developed area with an intensity classification is recorded at the '+fy+' snapshot.';
 if(filter!==null)return INT[filter]+' accounted for '+acreage(v[filter])+' ('+percent(v[filter],den)+') of classified new developed land in '+subject()+' in '+fy+'.';
 if(county==='all'){const i=order(v)[0].i;const best=IDS.map(id=>({id,v:row(id,fy)[8+i]})).sort((a,b)=>b.v-a.v)[0];return INT[i]+' was the largest developed class statewide in '+fy+', with '+byId[best.id].name+' recording the most acreage in that class ('+acreage(best.v)+').';}
 return compositionFinding(INT,v,subject(),fy,'classified new developed land');
}
function originMapFinding(k,values){
 const den=id=>k===0?row(id,1985)[13]:k===1?row(id,1985)[14]:row(id,year)[2];
 const what=k<2?'of the 1985 '+ORG[k].toLowerCase()+' area entered development':'of new developed land came from 1985 '+ORG[k].toLowerCase();
 if(county!=='all'){const i=IDS.indexOf(county);return den(county)>0?'By '+year+', '+values[i].toFixed(1)+'% '+what+' in '+subject()+'.':'No applicable '+(k<2?'1985 '+ORG[k].toLowerCase():'new development')+' area is recorded in '+subject()+'.';}
 const sorted=IDS.map((id,i)=>({id,v:values[i]})).filter(x=>den(x.id)>0).sort((a,b)=>b.v-a.v);
 if(!sorted.length||sorted[0].v<=0)return 'No positive conversion or origin share is recorded statewide through '+year+'.';
 const a=sorted[0],base=den(a.id);return byId[a.id].name+' ranked highest by '+year+': '+a.v.toFixed(1)+'% '+what+' there.'+(k<2?' Its 1985 '+ORG[k].toLowerCase()+' area was '+acreage(base)+'.':'');
}
function originSharesFinding(a){
 const v=a.slice(3,8),den=total(v);if(!den)return 'No new developed land is recorded in '+subject()+' through '+year+'.';
 const top=order(v)[0];return 'By '+year+', forest and farmland together accounted for '+percent(v[0]+v[1],den)+' of new developed land in '+subject()+'. '+ORG[top.i]+' was the largest 1985 source class ('+percent(top.v,den)+').';
}
function originTrendFinding(s){
 const visible=s.filter((_,i)=>!muted.has('origin'+i));if(!visible.length)return 'Select a source-class line to compare its trajectory.';
 if(timeMode==='annual'){const peaks=visible.map(x=>({n:x.n,...order(x.v)[0]})).sort((a,b)=>b.v-a.v),a=peaks[0];return a.v>0? 'Among the displayed source classes, '+a.n.toLowerCase()+' had the largest single-year entry into development: '+acreage(a.v)+' in '+Y[a.i]+' in '+subject()+'.':'No annual entries are recorded for the displayed classes.';}
 const rank=visible.map(x=>({n:x.n,v:x.v.at(-1)})).sort((a,b)=>b.v-a.v),a=rank[0],b=rank[1];return a.v>0?'By 2025, '+a.n.toLowerCase()+' supplied the most new developed land among the displayed source classes in '+subject()+' ('+acreage(a.v)+').'+(b&&b.v>0?' '+b.n+' supplied '+acreage(b.v)+'.':''):'No cumulative new developed land is recorded for the displayed classes.';
}
function intensityTrendFinding(){
 const records=Y.slice(1).map(y=>({y,v:agg(y).slice(8,12)})).filter(x=>x.v[0]!==null&&total(x.v)>0);if(!records.length)return 'No classified new developed land is recorded for '+subject()+' in the available snapshots.';
 const first=records[0],last=records.at(-1),lead=order(last.v)[0],a=100*first.v[0]/total(first.v),b=100*last.v[0]/total(last.v),d=b-a;
 return INT[lead.i]+' was the largest intensity class in '+subject()+' in '+last.y+' ('+percent(lead.v,total(last.v))+').'+(first.y===last.y?'':Math.abs(d)<.05?' The open-space share was unchanged at '+b.toFixed(1)+'% between '+first.y+' and '+last.y+'.':' The open-space share '+(d>0?'rose':'fell')+' from '+a.toFixed(1)+'% in '+first.y+' to '+b.toFixed(1)+'% in '+last.y+'.');
}
function countyTrendFinding(top){
 const visible=top.filter((_,i)=>!muted.has('county'+i));if(!visible.length)return 'Select a jurisdiction to compare its trajectory.';
 const rank=visible.map(x=>({n:x.n,v:x.v.at(-1)})).sort((a,b)=>b.v-a.v),a=rank[0],b=rank[1],state=agg(2025,IDS)[2],sum=total(rank.map(x=>x.v));
 return a.n+' led the displayed jurisdictions with '+acreage(a.v)+' newly developed since 1985.'+(b?' Together, the '+rank.length+' displayed jurisdictions accounted for '+percent(sum,state)+' of Virginia’s cumulative new development.':' This accounted for '+percent(a.v,state)+' of Virginia’s cumulative new development.');
}
function stat(value,label){return '<div class="stat"><div class="value">'+value+'</div><div class="label">'+label+'</div></div>'}
function card(title,sub,body,note=''){return '<section class="card"><h3>'+title+'</h3>'+(sub?'<p class="sub">'+sub+'</p>':'')+body+(note?'<p class="note"><strong>Note:</strong> '+note+'</p>':'')+'</section>'}
function legend(labels,colors,defs=[],shapes=[]){return '<div class="legend">'+labels.map((n,i)=>'<span title="'+esc(defs[i]||n)+'"><i class="swatch'+(shapes[i]==='circle'?' legend-circle':'')+'" style="background:'+colors[i]+'"></i>'+esc(n)+'</span>').join('')+'</div>'}
function opt(values,value){return values.map(([v,n])=>'<option value="'+esc(v)+'"'+(String(v)===String(value)?' selected':'')+'>'+esc(n)+'</option>').join('')}
function field(label,id,options,value){return '<div class="field"><label for="'+id+'">'+label+'</label><select id="'+id+'">'+opt(options,value)+'</select></div>'}
function title(t,p){return '<div class="heading"><div><h2>'+t+'</h2>'+(p?'<p>'+p+'</p>':'')+'</div></div>'}
function blockYearControl(key){
 const b=YEAR_BLOCKS[key],min=b.min||1985,step=b.step||1,playing=activePlayBlock===key;
 return '<div class="block-year-control"><label for="year-'+key+'">Year</label><div class="block-year-row"><small>'+min+'</small><input type="range" id="year-'+key+'" data-block-year="'+key+'" aria-label="'+esc(b.label)+' year" min="'+min+'" max="2025" step="'+step+'" value="'+blockYears[key]+'"><small>2025</small><output for="year-'+key+'" data-block-year-value="'+key+'">'+blockYears[key]+'</output><button type="button" class="small block-play" data-block-play="'+key+'" aria-label="'+(playing?'Pause':'Play')+' '+esc(b.label)+'" aria-pressed="'+playing+'">'+(playing?'❚❚ Pause':'▶ Play')+'</button></div></div>';
}
function decorateYearBlock(key,html){
 const drop=headDrop(key);
 // A block can say where its own controls belong by leaving a marker in its
 // markup -- on the map, beside a chart. Blocks that say nothing keep the
 // default: picker on the title row, year slider under the map.
 const slot=()=>YEAR_BLOCKS[key]&&!(TAB_RAIL[tab]||[]).includes('year')?'<div class="chart-year">'+blockYearControl(key)+'</div>':'';
 if(html.includes('<!--PERIOD-->')||html.includes('<!--YEAR-->')){
  // A block that places its own year but never asked for the period slot
  // would otherwise lose the picker entirely: the replace below finds no
  // marker and drops it on the floor. Put it on the title row instead.
  if(drop&&!html.includes('<!--PERIOD-->')){
   const sub=html.indexOf('<p class="sub">'),end=sub>=0?html.indexOf('</p>',sub):-1;
   html=end>=0?html.slice(0,end+4)+'<div class="chart-head-control">'+drop+'</div>'+html.slice(end+4)
              :'<div class="chart-head-control">'+drop+'</div>'+html;
  }
  return html.replace('<!--PERIOD-->',drop||'')
             .replace('<!--GEO-->','<div class="rail-field">'+geoField('county-'+key)+'</div>')
             .replace('<!--YEAR-->',slot());
 }
 const rail=RAIL_BLOCKS[key];
 if(rail){
  // Map on the left, the controls that steer it stacked down the right, so
  // one rail serves the block instead of a page-wide bar above it.
  const side=(rail.includes('geo')?'<div class="rail-field">'+geoField('county-'+key)+'</div>':'')
            +(drop?'<div class="rail-field">'+drop+'</div>':'')
            +(rail.includes('year')?slot():'');
  return '<div class="map-rail"><div class="map-rail-main">'+html+'</div>'
        +'<aside class="map-rail-side">'+side+'</aside></div>';
 }
 if(drop){
  // after the card's subtitle, so it lands on the title row
  const sub=html.indexOf('<p class="sub">');
  const end=sub>=0?html.indexOf('</p>',sub):-1;
  html=end>=0?html.slice(0,end+4)+'<div class="chart-head-control">'+drop+'</div>'+html.slice(end+4)
             :'<div class="chart-head-control">'+drop+'</div>'+html;
 }
 // the year slider goes under the map, above the explanatory note
 // When the tab's rail carries the year, a slider under each map would be a
 // second copy of the same setting.
 const slider=(TAB_RAIL[tab]||[]).includes('year')?'':slot();
 const note=html.indexOf('<p class="note">');
 return note>=0?html.slice(0,note)+slider+html.slice(note):html+slider;
}

// Tabs whose controls run down the right of the content as a single rail,
// scrolling with the page: 'geo' adds the geography picker, 'year' the year
// slider. One rail per tab -- a picker per block only gave the reader
// several copies of one setting to keep in step.
const TAB_RAIL={2:['year'],3:['geo','year'],4:['geo','period','year'],5:['geo']};
// Developed Land shows two maps of the same year, so its one slider moves
// both rather than each map owning a year the rail cannot show.
const SHARED_YEAR_TABS={2:true,3:true};
const RAIL_BLOCKS={};
function railPeriod(t){
 // One period for the tab, so both maps are read over the same window.
 if(t===4)return periodControl('origin-period',originPeriod,'Conversion period',[['annual','Converted in selected year'],['baseline','Total converted since 1985']]);
 return '';
}
function tabRail(t){
 const r=TAB_RAIL[t];if(!r)return '';
 const yearKey=(BLOCK_TABS[t]||[]).find(k=>YEAR_BLOCKS[k]);
 return '<aside class="map-rail-side">'
  +(r.includes('geo')?'<div class="rail-field">'+geoField('county-tab'+t)+'</div>':'')
  +(r.includes('period')?'<div class="rail-field">'+railPeriod(t)+'</div>':'')
  +(r.includes('year')&&yearKey?'<div class="chart-year">'+blockYearControl(yearKey)+'</div>':'')
  +'</aside>';
}
function geoField(id='county'){
 // The geography picker belongs to the map it steers, so it rides with that
 // map rather than in a page-wide control bar. A tab can show more than one,
 // so each needs its own id; they are bound and kept in step by class.
 return '<div class="geo-select">'+field('Location',id,[['all','Virginia statewide'],...C.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>[c.id,c.name])],county)+'</div>';
}
function syncGeoSelects(){document.querySelectorAll('.geo-select select').forEach(el=>{el.value=county})}
function periodControl(id,selected,label='Time period',opts=[['annual','During selected year'],['baseline','Cumulative since 1985']]){
 return field(label,id,opts,selected);
}
function headDrop(key){
 // The period picker rides on the card's title row, right aligned, the same
 // place the developed-type picker sits on the intensity card.
 if(key==='rank')return '';
 if(key==='newDev')return periodControl('development-period',developmentPeriod,'Development period',[['annual','New in selected year'],['baseline','Total since 1985']]);
 if(key==='origin')return (TAB_RAIL[4]||[]).includes('period')?'':periodControl('origin-period',originPeriod);
 return '';
}
function bars(labels,values,colors,denom=total(values),ids=null){
 let mx=Math.max(...values,1);return '<div class="bars">'+labels.map((n,i)=>'<div class="bar-row" '+(ids?'data-county="'+ids[i]+'" role="button" tabindex="0"':'')+' title="'+esc(n)+': '+fmt(values[i])+' acres"><div class="bar-label"><span><i class="swatch" style="background:'+colors[i%colors.length]+'"></i>'+esc(n)+'</span><strong>'+ (ids?fmt(values[i]):percent(values[i],denom))+'</strong></div><div class="track"><div class="fill" style="background:'+colors[i%colors.length]+';width:'+(ids?100*values[i]/mx:(denom?100*values[i]/denom:0))+'%"></div></div></div>').join('')+'</div>'
}
function diverge(labels,values,colors,scale){
 // With no scale the axis is rebuilt from the values on screen, so whichever
 // class has moved furthest always fills the bar and looks frozen while the
 // years run. Callers that step through time pass the end-year maximum so a
 // bar grows across the period instead.
 const max=Math.max(1,scale||0,...values.map(Math.abs));return '<div class="bars">'+labels.map((n,i)=>'<div class="div-row"><span><i class="swatch" style="background:'+colors[i]+'"></i>'+esc(n)+'</span><div class="divtrack"><div class="zero"></div><div class="divfill" style="left:'+(values[i]<0?50-50*Math.abs(values[i])/max:50)+'%;width:'+50*Math.abs(values[i])/max+'%;background:'+colors[i]+'"></div></div><span class="num">'+(values[i]>0?'+':'')+fmt(values[i])+'</span></div>').join('')+'</div>'
}
function polygon(c,fill,stroke='#738278',sw=.65,opacity=1,tip=c.name){return '<path data-county="'+c.id+'" d="'+c.path+'" fill="'+fill+'" fill-opacity="'+opacity+'" fill-rule="evenodd" stroke="'+stroke+'" stroke-width="'+sw+'" vector-effect="non-scaling-stroke"><title>'+esc(tip)+'</title></path>'}
function imageGold(uri,id='',opacity=1){return image(uri,id,opacity).replace('<image ','<image filter="url(#vvn-gold)" ')}
function image(uri,id='',opacity=1){return uri?'<image '+(id?'id="'+id+'"':'')+' href="'+uri+'" width="1200" height="557" preserveAspectRatio="none" opacity="'+opacity+'"/>':''}
function mapBadge(yearText,value,unit,label){
 // The same flag the Land Cover and Developed Land maps carry. The County
 // Explorer maps used a bare text flag, so three tabs labeled the same
 // thing three different ways; this is the one that already states the year,
 // the quantity and what it counts.
 return '<div class="mapflag lc-year-acreage"><strong class="lc-badge-year">'+yearText+
   '</strong><span class="lc-badge-acres">'+value+(unit?' <small>'+unit+'</small>':'')+
   '</span><span class="lc-badge-label">'+esc(label)+'</span></div>';
}
function map(contents,{selection='all',flag='',dark=false,interactive=true,layer='',filter=null,extra='',outlineColor=null,countyTip=null,ariaLabel=null,badge='',corner=''}={}){
 const uid='m'+(++mapSerial),sel=selection!=='all'&&byId[selection],clip=sel?'<clipPath id="'+uid+'clip" clipPathUnits="userSpaceOnUse"><path d="'+sel.path+'" fill-rule="evenodd" clip-rule="evenodd"/></clipPath>':'';
 const outlines=C.map(c=>polygon(c,'transparent',c.id===selection?'#E69BB5':(outlineColor||(dark?'#c6d2c9':'#607268')),c.id===selection?2:(outlineColor ? .55 : .45),0,countyTip?countyTip(c):c.name)).join('');
 const selectAttr=sel?' data-zoom-county="'+selection+'"':'';
 return '<div class="mapbox '+(dark?'dark':'')+(corner?' has-map-geo':'')+'" data-map="'+uid+'"><svg id="'+uid+'" '+selectAttr+' viewBox="0 0 1200 557" role="img" aria-label="'+esc(ariaLabel||flag||'Virginia county map')+'"><defs>'+clip+'</defs><g '+(sel?'clip-path="url(#'+uid+'clip)"':'')+'>'+contents.replaceAll('__LAYER__',uid+'layer')+'</g>'+(!sel||!interactive?'':polygon(sel,'none','#E69BB5',2,0,countyTip?countyTip(sel):sel.name))+ (interactive&&!sel?outlines:'')+extra+'</svg>'+(badge||(flag?'<span class="mapflag">'+esc(flag)+'</span>':''))+corner+'<div class="maptools"><button data-zoom="in" aria-label="Zoom in">+</button><button data-zoom="out" aria-label="Zoom out">−</button><button data-zoom="reset" aria-label="Reset zoom">⌂</button></div></div>'+ (layer&&filter!==null?'<span hidden data-filter-map="'+uid+'" data-filter-layer="'+layer+'" data-filter-index="'+filter+'"></span>':'')
}
function spatial(prefix,y){const fy=available(prefix,y);return {fy,uri:D.frames[prefix+fy]}}

// The nine Northern Virginia jurisdictions, so the headline share is computed
// rather than transcribed: the mapped-area figure had drifted to 3.3% in text
// while the data says 3.1%.
const NOVA=['51013','51059','51107','51153','51510','51600','51610','51683','51685'];
function about(){
 const a=agg(2025,IDS),b=agg(1985,IDS);
 const developmentShare=percent(a[3]+a[4],a[2]),openShare=percent(a[8],total(a.slice(8,12)));
 const startPeriod=agg(2005,IDS)[2]-agg(2000,IDS)[2],lastPeriod=a[2]-agg(2020,IDS)[2];
 const paceDecline=Math.round(100*(1-lastPeriod/startPeriod));
 const nova=NOVA.filter(i=>byId[i]),na=agg(2025,nova);
 const novaDev=percent(na[2],a[2]),novaArea=percent(na[0],a[0]);
 const USGS='https://www.usgs.gov/centers/eros/science/annual-national-land-cover-database';
 const stat2=(v,l)=>'<div class="about-stat"><strong>'+v+'</strong><span>'+l+'</span></div>';
 const finding=(v,t,d)=>'<section class="card about-finding"><strong class="about-finding-value">'+v+'</strong>'
  +'<b>'+t+'</b><p>'+d+'</p></section>';
 const row=(k,v)=>'<tr><th scope="row">'+k+'</th><td>'+v+'</td></tr>';
 return title('About the project','Four decades of satellite observations offer a new perspective on Virginia\u2019s changing landscape.')+
 '<section class="card about-block about-overview" aria-label="Project background">'+
 '<p>From the forests of the Blue Ridge Mountains and the farmland of the Shenandoah Valley '+
 'to the growing communities of Northern Virginia, Virginia’s landscape has changed considerably over the past four decades.</p>'+
 '<p>Using <a class="about-source-link" href="'+USGS+'" target="_blank" rel="noopener">Landsat-derived '+
 'land-cover observations</a> from the USGS Annual National Land Cover Database, this project examines where '+
 'developed land has expanded, what it has replaced, and how these patterns have evolved from 1985 to 2025.</p>'+
 '<div class="about-imagery" aria-label="Virginia forest and developed landscape photographs">'+D.aboutImages.map((im,i)=>'<figure class="about-photo"><div class="about-photo-crop about-photo-crop-'+i+'"><img src="'+im.uri+'" alt="'+esc(im.alt)+'" decoding="async"></div><figcaption>'+esc(im.title)+' · '+esc(im.date)+'. Source: <a href="'+esc(im.source)+'" target="_blank" rel="noopener">'+esc(im.credit)+'</a> · <a href="'+esc(im.licenseUrl)+'" target="_blank" rel="noopener" title="'+esc(im.license)+'; display framing adjusted" aria-label="Photo license and terms">License</a>.</figcaption></figure>').join('')+'</div>'+
 '<div class="about-stats">'+stat2('1985–2025','Years covered')+stat2('30 m','Original data resolution')+
 stat2(fmt(C.length),'Counties and independent cities')+stat2('Annual','Observation frequency')+'</div>'+
 '</section>'+
 '<section class="card about-block about-overview" aria-label="Why this dashboard exists">'+
 '<h3>Why this dashboard?</h3>'+
 '<p>Annual satellite observations provide frequent and geographically detailed information about changes in '+
 'Virginia’s landscape. This dashboard lets readers explore these changes over time and across communities, '+
 'supporting discussions about Virginia’s future growth and the preservation of its natural and agricultural resources.</p>'+
 '</section>'+
 '<h3 class="about-section-head">Key findings</h3>'+
 '<div class="grid equal about-findings-grid">'+
 finding(novaDev,'New development is concentrated in Northern Virginia.',
  'Nine Northern Virginia jurisdictions account for '+novaDev+' of newly developed land while covering only '+novaArea+' of the mapped area.')+
 finding(developmentShare,'Forest and farmland account for most newly developed land.',
  percent(a[4],b[14])+' of 1985 farmland entered development, against '+percent(a[3],b[13])+' of forest — nearly three times the rate.')+
 finding(openShare,'Development has slowed, with open space accounting for the largest share.',
  'Lawns, parks, verges and golf courses rather than buildings. New development in 2020–2025 ran '+paceDecline+'% below the 2000–2005 peak.')+
 '</div>'+
 '<section class="card about-block about-overview" aria-label="Policy implications">'+
 '<h3>Why these changes matter</h3><ul class="about-findings">'+
 '<li><strong>Farmland and forest preservation:</strong> identify the places facing the most development pressure.</li>'+
 '<li><strong>Housing and infrastructure:</strong> inform land-use, transportation and public-service planning.</li>'+
 '<li><strong>Regional planning:</strong> tailor growth strategies to local development patterns.</li>'+
 '</ul></section>'+
 '<h3 class="about-section-head">Data and methodology</h3>'+
 '<div class="grid equal about-resources">'+
 card('About the data','','<table class="about-table"><tbody>'+
  row('Data source','<a href="'+USGS+'" target="_blank" rel="noopener">USGS Annual NLCD</a>, Collection 1.2')+
  row('Years covered','1985–2025')+row('Observation frequency','Annual')+
  row('Original data resolution','30 meters')+
  row('Geographic coverage',fmt(C.length)+' counties and independent cities')+
  row('Geographic boundaries','2018 Census TIGER/Line')+
  '</tbody></table>')+
 card('Download data and code','','<div class="tabcopy links download-list"><div><a id="download-data" href="#" download="data.json">Download dashboard data (JSON)</a><p>County statistics, boundaries and display rasters.</p></div><div><a id="download-scripts" href="#" download="VVN_Dashboard_Scripts.zip">Download dashboard scripts (ZIP)</a><p>Python, JavaScript, CSS, HTML and README. Save the JSON beside the extracted scripts to rebuild the dashboard.</p></div></div>')+
 '</div>'+
 '<details class="card about-details"><summary>Understanding the data</summary><div class="definition">'+[
 ['Land cover','Surface type read from satellite imagery.'],
 ['Farmland','Pasture, hay and cultivated crops.'],
 ['New development','Land first developed after 1985.'],
 ['Land-cover origin','What the land was in 1985.'],
 ['Net change','Selected year minus the baseline year.'],
 ['Conversion rate','Converted area as a share of its 1985 class.'],
 ['Development composition','Most recent developed class of new development.'],
 ['Moving average','Average annual new development over five years.'],
 ['Land-cover composition','Each type’s share of total mapped area, including open water.'],
 ['Conversion rate (denominator)','Converted forest or farmland acres divided by that class’s own 1985 area.'],
 ['Development-type composition','Each type’s share of total cumulative new development.'],
 ['Newly developed vs. net developed change','Newly developed land is land first classified as developed after 1985; net change in developed land is the 2025 developed area minus the 1985 developed area, so the two differ.']
 ].map(([x,y])=>'<div><b>'+x+'</b><span>'+y+'</span></div>').join('')+'</div>'+
 '<p class="note"><strong>Development intensity</strong> is classified by impervious surface cover:</p><div class="definition">'+INT.map((n,i)=>'<div><b><i class="swatch" style="background:'+IC[i]+'"></i>'+n+'</b><span>'+IDEFS[i]+'</span></div>').join('')+'</div></details>'+
 '<details class="card about-details"><summary>A note to our readers</summary>'+
 '<p>Visualizing Virginia’s Numbers (VVN) is a data science platform at Virginia Tech that provides '+
 'descriptive data analysis and interactive visualizations of public data about the Commonwealth. We welcome '+
 'feedback, corrections and contributions from researchers, subject-matter experts and the public.</p>'+
 '<p>The <a href="#download-data">dashboard data</a> and <a href="#download-scripts">source code</a> are '+
 'published so the analysis can be checked and rebuilt. AI tools assisted the analytical workflow, the '+
 'visualization code and the writing; the authors remain responsible for the analysis and findings.</p>'+
 '<p><a id="download-insight-brief" href="#" download="VVN_Insights_Land_Cover_Brief.md">Read the original VVN Insights project brief</a></p>'+
 '</details>';
}

function lcClassPicker(){
 // The class picker shades the first map only, so it lives on that card.
 return '<div class="lc-map-classes"><label class="lc-map-classes-label">Land-cover type</label>'+
 '<div class="lc-layer-list"><button data-lc-class="all" aria-pressed="'+(cls==='all')+'"><span class="lc-all-swatch"></span>All types</button>'+COV.map((n,i)=>'<button data-lc-class="'+i+'" aria-pressed="'+(cls===String(i))+'"><i class="lc-swatch" style="background:'+LC_COLORS[i]+'"></i>'+esc(n)+'</button>').join('')+'</div></div>';
}
function lcTimeline(){
 return '<div class="lc-time"><div class="lc-time-top"><b>Explore over time</b><span id="lc-snapshot-status"></span></div>'+blockYearControl('lcMap')+'<div class="lc-ticks">'+[1985,1995,2005,2015,2025].map(y=>'<button type="button" data-lc-year="'+y+'" aria-label="Jump to year '+y+'">'+y+'</button>').join('')+'</div></div>';
}
function lcDonut(d,y,baseD){
 // In change view the ring shows where the net change went: the classes that
 // gained, sized by their gain. With every class shown the ring carries no
 // number of its own; each slice gets a leader line and a labelled box instead.
 const vals=baseD?d.values.map((v,i)=>Math.max(0,v-baseD.values[i])):d.values;
 const den=total(vals),r=39,c=2*Math.PI*r,W=110,H=110,cx=W/2,cy=H/2,all=cls==='all';
 let off=0;
 const ranked=order(vals),selected=all?2:Number(cls),p=vals[selected]||0;
 const tot=total(d.values),bTot=baseD?total(baseD.values):0;
 const pt=baseD&&tot&&bTot?100*d.values[selected]/tot-100*baseD.values[selected]/bTot:0;
 const center=baseD?(pt>0?'+':pt<0?'\u2212':'')+Math.abs(pt).toFixed(1)+' pts':percent(p,den);
 const circles=vals.map((v,i)=>{const len=den?c*v/den:0;let el='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+LC_COLORS[i]+'" stroke-width="16" stroke-dasharray="'+len+' '+(c-len)+'" stroke-dashoffset="'+(-off)+'" transform="rotate(-90 '+cx+' '+cy+')" opacity="'+(all||String(i)===cls?1:.78)+'"><title>'+esc(COV[i])+': '+percent(v,den)+'</title></circle>';off+=len;return el}).join('');
 const callouts='';
 const centerText=all?'':'<text x="'+cx+'" y="'+(cy-1)+'" text-anchor="middle" class="lc-donut-value">'+center+'</text><text x="'+cx+'" y="'+(cy+12)+'" text-anchor="middle" class="lc-donut-label">'+esc(COV[selected]||'Land cover')+'</text>';
 return '<div class="lc-donut"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+(baseD?'Where the net change went, through '+y:'Land cover composition in '+y)+'"><circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="#e5e7e1" stroke-width="16"/>'+circles+callouts+centerText+'</svg></div>';
}
function lcComposition(d,y,baseD){
 // In change view the panel answers a different question: not what the mix is,
 // but how it moved. Each row then carries the shift in that class's share,
 // in percentage points, scaled against the largest shift on screen. Losses
 // are drawn in a darkened tint of the class color so sign reads at a glance.
 const den=total(d.values), bden=baseD?total(baseD.values):0;
 const sh=(v,t)=>t?100*v/t:0;
 const dl=baseD?d.values.map((v,i)=>sh(v,den)-sh(baseD.values[i],bden)):null;
 const mx=dl?Math.max(.1,...dl.map(Math.abs)):1;
 return (baseD?'':lcDonut(d,y,baseD))+'<div class="lc-composition'+(baseD?' lc-comp-change':'')+'">'+d.labels.map((n,i)=>{
  const pct=percent(d.values[i],den), v=dl?dl[i]:0;
  const main=dl?(v>0?'+':v<0?'\u2212':'')+Math.abs(v).toFixed(1):pct;
  const w=dl?100*Math.abs(v)/mx:(den?100*d.values[i]/den:0);
  const col=dl&&v<0?shadeHex(LC_COLORS[i],.55):LC_COLORS[i];
  const tip=dl?n+': '+pct+' in '+y+', '+percent(baseD.values[i],bden)+' in 1985':n+': '+acreage(d.values[i]);
  return '<button type="button" data-lc-class="'+i+'" aria-pressed="'+(cls===String(i))+'" title="'+esc(tip)+'">'+
   '<span><i class="lc-swatch" style="background:'+LC_COLORS[i]+'"></i>'+esc(n)+'</span><strong>'+main+'</strong>'+
   (dl?'<span class="lc-meter lc-div"><span style="width:'+(w/2)+'%;left:'+(v<0?50-w/2:50)+'%;background:'+LC_COLORS[i]+'"></span></span></button>':'<span class="lc-meter"><span style="width:'+w+'%;background:'+col+'"></span></span></button>');
 }).join('')+'</div>';
}
function lcMiniTrend(fy){
 const years=D.cover.years, ids=getIds(), k=cls==='all'?0:Number(cls), vals=years.map(y=>total(ids.map(id=>exactCover(id,y)[k]))), min=0,max=Math.max(1,...vals), w=240,h=90;
 const xp=i=>8+(w-16)*i/(years.length-1),yp=v=>8+(h-26)*(1-v/max);
 const points=vals.map((v,i)=>'<circle cx="'+xp(i)+'" cy="'+yp(v)+'" r="'+(years[i]===fy?4:2.4)+'" fill="'+LC_COLORS[k]+'"><title>'+years[i]+': '+acreage(v)+'</title></circle>').join('');
 const start=vals[0],last=vals.at(-1),diff=last-start;
 return '<div class="lc-mini"><h4>'+esc(COV[k])+' over time</h4><div class="lc-mini-value">'+acreage(vals[years.indexOf(fy)])+' <span>in '+fy+'</span></div><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(COV[k])+' mapped area from 1985 to 2025"><line x1="8" y1="72" x2="232" y2="72" stroke="#e3e7e1"/><path d="'+vals.map((v,i)=>(i?'L':'M')+xp(i)+','+yp(v)).join(' ')+'" fill="none" stroke="'+LC_COLORS[k]+'" stroke-width="2.5" stroke-linejoin="round"/>'+points+'<text x="8" y="86" fill="#64716f" font-size="10">1985</text><text x="232" y="86" fill="#64716f" text-anchor="end" font-size="10">2025</text></svg>'+finding('From 1985 to 2025, '+COV[k].toLowerCase()+' area in '+subject()+(Math.abs(diff)<.5?' remained approximately unchanged.':(diff>0?' increased by ':' decreased by ')+acreage(Math.abs(diff))+'.'))+'</div>';
}
function lcYearAcreage(fy){
 const snapshot=coverData(fy),k=cls==='all'?null:Number(cls),isChange=lcMode==='change';
 const amount=k===null?total(snapshot.values):snapshot.values[k];
 const base=coverData(1985);
 const change=k===null?null:amount-base.values[k];
 // With every class shown, reporting total mapped area in the change view said
 // nothing about the change. The classes that gained sum to the acreage that
 // moved between classes, which is what the map is drawing.
 const moved=snapshot.values.reduce((t,v,i)=>t+Math.max(0,v-base.values[i]),0);
 const showNet=isChange&&k!==null;
 const label=showNet?COV[k]+' net change':isChange?'Land-cover change vs 1985':k===null?'Mapped area':COV[k];
 const formatted=showNet?(change>0?'+':change<0?'−':'')+fmt(Math.abs(change)):isChange?fmt(moved):fmt(amount);
 // With every class shown there is no honest acreage for the change view: the
 // classes' net gains do not count land that swapped class both ways.
 const noAcres=isChange&&k===null;
 return '<div class="mapflag lc-year-acreage"><strong class="lc-badge-year">'+(isChange?'1985–'+fy:fy)+'</strong>'+(noAcres?'':'<span class="lc-badge-acres">'+formatted+' <small>acres</small></span>')+'<span class="lc-badge-label">'+esc(label)+'</span></div>';
}
const placePoss=()=>county==='all'?'Virginia\u2019s':byId[county].name+'\u2019s';
function lcMapTitle(fy){
 if(lcMode==='cover')return county==='all'?'Virginia\u2019s land cover in '+fy:'Land cover in '+byId[county].name+', '+fy;
 return county==='all'?'Where land cover changed, 1985\u2013'+fy:'Land-cover change in '+byId[county].name+', 1985\u2013'+fy;
}
function lcMap(fy){
 const uid='lcmap',sel=county!=='all'&&byId[county],clip=sel?'<clipPath id="lcclip"><path d="'+sel.path+'" fill-rule="evenodd" clip-rule="evenodd"/></clipPath>':'';
 const uri=D.explorerFrames[lcMode+'_'+fy+'_'+cls];
 // Keep county paths clickable in statewide view even with boundary strokes disabled.
 const outlines=sel?polygon(sel,'none',lcBorders?'#E69BB5':'transparent',1.8,0):C.map(c=>polygon(c,'transparent',lcBorders?'#7b8b82':'transparent',.55,0)).join('');
 let legendText=lcMode==='cover'?(cls==='all'?legend(COV,LC_COLORS):legend([COV[Number(cls)],'Other land cover'],[LC_COLORS[Number(cls)],'#28343C'])):cls==='all'?legend(['Unchanged land',...COV.map(n=>'Now '+n.toLowerCase())],['#28343C',...LC_COLORS]):legend(['Gained '+COV[Number(cls)].toLowerCase(),'Lost '+COV[Number(cls)].toLowerCase(),'Other or unchanged land'],['#E588A6','#79AFD7','#28343C']);
 return '<div class="mapbox lc-mapbox" data-map="lcmap"><svg id="'+uid+'" '+(sel?'data-zoom-county="'+county+'"':'')+' viewBox="0 0 1200 557" role="img" aria-label="'+esc((lcMode==='cover'?'Land cover':'Land-cover class change since 1985')+' · '+fy)+'"><defs>'+clip+'</defs><g '+(sel?'clip-path="url(#lcclip)"':'')+'>'+image(uri,'lc-raster')+(lcRelief?image(D.frames.m7_hillshade,'lc-relief-image',.22):'')+'</g>'+outlines+'</svg>'+lcYearAcreage(fy)+'<div class="maptools"><button data-zoom="in" aria-label="Zoom in">+</button><button data-zoom="out" aria-label="Zoom out">−</button><button data-zoom="reset" aria-label="Reset zoom">⌂</button></div></div>'+legendText;
}
const changeAxisCache=new Map();
function changeAxis(full){
 const key=county+'|baseline|'+full;
 if(changeAxisCache.has(key))return changeAxisCache.get(key);
 const ids=getIds(),simple=!full;
 let mx=1;
  const b=coverData(1985,ids,simple),e=coverData(Y.at(-1),ids,simple);
  e.values.forEach((v,i)=>{const d=Math.abs(v-b.values[i]);if(d>mx)mx=d});
 changeAxisCache.set(key,mx);return mx;
}
function landCoverParts(){
 const cmpY=1985;
 const cy=coverData(year),base=coverData(cmpY,getIds(),!cy.full),dif=cy.values.map((x,i)=>x-base.values[i]),changeScale=changeAxis(cy.full),fy=available('m5_cover_',year),sc=coverData(fy),scBase=coverData(1985,getIds(),!sc.full),filter=cls==='all'?null:Number(cls);
 const annual=year!==fy?' <span class="lc-date-note">Selected '+year+'; map and composition use the '+fy+' snapshot.</span>':'';
 const mapFinding=lcMode==='cover'?landMapFinding(fy,filter):fy===1985?'1985 is the baseline; no endpoint changes are shown.':(filter===null?'Rose highlights places whose displayed class differs from 1985.':'Rose and blue highlight places that gained or lost the selected displayed class relative to 1985.');
 return {map:'<section class="lc-map-panel"><div class="lc-panel-head"><div><h3>'+lcMapTitle(fy)+'</h3><p class="sub">'+(lcMode==='cover'?'Distribution of different land-cover types in the selected year.':'Locations where land cover differs from its classification in 1985.')+'</p></div></div>'+lcClassPicker()+'<div class="lc-map-switches lc-switches"><label><input type="checkbox" id="lc-borders" '+(lcBorders?'checked':'')+'> County boundaries</label><label><input type="checkbox" id="lc-relief" '+(lcRelief?'checked':'')+'> Terrain shading</label></div>'+lcMap(fy)+finding(mapFinding)+'<p class="note"><strong>Note:</strong> Land-cover classifications are derived from 30-meter satellite observations. Maps are displayed at a reduced resolution. Changes are measured relative to 1985.</p>'+annual+'</section>',
 stats:'<aside class="lc-stat-panel"><h3>'+(lcMode==='cover'?'What makes up '+placePoss()+' landscape?':'How has '+placePoss()+' land-cover mix changed?')+'</h3><p class="sub">'+(lcMode==='cover'?'Share of total mapped area by land-cover type, '+fy+'.':'Change in each land-cover type\u2019s share of mapped area, '+cmpY+'\u2013'+fy+', in percentage points.')+'</p>'+lcComposition(sc,fy,lcMode==='cover'?null:scBase)+finding(compositionFinding(sc.labels,sc.values,subject(),fy))+'<p class="note"><strong>Note:</strong> '+(lcMode==='cover'?'Each percentage is a land-cover type\u2019s share of the total mapped area, including water.':'Changes are measured in percentage points compared with 1985. Bars to the left of the line are losses.')+'</p>'+'</aside>'
 };
}
function lcControls(){
 // Geography, time period and year live in one right-hand panel that is drawn
 // once and never re-rendered, so a dropdown stays usable while years play.
 return '<div class="lc-controls"><div class="rail-field">'+geoField('county-lc')+'</div><div class="rail-field">'+field('Map view','lc-mode',[['cover','Land cover'],['change','Change since 1985']],lcMode)+'</div><div class="chart-year">'+blockYearControl('lcMap')+'</div></div>';
}
function landCover(){const p=landCoverParts();return p.map+p.stats;}
function lcSetClass(k){
 cls=String(k);if($('land'))$('land').value=cls;
 refresh();
}
function lcUpdateControls(){
 if(tab!==1)return;
 document.querySelectorAll('[data-lc-mode]').forEach(e=>{e.setAttribute('aria-pressed',String(e.dataset.lcMode===lcMode));e.onclick=()=>{lcMode=e.dataset.lcMode;refresh()}});
 document.querySelectorAll('[data-lc-class]').forEach(e=>{e.setAttribute('aria-pressed',String(e.dataset.lcClass===cls));e.onclick=()=>lcSetClass(e.dataset.lcClass)});
 document.querySelectorAll('[data-lc-year]').forEach(e=>e.onclick=()=>{if(activePlayBlock==='lcMap')stop();setBlockYear('lcMap',+e.dataset.lcYear)});
 const status=$('lc-snapshot-status');if(status){const selected=blockYears.lcMap,fy=available('m5_cover_',selected);status.textContent=fy===selected?'Map snapshot '+fy:'Selected '+selected+' · map '+fy;}
 const borders=$('lc-borders');if(borders)borders.onchange=e=>{lcBorders=e.target.checked;refresh()};
 const relief=$('lc-relief');if(relief)relief.onchange=e=>{lcRelief=e.target.checked;refresh()};
}
function lcPan(svg){
 // The map no longer pans by dragging. A drag over a map used to move its
 // viewBox, so scrolling or swiping the page across a map moved the map
 // instead of the page. Zoom stays on the +/-/home buttons and on
 // ctrl/cmd + wheel -- deliberate gestures that cannot fire while scrolling.
 svg.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();let [x,y,w,h]=svg.getAttribute('viewBox').split(/\s+/).map(Number);let f=e.deltaY<0?.8:1.25;if(w*f<12||w*f>3000)return;svg.setAttribute('viewBox',[x+(w-w*f)/2,y+(h-h*f)/2,w*f,h*f].join(' '))},{passive:false});
}
function dominant(i,y){
 const x=exactCover(i,y);if(x)return x.indexOf(Math.max(...x));
 const a=coverData(y,[i],true).values;const z=a[0]>=a[1]?0:1;return a[z]>a[2]?z:-1;
}
const rankRamp=c=>[1.16,1,.93,.86,.79,.72,.65,.58,.51,.44].map(f=>shadeHex(c,f));
const RANK_PALETTES={dev:rankRamp(CC[2]),farm:rankRamp(CC[1]),forest:rankRamp(CC[0])};
// For a single jurisdiction the ranking question changes: not who leads, but
// how this place compares on each measure. Ranks are its position among the
// jurisdictions that recorded any increase on that measure.
function countyRow(id){
 const base=y=>row(id,rankingPeriod==='annual'?Math.max(1985,y-1):1985);
 return [['dev','New development'],['farm','Net farmland loss'],['forest','Net forest loss']].map(([k,label])=>{
  const val=i=>{const a=row(i,year),b=row(i,rankingPeriod==='annual'?Math.max(1985,year-1):1985);
   return k==='dev'?Math.max(0,a[2]-b[2]):k==='forest'?b[13]-a[13]:b[14]-a[14];};
  const all=IDS.map(i=>[i,val(i)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const pos=all.findIndex(x=>x[0]===id);
  return {k,label,v:Math.max(0,val(id)),rank:pos<0?null:pos+1,of:all.length};
 });
}
function ranking(part='all'){
 const positives=IDS.map(i=>{let a=row(i,year),base=row(i,rankingPeriod==='annual'?Math.max(1985,year-1):1985);return [i,metric==='dev'?Math.max(0,a[2]-base[2]):(metric==='forest'?base[13]-a[13]:base[14]-a[14])]}).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
 const vals=positives.slice(0,10);
 const ranked=Object.fromEntries(vals.map(([i,v],k)=>[i,{v,k}]));
 const dm=C.map(c=>{const k=dominant(c.id,year);
  return polygon(c,k<0?'#57656F':DOM_COLORS[k],'#35424C',.85,1,
   c.name+': '+(k<0?'Not resolved':COV[k]))}).join('');
 const colors=RANK_PALETTES[metric],ranks=[...new Set([0,Math.floor((vals.length-1)/2),vals.length-1])].filter(i=>i>=0&&i<vals.length);
 const rm=C.map(c=>{const r=ranked[c.id];return polygon(c,r?colors[r.k]:'#35434D','#fff',.8,1,c.name+(r?' · #'+(r.k+1)+' · '+fmt(r.v)+' acres':''))}).join('');
 const label=metric==='dev'?'New developed land':metric==='forest'?'Net forest loss':'Net farmland loss';
 const MT={dev:['Where development has expanded most','Top 10 counties and cities by new development','Acres of land first classified as developed since 1985.'],farm:['Where farmland has declined most','Top 10 counties and cities by farmland loss','The difference between farmland acreage in 1985 and the selected year.'],forest:['Where forest cover has declined most','Top 10 counties and cities by forest loss','The difference between forest acreage in 1985 and the selected year.']}[metric];
 const lossTip=metric==='dev'?'':' title="Net loss counts acreage that changed to any other land-cover category, not only development."';
 const dominantCard=card('The largest land-cover type in each county','The land-cover category occupying the most area in each county or independent city in '+year+'. Select a county or city to explore its local land cover.',map(dm,{badge:mapBadge(year,fmt(C.length),'counties and cities','Largest type'),interactive:false})+legend([...COV,'Not resolved'],[...DOM_COLORS,'#57656F'])+finding(dominanceFinding()),'Each county or independent city is colored by its largest land-cover category, including water.');
 const rankingCard='<div class="card"><div class="card-head"><div><h3>'+MT[0]+'</h3><p class="sub">Cumulative change since 1985, measured in acres.</p></div></div><div class="chips">'+[['dev','New development'],['farm','Net farmland loss'],['forest','Net forest loss']].map(([v,n])=>'<button data-metric="'+v+'" class="'+(metric===v?'active':'')+'"'+(metric===v?' style="background:'+RANK_PALETTES[v][1]+';border-color:'+RANK_PALETTES[v][1]+'"':'')+'>'+n+'</button>').join('')+'</div>'+'<div class="grid"><div>'+map(rm,{badge:mapBadge(year,fmt(vals.length?vals[0][1]:0),'acres','Top 10 \u00b7 '+label),interactive:false})+(vals.length?legend([...ranks.map(i=>'Rank '+(i+1)),'Outside the top 10'],[...ranks.map(i=>colors[i]),'#35434D']):legend(['No positive change'],['#35434D']))+finding(vals.length?'The top '+vals.length+' jurisdictions accounted for '+percent(total(vals.map(x=>x[1])),total(positives.map(x=>x[1])))+(metric==='dev'?' of Virginia’s new development':' of the total net '+(metric==='forest'?'forest':'farmland')+' loss across jurisdictions with a loss')+(rankingPeriod==='baseline'?' from 1985 through '+year:' in '+year)+'.':'No jurisdictions had positive '+label.toLowerCase()+' in the selected period.')+'<p class="note"'+lossTip+'><strong>Note:</strong> Counties and independent cities are ranked by acreage change since 1985. '+(metric==='dev'?'Only places with new development are ranked.':'Only places with a net '+(metric==='forest'?'forest':'farmland')+' loss are ranked; places with a net gain or no change are not.')+'</p></div><div><h4 class="rank-chart-title">'+MT[1]+'</h4>'+ (vals.length?bars(vals.map(([i])=>byId[i].name),vals.map(x=>x[1]),colors,0,vals.map(x=>x[0])):'<p>No positive changes for this ranking in the selected year.</p>')+finding(vals.length?byId[vals[0][0]].name+' ranked first with '+acreage(vals[0][1])+'.'+(vals.length>1?' '+byId[vals[1][0]].name+' followed with '+acreage(vals[1][1])+'.':''):'No positive change is recorded for the selected measure and period.')+'<p class="note"'+lossTip+'><strong>Note:</strong> '+MT[2]+'</p><!--YEAR--></div></div></div>';
 return part==='dominant'?dominantCard:part==='rank'?rankingCard:dominantCard+rankingCard;
}
// The same two pinks as the pace chart on Time Trends: every year reads as
// the one series, and the selected year is the lit one. These bars used to
// be gray-blue with a pale pink selection, which made the chart under the
// map look like a different measure from the chart two tabs over. The
// classes carry it so .annual-lit's glow comes along; the fill attributes
// are the fallback when the stylesheet has not applied.
function annualBars(){
 const w=840,h=157,l=51,r=13,t=14,b=28, vals=Y.map(y=>y===1985?0:agg(y)[2]-agg(y-1)[2]), mx=Math.max(1,...vals),step=(w-l-r)/41;
 let g='';
 [0,.5,1].forEach(f=>{const yy=t+(h-t-b)*(1-f);g+='<line x1="'+l+'" x2="'+(w-r)+'" y1="'+yy+'" y2="'+yy+'" stroke="#e1e6e0"/><text x="'+(l-6)+'" y="'+(yy+4)+'" text-anchor="end">'+tick(mx*f)+'</text>'});
 // Cumulative view sums every year through the selected one, so each bar it
 // is built from reads as part of the total; the annual view is one year.
 const lit=i=>developmentPeriod==='baseline'?Y[i]<=year:Y[i]===year;
 vals.forEach((v,i)=>{const hh=(h-t-b)*v/mx,xx=l+i*step;g+='<rect class="annual-sweep-bar'+(lit(i)?' annual-lit':'')+'" data-year="'+Y[i]+'" tabindex="0" role="button" aria-label="'+Y[i]+': '+fmt(v)+' acres" x="'+xx+'" y="'+(h-b-hh)+'" width="'+(step-2)+'" height="'+Math.max(1,hh)+'" fill="'+(Y[i]===year?'#F589B8':(lit(i)?'#D86FA0':'#A77C94'))+'" style="cursor:pointer"><title>'+Y[i]+': '+fmt(v)+' acres</title></rect>';if(i%5===0)g+='<text x="'+(xx+step/2)+'" y="'+(h-9)+'" text-anchor="middle">'+Y[i]+'</text>'});
 return '<svg class="chart" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Annual new-development acres">'+g+'</svg>';
}
function intensityList(a){const den=total(a.slice(8,12));return '<div class="bars">'+INT.map((n,i)=>'<div class="bar-label" title="'+esc(IDEFS[i])+'"><span><i class="swatch" style="background:'+IC[i]+'"></i>'+n+'</span><strong>'+percent(a[8+i],den)+'</strong></div>').join('')+'</div>'}

const ORIGIN3D_COLORS=[CC[0],CC[1],CC[5],CC[3],CC[6]];
function conversion(id,k,y,unit=originUnit){
 // 'Since 1985' reads cumulative converted acres; 'year over year' reads what
 // was converted during the selected year alone. Rates divide forest and
 // farmland by their 1985 class area, and other origins by the new development
 // of the same period, so the denominator always matches the numerator.
 const a=row(id,y),b=row(id,1985),p=originPeriod==='annual'?row(id,Math.max(1985,y-1)):null;
 const acres=p?Math.max(0,a[3+k]-p[3+k]):a[3+k];
 if(unit==='acres')return acres;
 const den=k===0?b[13]:k===1?b[14]:(p?Math.max(0,a[2]-p[2]):a[2]);
 return den>0?100*acres/den:null;
}
function shadeHex(hex,f){
 const c=hex.match(/[0-9a-f]{2}/gi).map(s=>parseInt(s,16));
 return '#'+c.map(n=>Math.round(Math.min(255,n*f)).toString(16).padStart(2,'0')).join('');
}
function projectOrigin(x,y){return [.79*x-.35*y+220,.18*x+.53*y+100]}
function originColumn(x,y,value,max,k,lab){
 if(value===null||value<=0)return '';
 const h=100*value/max,w=7,z=4,c=ORIGIN3D_COLORS[k],u=y-h;
 return '<g><path d="M'+(x-w)+','+y+'H'+(x+w)+'V'+u+'H'+(x-w)+'Z" fill="'+c+'" stroke="#415848" stroke-width=".35"/><path d="M'+(x+w)+','+y+'l'+z+',-3V'+(u-3)+'L'+(x+w)+','+u+'Z" fill="'+shadeHex(c,.72)+'" stroke="#415848" stroke-width=".35"/><path d="M'+(x-w)+','+u+'h'+(2*w)+'l'+z+',-3h'+(-2*w)+'Z" fill="'+shadeHex(c,1.25)+'" stroke="#415848" stroke-width=".35"/><title>'+esc(lab)+'</title></g>';
}
function originSelection(){
 const ks=origin==='compare'?[0,1]:[Number(origin)], all=IDS.map(id=>({id,values:ks.map(k=>conversion(id,k,year)),acre:total(ks.map(k=>conversion(id,k,year,'acres')||0))}));
 const active=all.filter(x=>county==='all'||x.id===county).filter(x=>x.values.some(v=>v!==null&&v>0));
 // When comparing both classes, rank by converted acres, not by the misleading tiny-area percentage extremes.
 const ordered=active.sort((a,b)=>origin==='compare'?b.acre-a.acre:(b.values[0]??0)-(a.values[0]??0));
 const shown=(county==='all'&&originScope==='top')?ordered.slice(0,10):ordered;
 const endMax=Math.max(1,...IDS.filter(id=>county==='all'||county===id).flatMap(id=>originPeriod==='annual'?Y.flatMap(yy=>ks.map(k=>conversion(id,k,yy,originUnit)||0)):ks.map(k=>conversion(id,k,2025,originUnit)||0)));return {ks,shown,ordered,max:originUnit==='rate'?Math.max(100,endMax):endMax};
}
function origin3DMap(o){
 const tf='matrix(.79 .18 -.35 .53 220 100)';
 const slab=Array.from({length:8},(_,i)=>'<g transform="translate(0 '+(i+1)*1.7+')"><g transform="'+tf+'">'+image(D.originSlab)+'</g></g>').reverse().join('');
 const selected=county!=='all'?polygon(byId[county],'transparent','#E69BB5',2,0):'';
 const outlines=C.map(c=>polygon(c,'transparent','#66776c',.5,0)).join('');
 const ground='<g transform="'+tf+'">'+image(D.originLandscape)+image(D.frames.m7_hillshade,'origin-hillshade',.25)+outlines+selected+'</g>';
 const cols=o.shown.slice().sort((a,b)=>projectOrigin(byId[a.id].x,byId[a.id].y)[1]-projectOrigin(byId[b.id].x,byId[b.id].y)[1]).map(q=>{
  const c=byId[q.id],[x,y]=projectOrigin(c.x,c.y);
  const bars=o.ks.map((k,i)=>originColumn(x+(o.ks.length===2?(i===0?-10:10):0),y+(i===0?0:3),q.values[i],o.max,k,c.name+' · '+ORG[k]+': '+(originUnit==='rate'?q.values[i]?.toFixed(1)+'%':acreage(q.values[i])))).join('');
  return '<g data-county="'+q.id+'" role="button" tabindex="0" class="origin-column" aria-label="'+esc(c.name)+'"><title>'+esc(c.name+' · '+o.ks.map((k,i)=>ORG[k]+': '+(q.values[i]===null?'not applicable':originUnit==='rate'?q.values[i].toFixed(1)+'%':acreage(q.values[i]))).join('; '))+'</title>'+bars+'</g>';
 }).join('');
 const unitLabel=originUnit==='rate'?'%':' acres';
 // 100px reference height matches the projected vertical column height.
 const scale='<g transform="translate(60 120)"><line x1="0" y1="0" x2="0" y2="100" stroke="#78877d"/><line x1="-5" y1="0" x2="5" y2="0" stroke="#78877d"/><line x1="-5" y1="100" x2="5" y2="100" stroke="#78877d"/><text x="10" y="4" fill="#56685d" font-size="16">'+(originUnit==='rate'?o.max.toFixed(1):fmt(o.max))+unitLabel+'</text><text x="10" y="104" fill="#56685d" font-size="14">0</text></g>';
 return '<div class="origin-iso"><svg viewBox="0 0 1250 650" role="img" aria-label="Isometric 1985 landscape with proportional county conversion columns through '+year+'"><defs></defs>'+slab+ground+cols+(o.shown.length?scale:'')+'</svg><span class="mapflag">1985 landscape · development through '+year+'</span><span class="origin-iso-label">Click a county to explore</span></div>';
}
function originFlatMap(o){
 if(origin==='compare'){
  const isRate=originUnit==='rate',vals=IDS.map(id=>{const f=conversion(id,0,year,originUnit),a=conversion(id,1,year,originUnit);return f===null||a===null?null:a-f}),colors=[CC[0],'#51606A',CC[1]];
  const mx=Math.max(1,...vals.filter(v=>v!==null).map(Math.abs)),threshold=isRate?.05:.5;
  const polys=C.map((c,i)=>{let v=vals[i];return polygon(c,v===null?'#57656F':Math.abs(v)<threshold?colors[1]:v<0?colors[0]:colors[2],'white',.6,v===null||Math.abs(v)<threshold?1:Math.max(.27,Math.abs(v)/mx),c.name+': '+(v===null?'not applicable':(v>0?'+':'')+(isRate?v.toFixed(1)+' percentage points':fmt(v)+' acres')))}).join('');
  return map(polys,{selection:county,interactive:false,flag:isRate?'Farmland conversion rate minus forest conversion rate':'Farmland converted acres minus forest converted acres'})+legend(isRate?['Forest rate higher','Similar rates','Farmland rate higher','Not applicable']:['More forest acres','Similar acreage','More farmland acres','Not applicable'],[...colors,'#57656F']);
 }
 const k=Number(origin),vals=IDS.map(id=>conversion(id,k,year)),max=Math.max(1,...vals.filter(v=>v!==null)),colors=[.28,.43,.57,.71,.86,1].map(f=>shadeHex(ORIGIN3D_COLORS[k],f));
 const polys=C.map((c,i)=>polygon(c,vals[i]===null?'#57656F':colors[Math.min(5,Math.floor(vals[i]/max*6))],'white',.7,1,c.name+': '+(vals[i]===null?'Not applicable':originUnit==='rate'?vals[i].toFixed(1)+'%':acreage(vals[i])))).join('');
 return map(polys,{selection:county,interactive:false,flag:ORG[k]+' · '+year})+legend(colors.map((_,i)=>(originUnit==='rate'?(max*i/6).toFixed(1)+'%':fmt(max*i/6)+' ac')),colors);
}
function originRateSummary(a){
 const b=agg(1985),ks=origin==='compare'?[0,1]:[Number(origin)],isRate=originUnit==='rate';
 const items=ks.map(k=>{const ac=a[3+k],den=k===0?b[13]:k===1?b[14]:a[2];return {k,ac,den,v:isRate?(den>0?100*ac/den:null):ac}});
 const max=Math.max(1,...items.map(v=>v.v||0));
 return '<div class="origin-rate-compare">'+items.map(({k,ac,den,v})=>'<div><div class="bar-label"><span><i class="swatch" style="background:'+ORIGIN3D_COLORS[k]+'"></i>'+ORG[k]+'</span><strong>'+(v===null?'—':isRate?v.toFixed(1)+'%':fmt(v)+' ac')+'</strong></div><div class="track"><div class="fill" style="width:'+(v===null?0:100*v/max)+'%;background:'+ORIGIN3D_COLORS[k]+'"></div></div><small>'+(isRate?(k<2?acreage(ac)+' converted of '+acreage(den)+' in 1985':acreage(ac)+' of '+acreage(den)+' newly developed'):k<2?acreage(den)+' in 1985':acreage(den)+' total newly developed')+'</small></div>').join('')+'</div>';
}
function originComposition(a){
 // Year-over-year shows what was converted during the selected year, so the
 // shares come from the increment rather than the cumulative totals.
 const prev=originPeriod==='annual'?agg(Math.max(1985,year-1)):null;
 const values=prev?a.slice(3,8).map((v,i)=>Math.max(0,v-prev[3+i])):a.slice(3,8),den=total(values);
 if(originUnit==='rate')return bars(ORG,values,OC,den);
 const max=Math.max(1,...values);
 return '<div class="bars">'+ORG.map((n,i)=>'<div class="bar-row"><div class="bar-label"><span><i class="swatch" style="background:'+OC[i]+'"></i>'+esc(n)+'</span><strong>'+fmt(values[i])+' ac</strong></div><div class="track"><div class="fill" style="background:'+OC[i]+';width:'+100*values[i]/max+'%"></div></div></div>').join('')+'</div>';
}
const segment=(label,items,key,active)=>'<div class="origin-control-group"><span class="origin-control-label">'+label+'</span><div class="origin-segments" role="group" aria-label="'+esc(label)+'">'+items.map(([v,n])=>'<button type="button" data-'+key+'="'+v+'" aria-pressed="'+(active===v)+'" class="'+(active===v?'active':'')+'">'+n+'</button>').join('')+'</div></div>';
// Lighter readings of the v1 article's two conversion ramps. v1 drove both
// ends to the same maroon, which made a heavily converted forest county and a
// heavily converted farmland county the same color; these keep the origin's
// own hue all the way up so the two series stay apart on one map.
const RAMP_FOR=['#C9D6BE','#A9BE98','#86A271','#5F8349'];
const RAMP_FARM=['#F0E2BE','#E3C98E','#D0A95F','#B4863A'];
const CONV_NONE='#2A3640';
const convMaxCache={};
function convMax(){
 // One colour scale for every year, so a place darkens as conversion accumulates.
 const key=originPeriod;if(convMaxCache[key]!==undefined)return convMaxCache[key];
 let m=.1;const yrs=originPeriod==='annual'?Y.filter(y=>y>1985):[2025];
 for(const id of IDS)for(const y of yrs)for(const k of [0,1]){const v=conversion(id,k,y,'rate');if(v&&v>m)m=v}
 return convMaxCache[key]=m;
}
function originCountyMap(){
 // Each jurisdiction takes the origin that gave up more land to development,
 // shaded by how much of that origin's 1985 area has gone.
 const rows=IDS.map(id=>{
  const f=conversion(id,0,year,'acres')||0, a=conversion(id,1,year,'acres')||0;
  const lead=a>f?1:0, acres=Math.max(f,a);
  const rate=conversion(id,lead,year,'rate');
  return {id,lead,acres,rate:rate===null?0:rate};
 });
 const mx=convMax();
 const byIdRow=Object.fromEntries(rows.map(r=>[r.id,r]));
 const shade=r=>{
  if(r.acres<100)return CONV_NONE;              // too little built on to read
  const ramp=r.lead===1?RAMP_FARM:RAMP_FOR;
  return ramp[Math.min(ramp.length-1,Math.floor(r.rate/mx*ramp.length))];
 };
 const polys=C.map(c=>{const r=byIdRow[c.id];
  return polygon(c,shade(r),'#35424C',.6,1,
   c.name+' \u00b7 '+(r.acres<100?'less than 100 acres converted from either forest or farmland':
    ORG[r.lead]+' converted to development: '+fmt(r.acres)+' acres, '+r.rate.toFixed(1)+'% of its 1985 area'));
 }).join('');
 return '<div class="origin-county-map">'+map(polys,{selection:county,interactive:false})+'</div>'
  +legend(['Forest','Farmland','Less than 100 acres converted from either forest or farmland'],[RAMP_FOR[3],RAMP_FARM[3],CONV_NONE])
  +'<div class="ramp-legend"><span>Lower conversion rate</span><i style="background:linear-gradient(90deg,'+RAMP_FOR.join(',')+')"></i><i style="background:linear-gradient(90deg,'+RAMP_FARM.join(',')+')"></i><span>Higher conversion rate</span></div>';
}
// The same stacked read the intensity card uses, for the two origins that
// make up almost all of it.
function originCountyChart(a){
 const prev=originPeriod==='annual'?agg(Math.max(1985,year-1)):null;
 const v=[0,1].map(k=>Math.max(0,a[3+k]-(prev?prev[3+k]:0)));
 const den=total(v)||1;
 return '<div class="origin-split">'+[0,1].map(k=>
  '<div class="origin-split-row"><span><i class="swatch" style="background:'+OC[k]+'"></i>'+ORG[k]+'</span>'
  +'<strong>'+percent(v[k],den)+'</strong><small>'+fmt(v[k])+' ac</small>'
  +'<span class="origin-split-bar"><span style="width:'+(100*v[k]/den)+'%;background:'+OC[k]+'"></span></span></div>').join('')
  +'</div>';
}
function originCompositionChart(){
 const ids=getIds(),isRate=originChartUnit==='share',yrs=Y.filter(y=>y>1985);
 const data=yrs.map(y=>{
  const a=agg(y,ids),p=originPeriod==='annual'?agg(Math.max(1985,y-1),ids):null;
  const v=a.slice(3,8).map((x,i)=>x===null?0:Math.max(0,x-(p?p[3+i]:0)));
  return {y,v,den:total(v)};
 });
 const max=isRate?100:trendNice(Math.max(0,...data.map(d=>d.den)));
 const ax=trendAxis({max,rate:isRate,h:300,t:20,l:68,r:20,years:yrs,band:true});
 const bw=ax.plotW/yrs.length*.78;let g='';
 data.forEach((d,i)=>{
  const x=ax.x(i);let cur=0;
  d.v.forEach((v,j)=>{
   if(v<=0||!d.den)return;
   const n=isRate?100*v/d.den:v,yy=ax.y(cur+n),hh=ax.y(cur)-yy;
   g+='<rect x="'+(x-bw/2)+'" y="'+yy+'" width="'+bw+'" height="'+Math.max(0,hh)+'" fill="'+OC[j]+'"><title>'+esc(d.y+' \u00b7 '+ORG[j]+': '+percent(v,d.den)+' \u00b7 '+fmt(v)+' acres')+'</title></rect>';
   cur+=n;
  });
  if(d.y===year)g+='<rect x="'+(x-bw/2-1)+'" y="'+ax.t+'" width="'+(bw+2)+'" height="'+ax.plotH+'" fill="none" stroke="#fff" stroke-width="1.6"/>';
 });
 const sel=data.find(d=>d.y===year),read=sel&&sel.den?year+' \u00b7 '+sel.v.map((v,j)=>ORG[j]+' '+percent(v,sel.den)).join(' \u00b7 '):year+' \u00b7 no new development recorded';
 return trendSvg(ax,g,'Origin of new development by year, stacked')+legend(ORG,OC)+'<div class="trend-readout">'+esc(read)+'</div>';
}
function originPanel(a){
 const o=originSelection(), kk=origin==='compare'?null:Number(origin);
 const mapTitle=origin==='compare'?'Forest and farmland converted to development':ORG[kk]+' converted to development';
const fv=v=>v===null||v===undefined?'\u2014':originUnit==='rate'?v.toFixed(1)+'%':fmt(v)+' ac';
 const leadList=o.shown.length?'<div class="origin-leaders"><h4>Forest and farmland conversion by county</h4><p class="chart-sub">Top 10 counties and cities ranked by combined forest and farmland acreage converted.</p>'+legend(['Forest converted','Farmland converted'],[ORIGIN3D_COLORS[0],ORIGIN3D_COLORS[1]])+o.shown.slice(0,10).map(q=>'<div class="origin-lead-row" data-county="'+q.id+'" role="button" tabindex="0"><div class="bar-label"><span>'+esc(byId[q.id].name)+'</span><strong>'+q.values.map(fv).join(' \u00b7 ')+'</strong></div>'+q.values.map((v,i)=>'<div class="track"><div class="fill" style="width:'+(v?Math.min(100,100*v/o.max):0)+'%;background:'+ORIGIN3D_COLORS[o.ks[i]]+'"></div></div>').join('')+'</div>').join('')+'<p class="note"><strong>Note:</strong> Locations are ranked by total converted acreage. Bar lengths represent the selected conversion measure.</p></div>':'';
 // The 3D landscape and the county map answer the same question two ways, so
 // they are two cards sharing one year rather than a view toggle that hides
 // whichever the reader is not looking at.
const iso='<section class="card section-gap origin-panel"><h3>Where forests and farmland gave way to development</h3>'
  +'<p class="sub">Forest and farmland converted to development across Virginia\u2019s counties and independent cities.</p>'
  +'<div class="origin-controls">'+segment('Conversion measure',[['rate','Share of 1985 area converted (%)'],['acres','Acres converted']],'origin-unit',originUnit)
  +(county==='all'?segment('Locations displayed',[['top','Top 10 by converted acreage'],['all','All locations with conversion']],'origin-scope',originScope):'')+'</div>'
  +'<div class="grid origin-layout"><div>'
  +origin3DMap(o)
  +'<p class="legend-head">1985 landscape</p>'+legend(['Forest','Farmland','Water','Other land cover'],['#285D51','#826C50','#304E7B','#29343B'])
  +'<p class="legend-head">Land converted to development</p>'+legend(o.ks.map(x=>ORG[x]),o.ks.map(x=>ORIGIN3D_COLORS[x]))
  +'<p class="note"><strong>Note:</strong> '+(originUnit==='rate'?'Conversion rates are calculated as a percentage of the corresponding forest or farmland area in 1985.':'Columns show the acreage of original forest and farmland converted to development in each county or city. The background represents the 1985 landscape.')+'</p></div>'
  +'<div class="origin-detail">'+leadList+'</div></div></section>';
 const flat='<section class="card section-gap origin-county"><h3>Which land type made way for more development?</h3>'
  +'<p class="sub">Compare whether more forest or farmland acreage was converted to development in each county or independent city.</p>'
  +'<div class="grid origin-layout origin-county-layout"><div>'+originCountyMap()
  +'<p class="note"><strong>Note:</strong> Each county or city is colored by whether more forest or farmland acreage was converted to development. Darker shades indicate a greater share of that land type\u2019s 1985 area converted.</p>'
  +'</div>'
  +'<div class="origin-detail"><h4>What new development replaced over time</h4><p class="chart-sub">'+(originPeriod==='annual'?'Original land cover of land newly developed each year.':'Original land cover of all land developed since 1985.')+'</p>'
  +'<div class="origin-controls">'+segment('Measure',[['share','Share of new development (%)'],['acres','Acres converted']],'origin-chart-unit',originChartUnit)+'</div>'
  +originCompositionChart()
  +'<p class="note"><strong>Note:</strong> '+(originChartUnit==='share'?'Each bar shows the contribution of different 1985 land-cover types to new development during the selected period.':'Each bar shows the acreage of original land-cover types converted to development.')+'</p>'+'</div></div></section>';
 return iso+flat;
}
const INT_EXAMPLES=['Parks, lawns and golf courses','Lower-density residential areas','More densely built neighborhoods','Commercial centers and heavily paved areas'];
function intensityExplorer(iy,ia,fy,uri){
 // Cumulative reads the stock of developed land by class; 'during the
 // selected year' reads what each class gained over the window, so the two
 // maps on this tab answer the same question over the same period.
 const prevIy=Y.filter(y=>y<iy&&agg(y)[8]!==null).at(-1);
 const inc=false; // annual type shares would need first-entry pixel counts; see About
 const pa=inc?agg(prevIy):null;
 const vals=inc?ia.slice(8,12).map((v,i)=>Math.max(0,v-pa[8+i])):ia.slice(8,12);
 const den=total(vals),type=/^[0-3]$/.test(intensity)?Number(intensity):0;
 const countyTip=c=>{
   const v0=row(c.id,iy).slice(8,12);
   const v=inc?v0.map((x,i)=>Math.max(0,x-row(c.id,prevIy)[8+i])):v0;
   return c.name+' · '+iy+' · '+INT[type]+': '+fmt(v[type])+' ac · '+percent(v[type],total(v))+' of local new development';
 };
 const single=map(image(D.originSlab,'',.48)+image(D.intensityFrames[fy+'_'+type]).replace('<image ','<image data-type="'+type+'" '),{selection:county,flag:'',dark:true,outlineColor:'#647581',countyTip,ariaLabel:INT[type]+' footprint · '+name()+' · '+fy});
 const stack=den?'<div class="hstack intensity-stack" aria-label="Share of cumulative newly developed area">'+vals.map((v,i)=>v>0?'<span title="'+esc(INT[i]+' · '+percent(v,den)+' · '+fmt(v)+' acres')+'" style="width:'+(100*v/den)+'%;background:'+IC[i]+';color:#142129">'+(v/den>.095?percent(v,den):'')+'</span>':'').join('')+'</div>':'<div class="hint">No new developed land in the selected snapshot.</div>';
 const keys='<div class="legend intensity-legend">'+INT.map((n,i)=>'<span title="'+esc(IDEFS[i])+'"><i class="swatch" style="background:'+IC[i]+'"></i>'+esc(n)+' <strong>'+percent(vals[i],den)+'</strong></span>').join('')+'</div>';
 return '<section class="card intensity-panel"><div class="intensity-top"><div><h3>What new development became</h3><p class="sub">Land developed since 1985, through '+iy+', grouped by development type.</p></div>'+field('Development type','intensity',INT.map((n,i)=>[i,n]),String(type))+'</div>'+
 '<div class="intensity-single"><div class="intensity-tile"><div class="intensity-tile-head"><div><h4 class="intensity-map-title"><i class="swatch" style="background:'+IC[type]+'"></i>'+INT[type]+'</h4><div class="intensity-example">'+INT_EXAMPLES[type]+'</div></div><div class="intensity-numbers"><strong style="color:'+IC[type]+'">'+percent(vals[type],den)+'</strong><small>'+fmt(vals[type])+' ac</small></div></div>'+single+'</div></div>'+
 '<p class="note"><strong>Note:</strong> Development types are based on the amount of impervious surface. Land is grouped according to its most recent developed classification through the displayed year.</p>'+
 '<div class="intensity-summary"><h4>Composition of new development</h4><p class="chart-sub">Share of cumulative new development through '+iy+' by development type.</p>'+stack+keys+'<p class="note"><strong>Note:</strong> Percentages represent each development type\u2019s share of total new development since 1985. This map and chart are always cumulative; the Development period setting applies to the first map only.</p></div></section>';
}
function developed(part='all'){
 const a=agg(year),b=agg(Math.max(1985,year-1)),newA=a[2]-b[2],iy=Y.filter(y=>y<=year&&agg(y)[8]!==null).at(-1),ia=agg(iy),{fy,uri}=spatial('m7_newdev_',year);
 const points=C.filter(c=>county==='all'||county===c.id).map(c=>{let v=row(c.id,year)[2]-row(c.id,Math.max(1985,year-1))[2];return v>0?'<circle cx="'+c.x+'" cy="'+c.y+'" r="'+Math.max(1.7,Math.sqrt(v)*.20)+'" fill="#f6d26c" stroke="#342a12" stroke-width=".65" opacity=".9"><title>'+esc(c.name)+': '+fmt(v)+' acres first classified this year</title></circle>':''}).join('');
 const base=spatial('m5_cover_',1985).uri, hill=D.frames.terrain||D.frames.m7_hillshade;
 const annualURI=D.frames['annual_new_'+year], cumulativeURI=uri;
 const cumulative=developmentPeriod==='baseline';
 const haveAnnualPixels=Boolean(annualURI)&&year!==1985;
 const footprint=cumulative?imageGold(cumulativeURI,'__LAYER__',.9)
  :haveAnnualPixels?imageGold(annualURI):'';
 const badge='<div class="mapflag lc-year-acreage"><strong class="lc-badge-year">'+year+'</strong><span class="lc-badge-acres">'+fmt(newA)+' <small>acres</small></span><span class="lc-badge-label">Newly developed in '+year+'</span></div>';
  let m1=map(image(hill)+(cumulative?footprint:(haveAnnualPixels?footprint:points)),{selection:county,dark:true,badge:(cumulative?'<div class="mapflag lc-year-acreage"><strong class="lc-badge-year">'+fy+'</strong><span class="lc-badge-acres">'+fmt(a[2])+' <small>acres</small></span><span class="lc-badge-label">Newly developed since 1985</span></div>':badge),ariaLabel:name()+' · '+(cumulative?'developed since 1985, through '+fy+' · '+fmt(a[2]):'first developed in '+year+' · '+fmt(newA))+' acres'});
 const subtitleNew=cumulative?'Land first classified as developed from 1986 through '+fy:'Land first classified as developed in '+year;
 const lg=cumulative?legend(['Land that entered development after 1985, through '+fy],['#e69f00'],['Land first classified as developed after 1985 through the indicated map year.'],['square']):(haveAnnualPixels?legend(['Land first classified as developed in '+year],['#e69f00']):legend(['New development by county (acres)'],['#f6d26c'],['Larger circles indicate more acres first classified as developed in the selected year.'],['circle']));
 const mapNote=cumulative?'Highlighted locations show all land that entered development after 1985 through the selected year, with each location counted once.':'Highlighted locations show land first classified as developed in the selected year.';
 const newCard='<div class="statgrid">'+stat(fmt(newA)+' <small>acres</small>','Newly developed in '+year)+stat(fmt(a[2])+' <small>acres</small>','Newly developed since 1985')+stat(percent(ia[8],total(ia.slice(8,12))),'Share of new development classified as open space')+'</div>'+
 card('Where development expanded',subtitleNew,m1+lg+'<p class="note"><strong>Note:</strong> '+mapNote+'</p><h4 class="sub-chart-title">New development by year</h4><p class="chart-sub">Acres first classified as developed each year, 1986\u20132025.</p>'+annualBars()+'<p class="note"><strong>Note:</strong> The vertical axis shows newly developed acres. Each bar shows the acreage that entered development in that year. Select a bar to update the map.</p>');
 if(part==='newDev')return newCard;
 if(part==='intensity')return intensityExplorer(iy,ia,fy,uri);
 if(part==='origin')return originPanel(a);
 return newCard+intensityExplorer(iy,ia,fy,uri)+originPanel(a);
}
const trendColors=['#E69BB5','#238443','#477bac','#ba8726','#875ba7','#187a78','#b35c38','#596a8b','#9d536c','#687d3e'];
function tick(v){return Math.abs(v)>=1e6?(v/1e6).toFixed(1)+'M':Math.abs(v)>=1000?(v/1000).toFixed(v%1000?1:0)+'K':fmt(v)}
function chartLines(series,{height=300,unit='Acres',key=''}={}){
 const w=840,h=height,left=65,right=20,top=25,bottom=42,max0=Math.max(1,...series.flatMap(s=>s.v)),step=Math.pow(10,Math.floor(Math.log10(max0)))/2,max=Math.ceil(max0/step)*step;
 const X=i=>left+(w-left-right)*i/40, y=v=>top+(h-top-bottom)*(1-v/max);
 let g='<text x="'+left+'" y="13">'+esc(unit)+'</text>';
 for(let t=0;t<=4;t++){let v=max*t/4,yy=y(v);g+='<line x1="'+left+'" x2="'+(w-right)+'" y1="'+yy+'" y2="'+yy+'" stroke="#e1e6e0"/><text x="'+(left-9)+'" y="'+(yy+4)+'" text-anchor="end">'+tick(v)+'</text>';}
 for(let t=0;t<=40;t+=5)g+='<text x="'+X(t)+'" y="'+(h-13)+'" text-anchor="middle">'+Y[t]+'</text>';
 series.forEach((s,j)=>{if(muted.has(key+j))return;g+='<path fill="none" stroke="'+s.c+'" stroke-width="'+(series.length>6?2:2.5)+'" stroke-linejoin="round" d="'+s.v.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+','+y(v).toFixed(1)).join(' ')+'"/>';s.v.forEach((v,i)=>g+='<circle cx="'+X(i)+'" cy="'+y(v)+'" r="3.4" fill="'+s.c+'" opacity="'+(i===40?1:.02)+'"><title>'+esc(s.n)+' · '+Y[i]+': '+fmt(v)+' '+unit.toLowerCase()+'</title></circle>')});
 return '<svg viewBox="0 0 '+w+' '+h+'" class="chart" role="img" aria-label="Time series chart">'+g+'</svg><div class="legend">'+series.map((s,i)=>'<button class="line-key small '+(muted.has(key+i)?'muted':'')+'" data-toggle-line="'+key+i+'"><i class="swatch" style="background:'+s.c+'"></i>'+esc(s.n)+'</button>').join('')+'</div>';
}
function compTime(){
 const w=840,h=290,l=48,r=15,t=28,b=42,x=i=>l+(w-l-r)*i/40,yy=v=>t+(h-t-b)*(1-v/100);let g='';
 for(let j=0;j<=4;j++){let p=j*25;g+='<line x1="'+l+'" x2="'+(w-r)+'" y1="'+yy(p)+'" y2="'+yy(p)+'" stroke="#e1e5df"/><text x="'+(l-7)+'" y="'+(yy(p)+4)+'" text-anchor="end">'+p+'%</text>'}
 Y.slice(1).forEach((y,k)=>{let a=agg(y);if(a[8]===null)return;let s=a.slice(8,12),den=total(s),cur=0;s.forEach((v,j)=>{let p=den?100*v/den:0;g+='<rect x="'+(x(k+1)-7)+'" y="'+yy(cur+p)+'" width="13.5" height="'+Math.max(0,yy(cur)-yy(cur+p))+'" fill="'+IC[j]+'"><title>'+y+' · '+INT[j]+': '+percent(v,den)+' ('+fmt(v)+' acres)</title></rect>';cur+=p})});
 for(let i=0;i<=40;i+=5)g+='<text x="'+x(i)+'" y="'+(h-13)+'" text-anchor="middle">'+Y[i]+'</text>';
 return '<svg class="chart" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="100 percent stacked annual developed class composition">'+g+'</svg>'+legend(INT,IC,IDEFS);
}
// Time Trends uses annual source totals but only observed composition snapshots.
const TREND_ORIGIN=['#88C7A0','#E0BE78','#C7BB9B','#89C9C6','#B8C2CB'];
const TREND_INTENSITY=['#E5BBCB','#C67F9B','#A34F71','#702442'];
function trendNice(max){
 if(max<=0)return 1;
 const e=Math.pow(10,Math.floor(Math.log10(max/4))),n=max/4/e;
 return [1,2,2.5,5,10].find(x=>x>=n)*e*4;
}
function trendFormat(v,rate=false){return v===null?'—':rate?(v>0&&v<.01?'<0.01%':v.toFixed(2)+'%'):fmt(v)+' ac'}
function trendAxis({w=1000,h=290,l=68,r=24,t=22,b=33,max,rate=false,years=Y,band=false,yearLabels=null}){
 const plotW=w-l-r,plotH=h-t-b,x=i=>l+(band?(i+.5)/years.length:years.length===1?.5:i/(years.length-1))*plotW,y=v=>t+(1-v/max)*plotH;
 let g='';
 for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);g+='<line x1="'+l+'" x2="'+(w-r)+'" y1="'+yy+'" y2="'+yy+'" stroke="#e0e6e1"/><text x="'+(l-9)+'" y="'+(yy+4)+'" text-anchor="end">'+(rate?Number(v.toPrecision(3))+'%':(max<8?Number(v.toPrecision(3)):tick(v)))+'</text>'}
 years.forEach((yr,i)=>{if(yearLabels||yr%5===0||yr===years[0]&&years.length<12)g+='<text x="'+x(i)+'" y="'+(h-8)+'" text-anchor="middle">'+(yearLabels?yearLabels[i]:yr)+'</text>'});
 return {w,h,l,r,t,b,x,y,g,plotW,plotH};
}
function trendHit(x,w,t,h,yr,label){
 const copy=esc(yr+' · '+label);
 return '<g class="trend-hit" data-trend-year="'+yr+'" tabindex="0" role="img" aria-label="'+copy+'" data-trend-label="'+copy+'"><title>'+copy+'</title><rect x="'+(x-w/2)+'" y="'+t+'" width="'+w+'" height="'+h+'" fill="transparent"/><line class="trend-guide" x1="'+x+'" x2="'+x+'" y1="'+t+'" y2="'+(t+h)+'" stroke="#E69BB5" stroke-width="1.3" stroke-dasharray="4 4"/></g>';
}
function trendSvg(a,g,label){return '<div class="trend-scroll"><svg class="chart trend-svg" viewBox="0 0 '+a.w+' '+a.h+'" role="img" aria-label="'+esc(label)+'">'+a.g+g+'</svg></div>'}
function trendHead(title,sub,controls='',values=''){
 return '<div class="trend-head"><div><h3>'+title+'</h3><p class="sub">'+sub+'</p></div>'+values+'</div>'+controls;
}
function trendValue(label,value,color){return '<div class="trend-value"><small><i class="swatch" style="background:'+color+'"></i>'+esc(label)+'</small><strong style="color:'+color+'">'+esc(value)+'</strong></div>'}
function trendReadout(defaultText){return '<div class="trend-readout" data-default="'+esc(defaultText)+'">'+esc(defaultText)+'</div>'}
function trendToggle(options,active,attr){return '<div class="chips trend-chips">'+options.map(([v,n])=>'<button data-'+attr+'="'+v+'" class="'+(active===v?'active':'')+'" aria-pressed="'+(active===v)+'">'+n+'</button>').join('')+'</div>'}
function developmentPace(rows){
 const vals=rows.map((a,i)=>i===0?null:a[2]-rows[i-1][2]),avg=vals.map((v,i)=>i<5?null:total(vals.slice(i-4,i+1))/5);
 const a=trendAxis({max:trendNice(Math.max(0,...vals.filter(v=>v!==null))),h:256,t:15});
 const dx=a.plotW/40,bw=dx*.73;
 let g=vals.map((v,i)=>v===null?'':'<rect class="annual-sweep-bar'+(i===40?' annual-lit':'')+'" data-annual-year="'+Y[i]+'" data-annual-value="'+esc(trendFormat(v))+'" x="'+(a.x(i)-bw/2)+'" y="'+a.y(v)+'" width="'+bw+'" height="'+Math.max(0,a.y(0)-a.y(v))+'" fill="#C790A4" rx="1"/>').join('');
 g+='<path d="'+avg.map((v,i)=>v===null?'':(i===5?'M':'L')+a.x(i)+','+a.y(v)).join(' ')+'" fill="none" stroke="#E69BB5" stroke-width="3" stroke-linejoin="round"/>';
 g+=vals.map((v,i)=>v===null?'':trendHit(a.x(i),dx,a.t,a.plotH,Y[i],trendFormat(v)+' new development'+(avg[i]===null?'':' · five-year average '+trendFormat(avg[i])))).join('');
 const selectedIndex=40,selectedYear=Y[selectedIndex],latest=vals[selectedIndex];
 return '<section class="card trend-card" data-trend-animation="annual">'+trendHead('Annual pace of development','Acres newly developed each year, with a five-year moving average.','', '<div class="trend-values">'+trendValue('New in '+selectedYear,trendFormat(latest),'#E69BB5')+'</div>')+
 '<div class="trend-meta"><div class="legend trend-legend"><span><i class="swatch" style="background:#A77C94"></i>Annual new development</span><span><i class="trend-line-key" style="background:#E69BB5"></i>Five-year moving average</span></div>'+trendReadout(selectedYear+' · '+trendFormat(latest)+' new development'+(avg[selectedIndex]===null?'':' · five-year average '+trendFormat(avg[selectedIndex])))+'</div>'+trendSvg(a,g,'Annual development and trailing five-year average')+'<p class="note"><strong>Note:</strong> Bars show newly developed acreage each year. The line shows the average for that year and the previous four years.</p></section>';
}
function fiveYearPace(rows){
 const endpoints=Y.filter(y=>y>1985&&y%5===0),labels=endpoints.map(y=>(y-4)+'–'+y);
 const vals=endpoints.map(y=>rows[y-1985][2]-rows[y-1990][2]);
 const peak=Math.max(...vals),peakIndex=vals.indexOf(peak);
 const a=trendAxis({max:trendNice(Math.max(0,...vals)),h:300,t:30,l:65,r:55,years:endpoints,yearLabels:labels});
 const path=vals.map((v,i)=>(i?'L':'M')+a.x(i)+','+a.y(v)).join(' ');
 const area='M'+a.x(0)+','+a.y(0)+' '+path.replace('M','L')+' L'+a.x(vals.length-1)+','+a.y(0)+'Z';
 let g='<path class="five-year-area" d="'+area+'" fill="#F589B8" fill-opacity=".13"/><path class="five-year-trace" pathLength="1" d="'+path+'" fill="none" stroke="#F589B8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
 const compact=v=>v>=1000?Math.round(v/1000)+'K':fmt(v);
 vals.forEach((v,i)=>{
  const x=a.x(i),y=a.y(v),hot=i===peakIndex||i===vals.length-1,tip=labels[i]+': '+fmt(v)+' acres';
  g+='<g class="five-year-point" style="--trend-delay:'+(0.8+.115*i)+'s" tabindex="0" role="img" data-trend-label="'+esc(tip)+'" aria-label="'+esc(tip)+'"><title>'+esc(tip)+'</title><circle cx="'+x+'" cy="'+y+'" r="15" fill="transparent"/><circle cx="'+x+'" cy="'+y+'" r="'+(hot?5.5:4)+'" fill="'+(hot?'#F589B8':'#C9D3DB')+'" stroke="#18232D" stroke-width="2"/><text x="'+x+'" y="'+(y-13)+'" text-anchor="middle" class="five-year-point-value" style="fill:'+(hot?'#F589B8':'#E5EDF2')+'">'+compact(v)+'</text></g>';
 });
 const last=vals.at(-1),comparison=peak>0?Math.round(100*(1-last/peak)):null;
 const summary=comparison!==null?fmt(comparison)+'% below '+labels[peakIndex]+' peak':'No new development recorded';
 return '<section class="card trend-card" data-trend-animation="five-year">'+trendHead('Development across five-year periods','Total new development in successive five-year periods, 1986–2025.','', '<div class="trend-values">'+trendValue('Latest period · '+labels.at(-1),trendFormat(last),'#F589B8')+'</div>')+
 '<div class="trend-meta">'+trendReadout(summary+' · '+labels.at(-1)+': '+fmt(last)+' acres')+'</div>'+trendSvg(a,g,'Five-year new development, animated line and area')+'<p class="note"><strong>Note:</strong> Each point represents the total acreage that first entered development during the corresponding five-year period.</p></section>';
}
function compositionTrend(rows){
 const rate=compMode==='share',observed=Y.map((yr,i)=>({yr,v:rows[i].slice(8,12)})).filter(d=>d.yr>1985&&d.v.every(v=>v!==null));
 const max=rate?100:trendNice(Math.max(0,...observed.map(d=>total(d.v))));
 const a=trendAxis({max,rate,h:308,t:30,l:68,r:35,years:observed.map(d=>d.yr),band:true});
 const bw=Math.min(94,a.plotW/Math.max(1,observed.length)*.74),compact=v=>v>=1000?Math.round(v/1000)+'K':fmt(v);
 let g='';
 observed.forEach((d,i)=>{
  const den=total(d.v),x=a.x(i),label=d.v.map((v,j)=>INT[j]+' '+(rate?(den?percent(v,den):'—'):trendFormat(v))).join(' · '),delay=i*.05;
  let cur=0,segments='',labels='';
  if(!den)labels+='<text x="'+x+'" y="'+(a.y(0)-7)+'" text-anchor="middle">—</text>';
  else d.v.forEach((v,j)=>{
   const n=rate?100*v/den:v,hh=a.y(cur)-a.y(cur+n),yy=a.y(cur+n);
   if(v>0)segments+='<rect class="composition-segment" data-trend-class="'+j+'" x="'+(x-bw/2)+'" y="'+yy+'" width="'+bw+'" height="'+Math.max(0,hh)+'" fill="'+IC[j]+'"><title>'+esc(d.yr+' · '+INT[j]+' · '+fmt(v)+' acres · '+percent(v,den))+'</title></rect>';
   cur+=n;
  });
  g+='<g class="composition-grow" style="--trend-delay:'+delay+'s">'+segments+'</g><g class="composition-appear" style="--trend-delay:'+(delay+.43)+'s">'+labels+'</g>';
  g+=trendHit(x,bw,a.t,a.plotH,d.yr,den?label:'No new developed area in this snapshot');
 });
 const last=observed.at(-1),den=last?total(last.v):0;
 const initial=last?last.yr+' · '+(den?last.v.map((v,j)=>INT[j]+' '+(rate?percent(v,den):trendFormat(v))).join(' · '):'No new developed area in this snapshot'):'No available snapshots';
 return '<section class="card trend-card" data-trend-animation="composition">'+trendHead('The changing mix of new development','Composition of cumulative new development by development type.',trendToggle([['share','Share (%)'],['acres','Cumulative acres']],compMode,'comp-mode'))+
 '<div class="trend-meta">'+legend(INT,IC,IDEFS)+trendReadout(initial)+'</div>'+trendSvg(a,g,rate?'100 percent stacked composition at observed five-year snapshots':'Stacked developed acreage at observed five-year snapshots')+'<p class="note"><strong>Note:</strong> Each bar groups land developed since 1985 by its most recent developed classification. Shares are calculated using total cumulative new development in each year.</p></section>';
}
function timeTrends(){
 const rows=Y.map(y=>agg(y));
 return developmentPace(rows)+fiveYearPace(rows)+compositionTrend(rows);
}
function dashboardBlock(key){
 if(BLOCK_TABS[5].includes(key)){const rows=Y.map(y=>agg(y));return decorateYearBlock(key,({pace:developmentPace,conversion:fiveYearPace,composition:compositionTrend})[key](rows));}
 return withBlockYear(key,()=>{
  let html;
  if(key==='dominant'||key==='rank')html=ranking(key);
  else if(['newDev','intensity','origin'].includes(key))html=developed(key);
  else throw new Error('Unknown dashboard block '+key);
  return decorateYearBlock(key,html);
 });
}
function dashboardBlocks(t){
 return BLOCK_TABS[t].map(key=>'<div class="year-block" data-year-block="'+key+'">'+dashboardBlock(key)+'</div>').join('');
}
let trendObserver=null,trendJobs=new Map();
function stopTrendAnimations(){
 if(trendObserver){trendObserver.disconnect();trendObserver=null;}
 for(const [card,job] of trendJobs){clearInterval(job);card.classList.remove('trend-animating');}
 trendJobs.clear();
}
function updateAnnualHighlight(card,index){
 const bars=Array.from(card.querySelectorAll('[data-annual-year]'));if(!bars.length)return;
 const chosen=bars[index];bars.forEach((b,i)=>b.classList.toggle('annual-lit',i===index));
 const yr=chosen.dataset.annualYear,hit=card.querySelector('[data-trend-year="'+yr+'"]'),read=card.querySelector('.trend-readout');card.querySelectorAll('[data-trend-year]').forEach(el=>el.classList.toggle('trend-selected',el===hit));
 if(read&&hit){read.dataset.default=hit.dataset.trendLabel;if(!card.dataset.trendHover)read.textContent=read.dataset.default;}
 const label=card.querySelector('.trend-value small'),value=card.querySelector('.trend-value strong');
 if(label)label.innerHTML='<i class="swatch" style="background:#F589B8"></i>New in '+yr;
 if(value)value.textContent=chosen.dataset.annualValue;
}
function setupTrendAnimations(){
 stopTrendAnimations();
 if(tab!==5)return;
 const slow=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(slow)return;
 const cards=Array.from(document.querySelectorAll('[data-trend-animation]'));
 function start(card){
  if(tab!==5||!card.isConnected||trendJobs.has(card))return;
  if(card.dataset.trendAnimation==='annual'){
   const count=card.querySelectorAll('[data-annual-year]').length;let step=0;updateAnnualHighlight(card,0);
   trendJobs.set(card,setInterval(()=>{step=(step+1)%(count+5);updateAnnualHighlight(card,Math.min(step,count-1));},220));
  }else{
   const replay=()=>{card.classList.remove('trend-animating');void card.getBoundingClientRect();card.classList.add('trend-animating');};
   replay();trendJobs.set(card,setInterval(replay,4600));
  }
 }
 function stop(card){
  if(trendJobs.has(card)){clearInterval(trendJobs.get(card));trendJobs.delete(card);}
  card.classList.remove('trend-animating');
 }
 if(typeof IntersectionObserver==='function'){
  trendObserver=new IntersectionObserver(entries=>entries.forEach(e=>e.isIntersecting?start(e.target):stop(e.target)),{threshold:.12});
  cards.forEach(c=>trendObserver.observe(c));
 }else cards.forEach(start);
}
function syncBlockControls(){
 document.querySelectorAll('[data-block-year]').forEach(el=>{el.value=blockYears[el.dataset.blockYear]});
 document.querySelectorAll('[data-block-year-value]').forEach(el=>{el.textContent=blockYears[el.dataset.blockYearValue]});
 document.querySelectorAll('[data-block-play]').forEach(el=>{const key=el.dataset.blockPlay,on=activePlayBlock===key;el.textContent=on?'❚❚ Pause':'▶ Play';el.setAttribute('aria-pressed',String(on));el.setAttribute('aria-label',(on?'Pause':'Play')+' '+YEAR_BLOCKS[key].label)});
}
function bindBlockControls(q){
 // Each chart's own controls: a change repaints that chart only.
 q('#development-period').forEach(el=>el.onchange=e=>{developmentPeriod=e.target.value;refresh('newDev')});
 q('#origin-period').forEach(el=>el.onchange=e=>{originPeriod=e.target.value;refresh('origin')});
 q('#ranking-period').forEach(el=>el.onchange=e=>{rankingPeriod=e.target.value;refresh('rank')});
 q('.geo-select select').forEach(el=>el.onchange=e=>{county=e.target.value;refresh()});
 q('[data-block-year]').forEach(el=>{
  const key=el.dataset.blockYear;
  el.oninput=()=>{if(activePlayBlock===key){stop(false);const button=document.querySelector('[data-block-play="'+key+'"]');if(button){button.textContent='▶ Play';button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Play '+YEAR_BLOCKS[key].label)}}const out=document.querySelector('[data-block-year-value="'+key+'"]');if(out)out.textContent=el.value};
  el.onchange=()=>{const v=+el.value,focused=document.activeElement===el;setBlockYear(key,v);if(focused)document.getElementById('year-'+key)?.focus({preventScroll:true})};
 });
 q('[data-block-play]').forEach(el=>{el.onclick=()=>{const key=el.dataset.blockPlay;if(activePlayBlock===key){stop();return}stop(false);activePlayBlock=key;const b=YEAR_BLOCKS[key],min=b.min||1985,step=b.step||1;const advance=()=>setBlockYear(key,blockYears[key]>=2025?min:blockYears[key]+step);syncBlockControls();if(blockYears[key]===2025)advance();timer=setInterval(advance,600)}});
}


// Provide self-contained downloads without any external file hosting.
const downloadUrls={};
function bindAboutDownloads(){
 const dataLink=$('download-data'),scriptLink=$('download-scripts');
 if(!dataLink||!scriptLink)return;
 if(!downloadUrls.data)downloadUrls.data=URL.createObjectURL(new Blob([$ ('data').textContent],{type:'application/json'}));
 if(!downloadUrls.scripts){
  const bytes=Uint8Array.from(atob($('source-bundle').textContent.trim()),c=>c.charCodeAt(0));
  downloadUrls.scripts=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));
 }
 dataLink.href=downloadUrls.data;scriptLink.href=downloadUrls.scripts;
 const briefLink=$('download-insight-brief'),brief=$('insight-brief');if(briefLink&&brief){if(!downloadUrls.brief){const bytes=Uint8Array.from(atob(brief.textContent.trim()),c=>c.charCodeAt(0));downloadUrls.brief=URL.createObjectURL(new Blob([bytes],{type:'text/markdown;charset=utf-8'}))}briefLink.href=downloadUrls.brief;}
}
function bindControls(){
 const c=$('county');if(c)c.onchange=e=>{county=e.target.value;refresh()};
 const l=$('land');if(l)l.onchange=e=>{cls=e.target.value;refresh()};


 const lm=$('lc-mode');if(lm)lm.onchange=e=>{lcMode=e.target.value;refresh()};
}
// Repaint by patching the live DOM instead of replacing it. Replacing nodes
// closes an open <select> and drops focus, which is why dropdowns could not be
// used while a year was playing. <select> elements are left untouched.
function setHTML(el,html){
 const t=document.createElement('template');t.innerHTML=html;morph(el,t.content);
}
function morph(a,b){
 const bk=b.childNodes;
 for(let i=0;i<bk.length;i++){
  const n=bk[i],o=a.childNodes[i];
  if(!o){a.appendChild(n.cloneNode(true));continue}
  if(o.nodeType!==n.nodeType||o.nodeName!==n.nodeName){a.replaceChild(n.cloneNode(true),o);continue}
  if(n.nodeType!==1){if(o.nodeValue!==n.nodeValue)o.nodeValue=n.nodeValue;continue}
  if(n.nodeName==='SELECT'){
   if(o.innerHTML!==n.innerHTML){o.innerHTML=n.innerHTML}
   else{const sel=n.querySelector('option[selected]'),v=sel?sel.value:n.value;if(o.value!==v&&document.activeElement!==o)o.value=v}
   continue}
  for(const at of Array.from(o.attributes))if(!n.hasAttribute(at.name))o.removeAttribute(at.name);
  for(const at of Array.from(n.attributes))if(o.getAttribute(at.name)!==at.value)o.setAttribute(at.name,at.value);
  if(o.nodeName==='INPUT'&&o.type==='checkbox')o.checked=n.checked;
  morph(o,n);
 }
 while(a.childNodes.length>bk.length)a.removeChild(a.lastChild);
}
function stop(sync=true){running=false;clearInterval(timer);timer=null;activePlayBlock=null;if(sync)syncBlockControls()}

function changeTab(i){stop();stopTrendAnimations();lcViewport=null;lcViewportCounty=null;tab=i;render()}
// Dark is the default; the switch lets a reader match the VVN website's light look.
let theme='dark';try{theme=localStorage.getItem('vvn-dashboard-theme')||'dark'}catch(e){}
document.documentElement.dataset.theme=theme;
const applyThemeColors=()=>{IC=theme==='light'?IC_LIGHT:IC_DARK};applyThemeColors();
function themeButton(){
 const b=document.createElement('button');b.type='button';b.id='theme-toggle';b.className='theme-toggle';
 const paint=()=>{b.textContent=theme==='dark'?'Light theme':'Dark theme';b.setAttribute('aria-label','Switch to '+(theme==='dark'?'light':'dark')+' theme')};
 b.onclick=()=>{theme=theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;try{localStorage.setItem('vvn-dashboard-theme',theme)}catch(e){}applyThemeColors();paint();if(tab)refresh()};
 paint();$('nav').appendChild(b);
}
function render(){
 $('nav').innerHTML=TABS.map((n,i)=>'<button data-tab="'+i+'" class="'+(tab===i?'active':'')+'" aria-current="'+(tab===i?'page':'false')+'">'+n+'</button>').join('');
 $('nav').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>changeTab(+b.dataset.tab));
 themeButton();
 if(!tab){$('main').innerHTML=about();bindAboutDownloads();return}
 const titles=[null,
  ['Virginia\u2019s changing landscape','Explore Virginia\u2019s land-cover composition and see how forests, farmland, developed land, and other landscapes have changed since 1985.'],
  ['Land-cover change across communities','Compare Virginia\u2019s counties and independent cities to see how local landscapes differ and where the largest changes have occurred.'],
  ['The expansion of developed land','Explore where new development has occurred, how much land has entered development, and what types of development have emerged since 1985.'],
  ['Forest and farmland conversion','Explore what newly developed land was in 1985 and where forests and farmland have given way to development.'],
  ['Four decades of development','Explore how the pace and composition of new development have changed across Virginia from 1985 to 2025.']];
 if(tab===1){$('main').innerHTML=title(...titles[tab])+'<section class="lc-explorer lc-nosidebar"><div class="lc-map-column"><div id="lc-map-content"></div></div><aside class="lc-side">'+lcControls()+'<div id="content"></div></aside></section>';bindControls();refresh();return;}
 const rail=tabRail(tab);
 if(rail){$('main').innerHTML=title(...titles[tab])+'<div class="map-rail"><div class="map-rail-main"><div id="content"></div></div>'+rail+'</div>';bindControls();refresh();return;}
 $('main').innerHTML=title(...titles[tab])+'<div id="content"></div>';bindControls();refresh();
}
function chooseCounty(id,source=null){if(!byId[id]||lcDragging)return;if(tab===2){county=id;if(source==='dominant'||source==='rank')blockYears.lcMap=blockYears[source];changeTab(1)}else{county=id;refresh();syncGeoSelects()}}
function refresh(changedKey=null){
 if(!$('content'))return;
 let roots=null;
 if(tab===1){
  if(!changedKey||changedKey==='lcMap'){
   const old=$('lcmap');if(old&&lcViewportCounty===county)lcViewport=old.getAttribute('viewBox');else lcViewport=null;lcViewportCounty=county;
   const p=withBlockYear('lcMap',landCoverParts);
   setHTML($('lc-map-content'),p.map);setHTML($('content'),p.stats);
   if(changedKey==='lcMap')roots=[$('lc-map-content'),$('content')];
  }
 }else if(changedKey){
  const target=document.querySelector('[data-year-block="'+changedKey+'"]');
  if(target){setHTML(target,dashboardBlock(changedKey));roots=[target];}
 }else setHTML($('content'),dashboardBlocks(tab));
 const q=selector=>roots?roots.filter(Boolean).flatMap(r=>Array.from(r.querySelectorAll(selector))):Array.from(document.querySelectorAll(selector));
 bindBlockControls(q);
 syncGeoSelects();

 q('[data-county]').forEach(el=>{el.onclick=e=>{e.stopPropagation();chooseCounty(el.dataset.county,el.closest('[data-year-block]')?.dataset.yearBlock)}; if(el.tagName!=='path')el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseCounty(el.dataset.county,el.closest('[data-year-block]')?.dataset.yearBlock)}}});
 q('[data-year]').forEach(el=>{el.onclick=()=>setBlockYear('newDev',+el.dataset.year);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setBlockYear('newDev',+el.dataset.year)}}});
 q('[data-metric]').forEach(el=>el.onclick=()=>{metric=el.dataset.metric;refresh('rank')});
 q('[data-basis]').forEach(el=>el.onclick=()=>{rankingPeriod=el.dataset.basis;refresh('rank')});
 const intensityChoice=$('intensity');if(intensityChoice)intensityChoice.onchange=e=>{intensity=e.target.value;refresh('intensity');const next=$('intensity');if(next)next.focus({preventScroll:true});};
 q('[data-newdev-view]').forEach(el=>el.onclick=()=>{newdevView=el.dataset.newdevView;refresh('newDev');document.querySelector('[data-newdev-view="'+newdevView+'"]')?.focus({preventScroll:true})});
 q('[data-origin-unit]').forEach(el=>el.onclick=()=>{originUnit=el.dataset.originUnit;refresh('origin');document.querySelector('[data-origin-unit="'+originUnit+'"]')?.focus({preventScroll:true})});
 q('[data-origin-chart-unit]').forEach(el=>el.onclick=()=>{originChartUnit=el.dataset.originChartUnit;refresh('origin');document.querySelector('[data-origin-chart-unit="'+originChartUnit+'"]')?.focus({preventScroll:true})});
 q('[data-origin-scope]').forEach(el=>el.onclick=()=>{originScope=el.dataset.originScope;refresh('origin')});
 q('[data-time-mode]').forEach(el=>el.onclick=()=>{timeMode=el.dataset.timeMode;refresh('conversion')});
 q('[data-comp-mode]').forEach(el=>el.onclick=()=>{compMode=el.dataset.compMode;refresh('composition')});
 q('[data-trend-label]').forEach(el=>{
  const card=el.closest('.trend-card'),out=card.querySelector('.trend-readout');
  const show=()=>{card.dataset.trendHover='true';out.textContent=el.dataset.trendLabel};
  const reset=()=>{delete card.dataset.trendHover;out.textContent=out.dataset.default};
  el.onpointerenter=show;el.onpointerleave=reset;el.onfocus=show;el.onblur=reset;
 });
 q('[data-toggle-line]').forEach(el=>el.onclick=()=>{let k=el.dataset.toggleLine;muted.has(k)?muted.delete(k):muted.add(k);refresh()});
 q('[data-map]').forEach(box=>{
   const svg=box.querySelector('svg'), sel=svg.dataset.zoomCounty;let initial=[0,0,1200,557];
   if(sel){const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',byId[sel].path);path.setAttribute('visibility','hidden');svg.append(path);const b=path.getBBox();path.remove();const scale=Math.max(b.width/1200,b.height/557)*1.28||1,w=Math.max(32,1200*scale),h=w*557/1200;initial=[b.x+b.width/2-w/2,b.y+b.height/2-h/2,w,h];svg.setAttribute('viewBox',initial.join(' '))}
   if(tab===1&&svg.id==='lcmap'){if(lcViewport)svg.setAttribute('viewBox',lcViewport);lcPan(svg);}
   const syncReset=()=>{const r=box.querySelector('[data-zoom="reset"]');if(r)r.disabled=svg.getAttribute('viewBox')===initial.join(' ')};
   box.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{let [x,y,w,h]=svg.getAttribute('viewBox').split(/\s+/).map(Number);let f=b.dataset.zoom==='in'?.75:1/.75;svg.setAttribute('viewBox',(b.dataset.zoom==='reset'?initial:[x+(w-w*f)/2,y+(h-h*f)/2,w*f,h*f]).join(' '));syncReset()});
   syncReset();
 });
 q('[data-filter-map]').forEach(el=>applyFilter(el.dataset.filterMap,el.dataset.filterLayer,+el.dataset.filterIndex));
 if(tab===1)lcUpdateControls();
 syncBlockControls();
 if(tab===5)setupTrendAnimations();
}
async function applyFilter(id,layer,k){
 if(k<0)return;let key=layer+'_'+k;
 const apply=uri=>{const e=$(id+'layer');if(e)e.setAttribute('href',uri)};
 if(maskCache.has(key)){apply(maskCache.get(key));return}
 const img=new Image();img.src=D.frames[layer];
 try{await img.decode();const cv=document.createElement('canvas');cv.width=img.naturalWidth;cv.height=img.naturalHeight;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);const pix=ctx.getImageData(0,0,cv.width,cv.height),p=pix.data,palette=(layer.startsWith('m5')?SOURCE_CC:IC).map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5),16)]);
 for(let i=0;i<p.length;i+=4){if(!p[i+3])continue;let ds=palette.map(c=>(c[0]-p[i])**2+(c[1]-p[i+1])**2+(c[2]-p[i+2])**2);if(ds.indexOf(Math.min(...ds))!==k){if(layer.startsWith('m7'))p[i+3]=0;else{p[i]=195;p[i+1]=200;p[i+2]=194;p[i+3]=Math.min(150,p[i+3])}}}
 ctx.putImageData(pix,0,0);let uri=cv.toDataURL('image/png');maskCache.set(key,uri);apply(uri);
 }catch(e){console.warn('Unable to apply raster class filter',e)}
}
document.body.insertAdjacentHTML('afterbegin','<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="vvn-base" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".33 .33 .33 0 0 .33 .33 .33 0 0 .33 .33 .33 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="2.2" intercept="-.12"/><feFuncG type="linear" slope="2.2" intercept="-.12"/><feFuncB type="linear" slope="2.2" intercept="-.12"/></feComponentTransfer><feComponentTransfer><feFuncR type="table" tableValues=".66 .94"/><feFuncG type="table" tableValues=".74 .96"/><feFuncB type="table" tableValues=".83 .98"/></feComponentTransfer></filter>'+IC_LIGHT.map((h,i)=>{const c=[1,3,5].map(k=>(parseInt(h.slice(k,k+2),16)/255).toFixed(3));return '<filter id="vvn-type-'+i+'" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 '+c[0]+' 0 0 0 0 '+c[1]+' 0 0 0 0 '+c[2]+' 0 0 0 1 0"/></filter>'}).join('')+'<filter id="vvn-gold" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .902 0 0 0 0 .624 0 0 0 0 0 0 0 0 1 0"/></filter></svg>');
render();


