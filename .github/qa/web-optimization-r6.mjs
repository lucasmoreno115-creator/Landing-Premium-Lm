import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),base='http://127.0.0.1:8770/';
const reports=[];
for(const engine of [chromium,webkit]){
 const browser=await engine.launch({headless:true});
 try{
  for(const width of [390,1440]){
   const context=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
   await context.addInitScript(()=>{window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push({directive:e.violatedDirective,blocked:e.blockedURI}));});
   const page=await context.newPage();const errors=[],requests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
   try{
    for(const route of ['index.html','qualificacao.html','landing-institucional.html','online.html','presencial.html','recomeco.html','privacidade.html']){
     const response=await page.goto(base+route);
     const h=response.headers();
     assert.match(h['content-security-policy'],/script-src 'self'/);
     assert.equal(h['referrer-policy'],'no-referrer');
     assert.equal(h['x-frame-options'],'DENY');assert.equal(h['x-content-type-options'],'nosniff');
     if(route!=='privacidade.html')assert.ok(await page.locator('footer a[href="privacidade.html"]').isVisible());
     if(route==='index.html'){await page.locator('#results-next').click();await page.waitForFunction(()=>document.querySelector('#results-carousel').scrollLeft>0);}
     if(route==='qualificacao.html'||route==='landing-institucional.html'){
      if(route==='landing-institucional.html')await page.locator('[data-start-qualification]').first().click();
      const input=page.locator('#qualification-name');
      assert.equal(await input.getAttribute('name'),null);
      await input.fill('QA_PRIVACIDADE_123');
      assert.deepEqual(await page.locator('#qualification-name-form').evaluate(f=>Array.from(new FormData(f).entries())),[]);
      await page.locator('#qualification-name-form button').click();
      await page.locator('[data-answer="objective"]').first().click();
      await page.locator('[data-answer="deadline"]').first().click();
      assert.equal(await page.locator('[data-summary="name"]').textContent(),'QA_PRIVACIDADE_123');
      for(const [id,path] of [['qualification-online','online.html'],['qualification-presencial','presencial.html'],['qualification-recomeco','recomeco.html']])assert.equal(await page.locator('#'+id).getAttribute('href'),path);
      const events=await page.evaluate(()=>window.dataLayer);
      assert.ok(events.some(e=>e.event==='qualification_completed'));
      assert.ok(events.filter(e=>e.event.startsWith('qualification_q')).every(e=>!('answer' in e)));
      assert.ok(!JSON.stringify(events).includes('QA_PRIVACIDADE_123'));
     }
     if(route==='presencial.html')assert.match(await page.locator('[data-plan="2x"]').getAttribute('href'),/^https:\/\/wa\.me\/5514991174500\?text=/);
     assert.deepEqual(await page.evaluate(()=>window.__csp),[],route+' CSP violations');
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' overflow');
    }
    assert.ok(!requests.some(url=>url.includes('QA_PRIVACIDADE_123')));
    assert.deepEqual(errors,[]);
    reports.push({engine:engine.name(),width,passed:true});
   }finally{await context.close();}
   // Separate accessibility check: bypass CSP only for test harness injection, not actual functional tests.
   const axe=await browser.newContext({viewport:{width,height:850},bypassCSP:true});
   try{const p=await axe.newPage();await p.goto(base+'privacidade.html');await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});const result=await p.evaluate(()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}));assert.deepEqual(result.violations.map(v=>v.id),[]);}
   finally{await axe.close();}
  }
 }finally{await browser.close();}
}
await writeFile('/tmp/lm-r6-report/security-test.json',JSON.stringify(reports,null,2));
console.log('R6 SECURITY '+JSON.stringify(reports));
