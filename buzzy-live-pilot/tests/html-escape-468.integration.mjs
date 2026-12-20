import test from 'node:test';
import assert from 'node:assert/strict';
import {browserHarness} from './browser-support.mjs';
// #468: player names and question text are always shown as text, never as HTML, for the host, players and the viewer.
const MARK='[id^="pwn-"]';
const ready=p=>p.waitForFunction(()=>window.BuzzyView?.state.networkReady&&!document.documentElement.hasAttribute('data-network-busy'),{},{timeout:30000});
const img=n=>`<img src=x onerror=window.__x=(window.__x||0)+1 id=pwn-${n}>`;
await test('HTML in names and questions is shown as text everywhere',async()=>{
 const h=await browserHarness();const found=[];
 const check=async(p,where)=>{
  const ids=await p.evaluate(m=>[...document.querySelectorAll(m)].map(e=>e.id),MARK);
  const ran=await p.evaluate(()=>window.__x||0);
  for(const id of ids)found.push(`${where}: element ${id}`);if(ran)found.push(`${where}: script ran`);
 };
 const page=async(w=390)=>{const c=await h.browser.newContext({viewport:{width:w,height:844}});const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>h.pageErrors.push(e.message));await p.goto('http://127.0.0.1:5173');return p;};
 try{
  const host=await page();await host.locator('#host-entry').click();await ready(host);
  const code=await host.evaluate(()=>window.BuzzyView.state.code);
  await host.locator('[data-nav="questions"]').click();await host.locator('[data-action="new-question"]').first().click();
  await host.locator('#qtitle').fill(`<i id=pwn-title>T${img('t')}`);
  await host.locator('#qtext').fill(`<i id=pwn-text>Q?${img('q')}`);
  await host.locator('#qanswer').fill('<i id=pwn-answer>A');
  await host.locator('[data-action="save-question"]').click();await ready(host);await check(host,'host questions');
  const players=[];
  for(const name of ['<i id=pwn-n1>A','<img src=x id=pwn-n2>B']){const p=await page();await p.locator('#room-code').fill(code);await p.locator('#player-name').fill(name);await p.locator('.join-button').click();await ready(p);players.push(p);}
  await host.waitForFunction(()=>window.BuzzyView.state.players.length===2);
  assert.deepEqual(await host.evaluate(()=>window.BuzzyView.state.players.map(p=>p.name)),['<i id=pwn-n1>A','<img src=x id=pwn-n2>B'],'the names reach the room unchanged');
  const viewer=await page(1280);await viewer.goto(await host.evaluate(()=>window.BuzzyNetwork.viewerUrl()));
  await viewer.waitForFunction(()=>window.BuzzyViewer?.state?.players?.length===2);
  await host.locator('[data-nav="play"]').click();await ready(host);
  await host.locator('[data-action="open"]:visible').first().click();
  await players[0].waitForFunction(()=>window.BuzzyView.state.phase==='open');
  for(const p of players)await p.locator('.coin-buzzer').click();
  await host.waitForFunction(()=>window.BuzzyView.state.buzzes.length===2);
  await host.waitForFunction(()=>window.BuzzyView.state.phase==='closed',{},{timeout:20000});
  await ready(host);await host.locator('[data-action="correct"]:visible').first().click();
  await host.waitForFunction(()=>window.BuzzyView.state.players.some(p=>p.score>0));
  for(const tab of ['play','players','questions','more']){await host.locator(`[data-nav="${tab}"]`).click();await host.waitForTimeout(300);await check(host,`host ${tab}`);}
  for(const [i,p] of players.entries())await check(p,`player ${i+1}`);
  await check(viewer,'viewer');
  assert.deepEqual(found,[],'nothing from a name or question became HTML');
  assert.deepEqual(h.pageErrors,[]);
 }finally{await h.close();}
});
