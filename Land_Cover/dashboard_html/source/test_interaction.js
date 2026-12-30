const {chromium}=require('playwright'),assert=require('assert'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../VVN_Land_Cover_Dashboard_v2.html'))).href);
 const tab=async n=>{await page.locator('[data-tab="'+n+'"]').click();};
 const value=async k=>page.locator('#year-'+k).inputValue();
 const change=async(k,v)=>{
  const input=page.locator('#year-'+k);
  await input.evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},v);
  assert.equal(await value(k),String(v));
 };
 const contains=async(selector,text)=>assert((await page.locator(selector).innerText()).includes(text),selector+' missing '+text);
 const noGlobal=async()=>assert.equal(await page.locator('#year').count(),0);
 await tab(1);await noGlobal();
 assert.equal(await page.locator('[data-block-year]').count(),2);
 await change('lcMap',2000);await contains('.lc-map-panel','2000');await contains('.lc-stat-panel','2000');assert.equal(await value('lcChange'),'2025');
 await change('lcChange',2018);await contains('.lc-change','2018 minus 1985');await contains('.lc-map-panel','2000');
 await page.selectOption('#county','51059');assert.equal(await value('lcMap'),'2000');assert.equal(await value('lcChange'),'2018');await contains('.lc-map-panel','Fairfax');
 await tab(2);await noGlobal();assert.equal(await page.locator('[data-block-year]').count(),2);
 await change('dominant',1995);await contains('[data-year-block="dominant"]','1995');assert.equal(await value('rank'),'2025');
 await change('rank',2014);await contains('[data-year-block="rank"]','2014');await contains('[data-year-block="dominant"]','1995');
 await page.locator('[data-metric="forest"]').click();assert.equal(await value('rank'),'2014');
 await tab(3);await noGlobal();assert.equal(await page.locator('[data-block-year]').count(),3);
 await change('newDev',2002);await contains('[data-year-block="newDev"]','2002');assert.equal(await value('intensity'),'2025');
 await change('intensity',2010);await contains('[data-year-block="intensity"]','2010');assert(await page.locator('.intensity-summary').evaluate(el=>!!(el.closest('.intensity-panel').querySelector('.intensity-single').compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING)));assert.equal(await value('origin'),'2025');
 await change('origin',1998);await contains('[data-year-block="origin"]','1998');assert.equal(await value('newDev'),'2002');
 await page.selectOption('#intensity','2');assert.equal(await value('intensity'),'2010');
 await page.locator('[data-origin-style="flat"]').click();assert.equal(await value('origin'),'1998');
 await page.locator('[data-origin-unit="acres"]').click();await contains('[data-year-block="origin"]','Original land cover of new development · acres');
 await page.locator('[data-year="2007"]').first().click();assert.equal(await value('newDev'),'2007');assert.equal(await value('origin'),'1998');
 await page.locator('[data-block-play="origin"]').click();await page.waitForFunction(()=>+document.getElementById('year-origin').value>1998);await page.locator('[data-block-play="origin"]').click();assert(+await value('origin')>1998);assert.equal(await value('newDev'),'2007');
 await tab(4);await noGlobal();assert.equal(await page.locator('[data-block-year]').count(),0);
 assert.equal(await page.locator('[data-annual-year]').count(),40);
 const activeAnnual=page.locator('.annual-sweep-bar.annual-lit');
 await activeAnnual.waitFor();const initial=await activeAnnual.getAttribute('data-annual-year');
 await page.waitForFunction(y=>document.querySelector('.annual-sweep-bar.annual-lit')?.dataset.annualYear!==y,initial);
 const before=await activeAnnual.getAttribute('data-annual-year');await page.waitForTimeout(700);
 assert.notEqual(await activeAnnual.getAttribute('data-annual-year'),before);
 assert.equal(await page.locator('.five-year-point').count(),8);assert.equal(await page.locator('.composition-grow').count(),8);
 await page.locator('[data-year-block="composition"]').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('[data-trend-animation="composition"]')?.classList.contains('trend-animating'));
 await page.locator('[data-comp-mode="acres"]').click();await contains('[data-year-block="composition"] .trend-readout','2025');
 await tab(1);assert.equal(await value('lcMap'),'2000');assert.equal(await value('lcChange'),'2018');
 await page.setViewportSize({width:390,height:844});
 assert(await page.locator('#year-lcMap').isVisible());assert(await page.locator('#year-lcChange').isVisible());
 
 await page.setViewportSize({width:1440,height:900});await tab(3);
 
 assert.deepEqual(errors,[]);
 console.log('Browser interaction: seven independent sliders and three animated trends, tab persistence, filters, playback, chart readouts and narrow viewport passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
