import test from 'node:test';
import assert from 'node:assert/strict';
import {browserHarness} from './browser-support.mjs';
// #417: content the room would refuse is stopped in the form with a readable message, and a save that is still
// too large is refused once with its own explanation instead of looking like a lost connection.
const ready=p=>p.waitForFunction(()=>window.BuzzyView?.state.networkReady&&!document.documentElement.hasAttribute('data-network-busy'),{},{timeout:30000});
const toast=p=>p.locator('#toast').textContent();
await test('Questions the room cannot take give a clear message, and nothing is retried',async()=>{
 const h=await browserHarness();
 try{
  const c=await h.browser.newContext({viewport:{width:390,height:844}});const host=await c.newPage();host.setDefaultTimeout(15000);
  host.on('pageerror',e=>h.pageErrors.push(e.message));
  let commands=0;host.on('websocket',ws=>ws.on('framesent',f=>{if(String(f.payload).includes('"publish"'))commands++;}));
  await host.goto('http://127.0.0.1:5173');await host.locator('#host-entry').click();await ready(host);
  const save=async fields=>{
   await host.locator('[data-nav="questions"]').click();await host.locator('[data-action="new-question"]').first().click();
   for(const [id,value] of Object.entries(fields))await host.locator(id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
   await host.locator('[data-action="save-question"]').click();
  };
  const count=()=>host.evaluate(()=>window.BuzzyView.state.questions.length);
  const start=await count();
  await save({'#qtitle':'Long','#qtext':'x'.repeat(1200)});
  assert.match(await toast(host),/at most 1,000 characters/);assert.equal(await count(),start,'the long question is not saved');
  await host.locator('.studio-modal .studio-close').click();await host.locator('.studio-modal').waitFor({state:'detached'}).catch(()=>{});
  await save({'#qtitle':'Picture','#qimage':'ftp://example.com/a.png'});
  assert.match(await toast(host),/must start with https:\/\//);assert.equal(await count(),start);
  await host.locator('.studio-modal .studio-close').click();await host.locator('.studio-modal').waitFor({state:'detached'}).catch(()=>{});
  await save({'#qtitle':'Points','#qpoints':'99999'});
  assert.match(await toast(host),/between −10000 and 10000/);assert.equal(await count(),start);
  await host.locator('.studio-modal .studio-close').click();await host.locator('.studio-modal').waitFor({state:'detached'}).catch(()=>{});
  // An address with a capital letter in https is accepted, as the room accepts it.
  await save({'#qtitle':'Capital','#qimage':'Https://example.com/a.png'});await ready(host);
  assert.equal(await count(),start+1,'a capital Https address is fine');
  // A question bank too large for the room (e.g. from an import) is refused once with an explanation.
  const before=commands;
  await host.evaluate(()=>{const s=window.BuzzyView.state;for(let i=0;i<400;i++)s.questions.push({id:'big'+i,title:'Big '+i,text:'y'.repeat(900),image:'',points:1,penalty:0,mode:'default',active:true});window.BuzzyNetwork.preload();});
  await host.waitForFunction(()=>/too much to save/.test(document.querySelector('#toast')?.textContent||''),{},{timeout:10000});
  await host.waitForTimeout(3000);
  assert.ok(commands-before<=1,`the refused save is not repeated (${commands-before} sent)`);
  assert.match(await host.locator('#network-status').textContent(),/Connected/,'the room stays connected');
  assert.deepEqual(h.pageErrors,[]);
 }finally{await h.close();}
});
