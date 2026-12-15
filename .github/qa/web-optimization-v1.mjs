import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
const base = 'http://127.0.0.1:8765/';
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({headless:true});
  try {
    for (const width of [320,390,768,1440]) {
      const context = await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
      const page = await context.newPage(), errors=[];
      page.on('pageerror', e=>errors.push(e.message));
      await page.goto(base+'?utm_source=qa');
      await page.locator('.portrait img').evaluate(img=>img.decode());
      assert.ok(await page.locator('.portrait img').evaluate(img=>img.currentSrc.includes('.webp')));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.locator('#results-next').click();
      await page.waitForFunction(()=>document.querySelector('#results-carousel').scrollLeft>0);
      await page.locator('[data-track="qualification_cta_click"]').click();
      await page.locator('#qualification-flow').waitFor();
      assert.equal(await page.locator('#qualification-fallback').isVisible(),false);
      await page.locator('#qualification-name').fill('QA Lucas');
      await page.locator('#qualification-name-form button').click();
      assert.equal(await page.evaluate(()=>document.activeElement.id),'qualification-objective-title');
      await page.locator('[data-answer="objective"]').first().click();
      assert.match(await page.evaluate(()=>document.activeElement.textContent),/Quando/);
      await page.locator('[data-step="3"] [data-back]').click();
      assert.equal(await page.evaluate(()=>document.activeElement.id),'qualification-objective-title');
      await page.locator('[data-answer="objective"]').first().click();
      await page.locator('[data-answer="deadline"]').first().click();
      assert.equal(await page.evaluate(()=>document.activeElement.id),'qualification-result-title');
      assert.equal(await page.locator('[data-summary="name"]').textContent(),'QA Lucas');
      const events=await page.evaluate(()=>window.dataLayer);
      assert.ok(events.some(e=>e.event==='qualification_completed'));
      assert.ok(events.some(e=>e.utm_source==='qa'));
      assert.ok(!JSON.stringify(events).includes('QA Lucas')&&!JSON.stringify(events).includes('Emagrecer'));
      for (const [id,path] of [['qualification-online','online.html'],['qualification-presencial','presencial.html'],['qualification-recomeco','recomeco.html']]) assert.equal(await page.locator('#'+id).getAttribute('href'),path);
      await page.locator('#qualification-online').click();
      assert.equal(await page.locator('[data-track="checkout_mensal"]').getAttribute('href'),'https://mtapp.com.br/pay/c/fca58fca');
      await page.goto(base+'presencial.html');
      assert.ok((await page.locator('[data-plan="2x"]').getAttribute('href')).startsWith('https://wa.me/5514991174500?text='));
      await page.goto(base+'recomeco.html');
      assert.equal(await page.locator('[data-track="checkout_recomeco"]').getAttribute('href'),'https://mtapp.com.br/pay/c/4a0ee525');
      assert.deepEqual(errors,[]);
      await context.close();
      console.log(engine.name(),width,'PASS');
    }
    const nojs=await browser.newContext({javaScriptEnabled:false}),p=await nojs.newPage();
    await p.goto(base+'qualificacao.html');
    assert.equal(await p.locator('#qualification-fallback').isVisible(),true);
    assert.equal(await p.locator('#qualification-flow').isVisible(),false);
    assert.equal(await p.locator('#qualification-fallback a').count(),3);
    await nojs.close();
  } finally { await browser.close(); }
}
