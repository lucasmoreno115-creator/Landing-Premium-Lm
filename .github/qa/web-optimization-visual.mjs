import { chromium, webkit } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const dir = '/tmp/lm-visual';
await mkdir(dir,{recursive:true});
const routes=['index.html','qualificacao.html','online.html','presencial.html','recomeco.html'];
const report=[];
const rows=[];
for(const engine of [chromium,webkit]){
 const browser=await engine.launch({headless:true});
 try {
  for(const width of [390,1440]){
   for(const route of routes){
    const pair={engine:engine.name(),width,route};
    for(const [label,port] of [['original',8766],['candidate',8767]]){
     const context=await browser.newContext({viewport:{width,height:850},deviceScaleFactor:1,reducedMotion:'reduce',locale:'pt-BR'});
     const page=await context.newPage();
     try {
      await page.goto('http://127.0.0.1:'+port+'/'+route,{waitUntil:'load'});
      if(route==='qualificacao.html'){
       await page.locator('#qualification-name').waitFor({state:'visible'});
      }
      await page.evaluate(async()=>{
       await document.fonts.ready;
       await Promise.all([...document.images].map(async img=>{img.loading='eager';try{await img.decode()}catch{}}));
      });
      const metrics=await page.evaluate(()=>({
       width:innerWidth,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,mainHeight:document.querySelector('main')?.getBoundingClientRect().height,
       fontStatus:document.fonts.status,
       images:[...document.images].map(img=>({src:img.currentSrc.split('/').pop(),loaded:img.complete&&img.naturalWidth>0,width:img.getBoundingClientRect().width,height:img.getBoundingClientRect().height})),
       elements:[...document.querySelectorAll('main h1, main h2, .portrait, .hero-description, .results-grid, .end, .conversion__step:not([hidden])')].filter(e=>e.getBoundingClientRect().height>0&&!e.classList.contains('sr-only')).map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,text:e.matches('h1,h2')?e.textContent.trim():'',x:r.x,y:r.y,w:r.width,h:r.height}})
      }));
      const filename=engine.name()+'-'+width+'-'+route.replace('.html','')+'-'+label+'.png';
      await page.screenshot({path:dir+'/'+filename,fullPage:true,animations:'disabled',caret:'hide'});
      pair[label]={filename,...metrics};
     } finally {await context.close()}
    }
    pair.deltaHeight=pair.candidate.scrollHeight-pair.original.scrollHeight;
    pair.imageFailures=pair.candidate.images.filter(i=>!i.loaded).length;
    pair.horizontalOverflow=pair.candidate.scrollWidth>width+1;
    report.push(pair);
    rows.push('<h2>'+engine.name()+' · '+width+'px · '+route+'</h2><div class="pair"><figure><figcaption>Original</figcaption><img loading="lazy" src="'+pair.original.filename+'"></figure><figure><figcaption>Otimizada</figcaption><img loading="lazy" src="'+pair.candidate.filename+'"></figure></div><p>Variação de altura: '+pair.deltaHeight+'px; imagens com falha: '+pair.imageFailures+'; overflow horizontal: '+pair.horizontalOverflow+'</p>');
    console.log(JSON.stringify({engine:pair.engine,width,route,deltaHeight:pair.deltaHeight,imageFailures:pair.imageFailures,horizontalOverflow:pair.horizontalOverflow}));
   }
  }
 } finally {await browser.close()}
}
await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
await writeFile(dir+'/index.html','<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LM — Comparação visual</title><style>body{font:16px system-ui;margin:24px;color:#17324d;background:#f4f2ed} .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}figure{margin:0}img{display:block;max-width:100%;height:auto}h2{margin-top:32px}figcaption{font-weight:bold;margin-bottom:8px}</style><h1>LM — Comparação visual</h1><p>Capturas reais de navegador, lado a lado. Revisão humana de fidelidade visual ainda necessária.</p>'+rows.join('')+'</html>');
// Home main composition remains locked; intentional privacy link may wrap in footer.
const homeRegressions = report.filter(p=>p.route==='index.html' && (Math.abs(p.candidate.mainHeight-p.original.mainHeight)>2 || p.original.images.length!==p.candidate.images.length || p.candidate.images.some((img,i)=>{const orig=p.original.images[i];return !orig||Math.abs(img.height-orig.height)>2||Math.abs(img.width-orig.width)>2})));
console.log('Home geometry regressions: '+JSON.stringify(homeRegressions.map(p=>({engine:p.engine,width:p.width,deltaHeight:p.deltaHeight}))));
if(homeRegressions.length||report.some(p=>p.imageFailures||p.horizontalOverflow))process.exitCode=1;
