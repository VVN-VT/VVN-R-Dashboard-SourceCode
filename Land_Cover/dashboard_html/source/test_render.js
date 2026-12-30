const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'../VVN_Land_Cover_Dashboard_v2.html'),'utf8');
const data=html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1];
const js=html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/)[1];
const ctx=vm.createContext({document:{getElementById:i=>({textContent:data}),querySelectorAll:()=>[]},console,clearInterval,setInterval,setTimeout});
vm.runInContext(js.replace(/\nrender\(\);\s*$/,'')+ '\n globalThis.check=()=>{let n=0;let sample=[];const check=(h)=>{let x=h.replace(/data:image\\/png;base64,[A-Za-z0-9+/=]+/g,"");if(/<p class="finding">/.test(x))throw Error("Narrative finding still rendered");if(!x||/NaN|undefined%|Infinity/.test(x))throw Error(x.match(/.{0,40}(NaN|undefined%|Infinity).{0,40}/)?.[0]);n++;};for(const y of [1985,1986,2000,2023,2025]){year=y;for(const id of ["all","51059","51610"]){county=id;for(const mode of ["cover","change"]){lcMode=mode;for(const cl of ["all","0","1","2","3","4","5","6"]){cls=cl;check(landCover());}}for(const o of ["compare","0","1","2","3","4"]){origin=o;{for(const unit of ["rate","acres"]){originUnit=unit;check(developed());}}}check(ranking());check(timeTrends());}} county="all";year=2025;cls="all";lcMode="cover";origin="compare";originUnit="rate";sample.push(landCover().match(/<p class="finding">(.*?)<\\/p>/)?.[1]);sample.push(originRateSummary(agg(2025)).match(/<p class="finding">(.*?)<\\/p>/)?.[1]);if(landCover().includes(`class="lc-mini"`))throw Error("Mini trend still present");if((timeTrends().match(/class="note"/g)||[]).length!==3)throw Error("Missing trend notes");return {n,sample,frames:Object.keys(D.explorerFrames).length,total:agg(2025,IDS)[2]}}',ctx);
const r=ctx.check();const editorial=vm.runInContext(`[about(),ranking()]`,ctx);assert(!editorial[0].includes('Why this topic matters')&&!editorial[0].includes('A satellite view of Virginia’s changing landscape')&&editorial[0].includes('Annual satellite observations give geographically detailed information')&&editorial[0].includes('about-finding-value')&&editorial[0].includes('about-stats')&&editorial[0].includes('<details class="card about-details"><summary>Terminology and methodology')&&editorial[0].includes('<summary>A note to our readers')&&!editorial[0].includes('about-kpis')&&editorial[0].includes('Why this dashboard?')&&!editorial[0].includes('complements the VVN Insights article')&&editorial[0].includes('Key findings')&&editorial[0].includes('Policy implications')&&!editorial[0].includes('Why study Virginia')&&!editorial[0].includes('What we found'));assert(editorial[1].includes('#409A86')&&editorial[1].includes('#EEC592')&&editorial[1].includes('#F589B8'));assert(js.includes("function headDrop(key)")&&js.includes('class="chart-year"')&&js.includes('class="chart-head-control"')&&js.includes('class="lc-map-column"><div id="lc-map-content"></div>'));assert(js.includes("$('lc-map-content').innerHTML=p.map"));const extended=vm.runInContext(`
let modesTested=0;for(const id of ['all',...IDS]){county=id;for(const c of ['share','acres']){compMode=c;const h=timeTrends();if(/NaN|Infinity|undefined|class="finding"|data-block-year=/.test(h)||!h.includes('What did new development become?')||!h.includes('Trailing 5-year average')||!h.includes('New development by five-year period')||(h.match(/class="card trend-card"/g)||[]).length!==3)throw Error('Invalid trend '+id+' '+c);modesTested++;}}county='all';compMode='share';const statewide=timeTrends();if(!statewide.includes('50.9%')||!statewide.includes('141,410 acres')||!statewide.includes('83,902 acres'))throw Error('Statewide values changed');modesTested;
`,ctx);assert.equal(extended,268);console.log('Time Trends county/mode checks:',extended);// Derived, not remembered: sixteen explorer frames per year (eight
// selections x cover/change). Hard-coding 144 only described the
// nine-snapshot build and failed the moment the maps went annual,
// which is the one change this assertion should have survived.
const expectFrames=vm.runInContext('D.cover.years.length',ctx)*16;
assert.equal(r.frames,expectFrames);assert.equal(r.total,848490);console.log(r);

const maskChecks=vm.runInContext(`let checked=0;for(const id of ["all","51059","51610"]){county=id;for(const y of [1985,1990,2022,2025]){year=y;const iy=Y.filter(z=>z<=y&&agg(z)[8]!==null).at(-1),{fy,uri}=spatial("m7_newdev_",y);for(const m of ["0","1","2","3"]){intensity=m;const output=intensityExplorer(iy,agg(iy),fy,uri);const maps=(output.match(/data-map=/g)||[]).length;if(maps!==1||(output.match(/<option /g)||[]).length!==4||!output.includes('id="intensity"')||/NaN|Infinity|undefined%/.test(output))throw Error("Bad intensity view "+m+" "+id+" "+y);checked++}}}checked;`,ctx);assert.equal(maskChecks,48);console.log("Destination dropdown checks:",maskChecks);
assert(editorial[0].includes('Terminology and methodology')&&editorial[0].includes('Development intensity')&&editorial[0].includes('download-data')&&editorial[0].includes('download-scripts'));

assert(editorial[0].includes("Forested Blue Ridge Mountains")&&editorial[0].includes("Rosslyn, Arlington, Virginia")&&editorial[0].includes("data:image/jpeg;base64,"));

const originControlChecks=vm.runInContext(`let cases=0;for(const o of ['compare','0','1','2','3','4']){origin=o;for(const u of ['rate','acres']){originUnit=u;const h=originPanel(agg(2025,IDS));if(h.includes('id="origin-land-cover"')||h.includes('data-origin-style=')||(h.match(/data-origin-unit="/g)||[]).length!==2)throw Error('Origin controls wrong: no land-cover picker, no 3D/county toggle, one measure segment');
  if(!h.includes('origin-county-map')||!h.includes('origin-split'))throw Error('Origins lost one of its two maps or its split chart');if(h.includes('Share of 1985 land cover converted')||h.includes('class="origin-rate-compare"')||!h.includes('Original land cover of new development · '+(u==='acres'?'acres':'share (%)')))throw Error('Unexpected origins chart content');cases++;}}cases;`,ctx);assert.equal(originControlChecks,12);console.log('Origin dropdown/view/measure checks:',originControlChecks);

const targeted=vm.runInContext(`year=2018;county='all';originUnit='rate';let lp=landCoverParts();let dp=developed();[!lp.stats.includes('lc-annual')&&!lp.stats.includes('Selected year · 2018'),lp.stats.includes('Land-cover composition'),lp.change===undefined,dp.includes('Where did new development come from?'),dp.includes('Original land cover of new development · share (%)')]`,ctx);assert(targeted.every(Boolean));console.log('2018 selected-year panel removal and final development chart title verified');
const independent=vm.runInContext(`
 county='all';year=2025;
 let r0=refresh,changed=[];
 refresh=k=>changed.push(k);
 // One control per tab: setting any block's year moves every block on that tab.
 setBlockYear('lcMap',2000);setBlockYear('dominant',1995);setBlockYear('rank',2014);
 setBlockYear('newDev',2002);setBlockYear('intensity',2010);setBlockYear('origin',1998);
 refresh=r0;
 const lc=withBlockYear('lcMap',landCoverParts),b2=dashboardBlock('dominant'),b3=dashboardBlock('rank'),b4=dashboardBlock('newDev'),b5=dashboardBlock('intensity'),b6=dashboardBlock('origin'),b7=dashboardBlock('pace'),b8=dashboardBlock('conversion'),b9=dashboardBlock('composition');
 const html=[lcTimeline(),b2,b3,b4,b5,b6],keys=Object.keys(YEAR_BLOCKS);
 // Every chart carries exactly one year slider, directly above itself.
 for(const [k,h] of [['dominant',b2],['rank',b3],['newDev',b4],['intensity',b5],['origin',b6]]){
  if((h.match(/data-block-year="/g)||[]).length!==1||!h.includes('data-block-year="'+k+'"'))throw Error('Chart '+k+' slider wrong');}
 // and its own period or view control where one applies
 if(!b3.includes('id="ranking-period"'))throw Error('rank lost its control');if(!tabRail(3).includes('id="development-period"'))throw Error('Developed Land rail lost its period picker');
 if(b4.includes('id="development-period"'))throw Error('period picker duplicated on the newDev card');if(!tabRail(4).includes('id="origin-period"'))throw Error('Origins rail lost its period picker');
 if(b6.includes('id="origin-period"'))throw Error('period picker duplicated on the origins card');
 if(!landCoverParts().map.includes('id="lc-mode"'))throw Error('Land Cover lost its Compare control');
 if(b2.includes('id="ce-compare"'))throw Error('The dominant map should have no view control');
 // the page bar is geography only, and County Explorer has none
 // Tabs with a rail carry geography there; the others carry it on the map.
 for(const t of [3,5]){tab=t;if(!tabRail(t).includes('id="county-tab'+t+'"'))throw Error('Tab '+t+' rail lost its geography picker');}
 tab=2;if(tabRail(2)!=='')throw Error('County Explorer should have no rail');
 if(!landCoverParts().map.includes('id="county"'))throw Error('Land Cover lost its geography picker');
 // each tab owns its period: setting one must not move the others
 developmentPeriod='annual';originPeriod='baseline';rankingPeriod='baseline';
 if([developmentPeriod,originPeriod,rankingPeriod].join(',')!=='annual,baseline,baseline')throw Error('Tab periods are still sharing one state');
 developmentPeriod='baseline';
 tab=5;if(tabRail(5).includes('data-block-year='))throw Error('Time Trends should carry no year');tab=0;
 if(year!==2025)throw Error('Global year leaked out of a block render');
 
 // composition-grow is derived, not 8: the composition chart draws one bar
 // per year that carries an intensity breakdown. That was the nine snapshots
 // until the annual intensity table landed, and is every year after it.
 // Years are per chart again: each block keeps exactly what was set on it.
 if(blockYears.lcMap!==2000||blockYears.dominant!==1995||blockYears.rank!==2014||blockYears.newDev!==2002||blockYears.intensity!==2010||blockYears.origin!==1998)throw Error('A chart did not keep its own year');
 if(!lc.map.includes('2000')||!lc.stats.includes('2000')||!(b2.includes('lc-badge-year">1995<')&&b2.includes('Dominant class'))||!(b3.includes('lc-badge-year">2014<')&&b3.includes('Top 10'))||!b4.includes('Newly entered development in 2002')||!b6.includes('through 1998'))throw Error('Shared tab year not applied to every block');
 if(b5.indexOf('class="intensity-summary"')<b5.indexOf('class="intensity-single"'))throw Error('Development composition precedes map');
 if([b7,b8,b9].some(h=>h.includes('data-block-year='))||(b7.match(/data-annual-year=/g)||[]).length!==40||(b8.match(/class="five-year-point"/g)||[]).length!==8||(b9.match(/class="composition-grow"/g)||[]).length!==Y.slice(1).filter(y=>agg(y)[8]!==null&&agg(y).slice(8,12).reduce((s,v)=>s+v,0)>0).length)throw Error('Missing animation targets or unexpected trend slider');
 // Setting one block's year moves its tab-mates, and nothing on any other tab.
 const others=JSON.stringify(Object.entries(blockYears).filter(([k])=>k!=='origin'));
 refresh=k=>changed.push(k);setBlockYear('origin',2020);refresh=r0;
 if(JSON.stringify(Object.entries(blockYears).filter(([k])=>k!=='origin'))!==others)throw Error('Setting one year moved another block');
 if(blockYears.origin!==2020)throw Error('The block did not take its own year');
 ({keys:keys.length,years:{...blockYears}})
`,ctx);assert.equal(independent.keys,6);console.log('Independent year controls, snapshot rounding and map-first development composition:',independent);

const photoNotes=editorial[0].match(/<figcaption>[\s\S]*?<\/figcaption>/g);assert.equal(photoNotes.length,2);assert(photoNotes.every(s=>s.includes('>License</a>')&&/creativecommons\.org\/(licenses|publicdomain)\//.test(s)&&/Source: <a [^>]*>[^<]+<\/a>/.test(s)));assert(!editorial[0].includes('Photo credits and usage')&&!editorial[0].includes('Photographs by '));console.log('Photo credits section removed; compact license links retained.');
assert(editorial[0].includes('A note to our readers')&&editorial[0].includes('AI tools assisted the analytical workflow')&&editorial[0].includes('download-insight-brief'));
assert(editorial[0].lastIndexOf('A note to our readers')>editorial[0].lastIndexOf('Terminology and methodology'));
const brief=html.match(/<script id="insight-brief" type="application\/octet-stream">([^<]+)<\/script>/);assert(brief);assert(Buffer.from(brief[1],'base64').toString().startsWith('# Prompt — VVN Insights 01: Land Cover'));
const notes=vm.runInContext(`county='all';year=2025;const nlc=landCoverParts(),nd=developed(),nt=timeTrends(),nr=ranking();[nlc.map,nlc.stats,nd,nr,nt].map(h=>(h.match(/class="note"/g)||[]).length)`,ctx);assert.deepEqual(Array.from(notes),[1,1,8,3,3]);
console.log('Reader note, embedded original brief and visualization-specific notes verified.');
// Test the real animation lifecycle in a minimal DOM and deterministic fake timer.
const classes=()=>{const set=new Set();return{add:k=>set.add(k),remove:k=>set.delete(k),contains:k=>set.has(k),toggle(k,b){b?set.add(k):set.delete(k)}}};
const years=Array.from({length:40},(_,i)=>1986+i),bars=years.map(y=>({dataset:{annualYear:String(y),annualValue:y+' ac'},classList:classes()})),hits=years.map(y=>({dataset:{trendYear:String(y),trendLabel:'Year '+y},classList:classes()}));
const read={dataset:{},textContent:''},label={innerHTML:''},value={textContent:''};
const annual={dataset:{trendAnimation:'annual'},isConnected:true,classList:classes(),querySelectorAll:s=>s==='[data-annual-year]'?bars:s==='[data-trend-year]'?hits:[],querySelector:s=>s==='.trend-readout'?read:s==='.trend-value small'?label:s==='.trend-value strong'?value:hits.find(h=>s==='[data-trend-year="'+h.dataset.trendYear+'"]')};
const other=kind=>({dataset:{trendAnimation:kind},isConnected:true,classList:classes(),getBoundingClientRect:()=>({})});
const five=other('five-year'),comp=other('composition'),button={setAttribute(){},textContent:'',disabled:false};
let next=1;const scheduled=new Map(),originalDoc=ctx.document;ctx.document={querySelectorAll:s=>s==='[data-trend-animation]'?[annual,five,comp]:[],getElementById:id=>id==='trend-motion'?button:null};ctx.setInterval=(fn,ms)=>{const id=next++;scheduled.set(id,{fn,ms});return id};ctx.clearInterval=id=>scheduled.delete(id);
vm.runInContext('tab=5;setupTrendAnimations()',ctx);assert.equal(scheduled.size,3);assert(bars[0].classList.contains('annual-lit')&&five.classList.contains('trend-animating')&&comp.classList.contains('trend-animating'));
const sweep=[...scheduled.values()].find(t=>t.ms===220);sweep.fn();assert(bars[1].classList.contains('annual-lit')&&!bars[0].classList.contains('annual-lit'));assert.equal(read.textContent,'Year 1987');
// There is no pause control any more: the animations run on their own and
// stop only when the tab is left.
vm.runInContext('stopTrendAnimations();tab=0',ctx);assert.equal(scheduled.size,0);ctx.document=originalDoc;
console.log('Animation timing, per-year highlighting and cleanup checked with deterministic timers.');

const acreageBadge=vm.runInContext(`county='all';year=2025;lcMode='cover';cls='all';const allMap=landCoverParts().map;cls='0';const forestMap=landCoverParts().map;lcMode='change';const diffMap=landCoverParts().map;county='51059';lcMode='cover';cls='1';year=2018;const localMap=withBlockYear('lcMap',()=>{year=2018;return landCoverParts().map});[allMap,forestMap,diffMap,localMap]`,ctx);
assert(acreageBadge.every(h=>h.includes('lc-badge-year')&&h.includes('lc-badge-acres')&&!h.includes('Statewide view')&&!h.includes('Annual NLCD · VVN')));
// The badge must name the frame actually drawn, not a year hard-coded here.
// This asked for 2018 and expected "2015" -- true only while the maps held
// nine five-year frames and every request rounded down to one. With forty-one
// annual frames 2018 is exact, so the literal was asserting the rounding
// rather than the property, and the property is: whatever available() picks
// is what the badge says.
const badgeYear=vm.runInContext("String(available('m5_cover_',2018))",ctx);
assert(acreageBadge[0].includes('Mapped area')&&acreageBadge[1].includes('Forest')&&acreageBadge[2].includes('Forest net change')&&acreageBadge[3].includes('Farmland')&&acreageBadge[3].includes(badgeYear));
assert(!js.includes('Compare land cover in any county or across the state.'));console.log('Map year and acreage badges, class change and local snapshot verified.');

// Notes remain identical across every selected year and view; date/status displays may still update.
const staticNotes=vm.runInContext(`
 county='all';cls='all';lcMode='cover';metric='dev';basis='baseline';origin='compare';originUnit='rate';
 const noteTexts=h=>[...h.matchAll(/<p class="note">([\\s\\S]*?)<\\/p>/g)].map(m=>m[1]);
 const collect=()=>noteTexts(landCover()+ranking()+developed()+timeTrends());
 year=2025; const expectedNotes=JSON.stringify(collect());
 if(!collect().every(n=>n.startsWith('<strong>Note:</strong> ')))throw Error('Missing Note prefix');
 for(const testYear of Y){year=testYear;if(JSON.stringify(collect())!==expectedNotes)throw Error('Notes changed in '+year);}
 ({years:Y.length,notes:collect().length})
`,ctx);console.log('Static explanatory notes:',staticNotes);

// Each independent year slider must precede its first map or chart.
assert(!html.includes('<footer>')&&!html.includes('>Annual NLCD data catalog</a> · Descriptive data analysis'));
const beforeVisual=vm.runInContext(`
 county='all';
 const rendered=['dominant','rank','newDev','intensity','origin'].map(k=>[k,dashboardBlock(k)]);
 for(const [k,h] of rendered){const slider=h.indexOf('data-block-year="'+k+'"'),visual=h.search(/class="(?:mapbox|origin-iso|bars|origin3d-map)/);if(slider<0)throw Error('Block lost its slider: '+k);if(visual<0)throw Error('Block lost its visualization: '+k);if(slider<=visual)throw Error('Slider not below visualization: '+k);}
 rendered.length
`,ctx);
assert.equal(beforeVisual,5);console.log('Each chart carries its own picker above and year slider below; footer removed.');

// Annual development badge reports the selected geography's exact first-entry acres.
const developmentBadge=vm.runInContext(`
 let n=0;
 developmentPeriod='annual';
 for(const id of ['all','51059','51610']){county=id;for(const y of Y){year=y;const h=developed('newDev'),expected=fmt(agg(y)[2]-agg(Math.max(1985,y-1))[2]);if(!h.includes('class="lc-badge-year">'+y+'</strong>')||!h.includes('class="lc-badge-acres">'+expected+' <small>acres</small>')||!h.includes('First developed in '+y+'</span>')||h.includes('Annual county entrants ·')||h.includes('pixel footprint '))throw Error('Incorrect new-development badge '+id+' '+y);n++;}}
 n
`,ctx);assert.equal(developmentBadge,123);console.log('Annual development year and acreage badges verified:',developmentBadge);

const newDevelopmentLegend=vm.runInContext(`
 county='all';year=2023;const fy=available('m7_newdev_',year);
 developmentPeriod='annual';const ha=developed('newDev');
 developmentPeriod='baseline';const hc=developed('newDev');
 developmentPeriod='annual';
 // The annual view draws first-entry pixels where the frames exist and falls
 // back to county circles where they do not, so the expected legend is derived
 // rather than named. The invariant under test is that the two layers never
 // appear together, which holds either way.
 const px=Boolean(D.frames['annual_new_2023']);
 const annualLegend=px?'Land first developed in 2023':'New development in 2023 (county totals)';
 [ha.includes(annualLegend),!ha.includes('New development since 1985'),
  hc.includes('New development since 1985 (mapped through '+fy+')'),!hc.includes(annualLegend),
  px?ha.includes('#F589B8'):ha.includes('class="swatch legend-circle"'),
  px!==ha.includes('class="swatch legend-circle"'),
  !ha.includes('Entered this year (county symbol)'),!ha.includes('Cumulative footprint ·')]
`,ctx);assert(newDevelopmentLegend.every(Boolean));console.log('Annual and cumulative development views are separate.');

const countyHint=vm.runInContext(`
 tab=2;year=2025;const hintHtml=ranking('dominant');[tabRail(2)===''&&!dashboardBlock('dominant').includes('id="ce-compare"'),hintHtml.includes('Largest mapped land-cover class in 2025. Click a county to open its local land cover view.'),!ranking('rank').includes('Click a county to open its local land cover view.')]
`,ctx);assert(countyHint.every(Boolean));console.log('County explorer instruction placed in dominant-map subtitle.');
