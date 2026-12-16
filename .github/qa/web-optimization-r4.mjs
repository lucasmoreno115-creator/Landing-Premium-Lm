import lighthouse from 'lighthouse';
import { chromium, webkit } from 'playwright';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
const dir='/tmp/lm-r4';
await mkdir(dir,{recursive:true});
const routes=['index.html','qualificacao.html','online.html','presencial.html','recomeco.html'];
const variants=[['baseline',8768],['candidate',8769]];
const categories=['performance','accessibility','best-practices','seo'];
const lhResults=[],axeResults=[],keyboardResults=[],seoResults=[],errors=[];
const save=async(name,data)=>writeFile(dir+'/'+name,JSON.stringify(data,null,2));
const tags=['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
// Fixed local server; no production site or checkout requests.
const browserProcess=spawn(chromium.executablePath(),['--headless','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=9222','--user-data-dir=/tmp/lm-r4-chrome','about:blank'],{stdio:'ignore'});
try {
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:9222/json/version')).ok)break}catch{} await new Promise(r=>setTimeout(r,500));}
 for(const [variant,port] of variants){
  for(const route of routes){
   for(const device of ['mobile','desktop']){
    const label=variant+'-'+route.replace('.html','')+'-'+device;
    try{
     const config=device==='desktop'?{extends:'lighthouse:default',settings:{formFactor:'desktop',throttling:{rttMs:40,throughputKbps:10240,cpuSlowdownMultiplier:1},screenEmulation:{mobile:false,width:1350,height:940,deviceScaleFactor:1,disabled:false}}}:undefined;
     const result=await lighthouse('http://127.0.0.1:'+port+'/'+route,{port:9222,output:['json','html'],logLevel:'error',onlyCategories:categories,disableStorageReset:false},config);
     const l=result.lhr;
     const scores=Object.fromEntries(categories.map(c=>[c,l.categories[c]?.score===null?null:Math.round(l.categories[c].score*100)]));
     const metrics=Object.fromEntries(['largest-contentful-paint','cumulative-layout-shift','total-blocking-time','first-contentful-paint','speed-index'].map(k=>[k,l.audits[k]?.numericValue]));
     const issues=Object.fromEntries(categories.map(c=>[c,l.categories[c].auditRefs.map(a=>l.audits[a.id]).filter(a=>a.score!==null&&a.score<1).map(a=>({id:a.id,score:a.score,title:a.title,displayValue:a.displayValue}))]));
     const row={variant,route,device,scores,metrics,issues,runtimeError:l.runtimeError||null};
     lhResults.push(row);
     const reports=Array.isArray(result.report)?result.report:[result.report];
     await writeFile(dir+'/'+label+'.json',reports[0]);
     if(reports[1])await writeFile(dir+'/'+label+'.html',reports[1]);
     console.log('LIGHTHOUSE '+JSON.stringify({variant,route,device,scores,metrics,runtimeError:row.runtimeError}));
     if(l.runtimeError)errors.push(label+': '+l.runtimeError.message);
    }catch(e){errors.push(label+': '+e.message);console.error(errors.at(-1));}
   }
  }
 }
}finally{browserProcess.kill();}
await save('lighthouse-summary.json',lhResults);
for(const engine of [chromium,webkit]){
 const browser=await engine.launch({headless:true});
 try{
  for(const [variant,port] of variants){
   for(const width of [390,1440]){
    const context=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce',locale:'pt-BR'});
    try{
     const page=await context.newPage();
     for(const route of routes){
      await page.goto('http://127.0.0.1:'+port+'/'+route);
      if(route==='qualificacao.html')await page.locator('#qualification-name').waitFor({state:'visible'});
      await page.evaluate(()=>document.fonts.ready);
      const audit=async(state)=>{
       await page.addScriptTag({path:axePath});
       const a=await page.evaluate(async tags=>window.axe.run(document,{runOnly:{type:'tag',values:tags}}),tags);
       const row={engine:engine.name(),variant,width,route,state,violations:a.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,helpUrl:v.helpUrl,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:a.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),passes:a.passes.length};
       axeResults.push(row);
       console.log('AXE '+JSON.stringify({engine:row.engine,variant,width,route,state,violations:row.violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length})),incomplete:row.incomplete.length}));
      };
      await audit('initial');
      if(engine===chromium&&width===390){
       const meta=await page.evaluate(()=>({title:document.title,lang:document.documentElement.lang,description:document.querySelector('meta[name="description"]')?.content||null,canonical:document.querySelector('link[rel="canonical"]')?.href||null,robots:document.querySelector('meta[name="robots"]')?.content||null,ogTitle:document.querySelector('meta[property="og:title"]')?.content||null,h1:document.querySelectorAll('h1').length}));
       seoResults.push({variant,route,...meta});
      }
      if(route==='qualificacao.html'){
       await page.locator('#qualification-name').fill('QA');
       await page.locator('#qualification-name').press('Enter');
       await page.locator('[data-step="2"]').waitFor({state:'visible'});
       await audit('objective');
       if(variant==='candidate')assert.equal(await page.evaluate(()=>document.activeElement.id),'qualification-objective-title');
       await page.locator('[data-answer="objective"]').first().focus();
       await page.keyboard.press('Enter');
       await page.locator('[data-step="3"]').waitFor({state:'visible'});
       await audit('deadline');
       await page.locator('[data-answer="deadline"]').first().focus();
       await page.keyboard.press('Enter');
       await page.locator('[data-step="4"]').waitFor({state:'visible'});
       await audit('offers');
       if(variant==='candidate')assert.equal(await page.evaluate(()=>document.activeElement.id),'qualification-result-title');
       keyboardResults.push({engine:engine.name(),variant,width,flow:'name-objective-deadline-offers',passed:true});
      }
     }
    }finally{await context.close();}
   }
  }
 }catch(e){errors.push(engine.name()+': '+e.message);console.error(errors.at(-1));}
 finally{await browser.close();}
}
await save('axe-summary.json',axeResults);
await save('keyboard-summary.json',keyboardResults);
for(const [variant,port] of variants){
 for(const path of ['robots.txt','sitemap.xml']){
  const r=await fetch('http://127.0.0.1:'+port+'/'+path);
  seoResults.push({variant,path,status:r.status,content:r.ok?await r.text():null});
 }
}
await save('seo-summary.json',seoResults);
const candidate=lhResults.filter(r=>r.variant==='candidate');
const missedTargets=candidate.flatMap(r=>categories.filter(c=>!(r.route==='qualificacao.html'&&c==='seo')&&r.scores[c]<95).map(c=>({route:r.route,device:r.device,category:c,score:r.scores[c]})));
const candidateViolations=axeResults.filter(r=>r.variant==='candidate'&&r.violations.length).map(r=>({engine:r.engine,width:r.width,route:r.route,state:r.state,violations:r.violations.map(v=>v.id)}));
const summary={lighthouseRuns:lhResults.length,axeRuns:axeResults.length,keyboardRuns:keyboardResults.length,missedTargets,candidateViolations,errors,notes:['One Lighthouse lab run per page/device/variant; not field data. TBT is not INP.','Qualification noindex is intentional, SEO score excluded from 95 gate for that route.','Axe automated WCAG tags are not certification; manual checks remain.','No third-party analytics or checkout validation; no deploy.']};
await save('summary.json',summary);
console.log('R4 SUMMARY '+JSON.stringify(summary));
if(errors.length||lhResults.length!==20||axeResults.length!==64||missedTargets.length||candidateViolations.length)process.exitCode=1;
