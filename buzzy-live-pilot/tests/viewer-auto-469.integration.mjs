import test from 'node:test';
import assert from 'node:assert/strict';
import {browserHarness} from './browser-support.mjs';
// #469 point 5: the viewer switches by itself (Join before the first question, Game during it, Leaderboard between
// questions) and shows the first buzzer large until the round is decided.
const ready=p=>p.waitForFunction(()=>window.BuzzyView?.state.networkReady&&!document.documentElement.hasAttribute('data-network-busy'),{},{timeout:30000});
await test('The viewer follows the game and shows the first buzzer large',async()=>{
 const h=await browserHarness();
 try{
  const page=async(w=390,h2=844,path='')=>{const c=await h.browser.newContext({viewport:{width:w,height:h2}});const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>h.pageErrors.push(e.message));await p.goto('http://127.0.0.1:5173'+path);return p;};
  const host=await page();await host.locator('#host-entry').click();await ready(host);const code=await host.evaluate(()=>window.BuzzyView.state.code);
  const players=[];for(const name of ['Anna','Alex']){const p=await page();await p.locator('#room-code').fill(code);await p.locator('#player-name').fill(name);await p.locator('.join-button').click();await ready(p);players.push(p);}
  const link=new URL(await host.evaluate(()=>window.BuzzyNetwork.viewerUrl()));
  const viewer=await page(1280,720,link.pathname+link.search+link.hash);
  await viewer.locator('#v-join.on').waitFor();
  await viewer.locator('#chips .chip',{hasText:'Alex'}).waitFor();
  await host.locator('.quickplay-main[data-action="open"]').click();
  await viewer.locator('#v-game.on').waitFor();assert.equal(await viewer.locator('#first.on').count(),0,'nothing large before anyone buzzes');
  await players[0].waitForFunction(()=>window.BuzzyView.state.phase==='open');
  await players[0].locator('.coin-buzzer').click();
  await viewer.locator('#first.on #firstname',{hasText:'Anna'}).waitFor();
  const size=await viewer.evaluate(()=>parseFloat(getComputedStyle(document.getElementById('firstname')).fontSize));
  assert.ok(size>=60,`the first buzzer reads from across the room (${size}px)`);
  await players[1].locator('.coin-buzzer').click();
  await host.waitForFunction(()=>window.BuzzyView.state.phase==='closed',{},{timeout:20000});await ready(host);
  await host.locator('.play-judge [data-action="correct"]').click();
  await viewer.waitForFunction(()=>!document.getElementById('first').classList.contains('on'));
  await ready(host);await host.locator('.quickplay-main[data-action="next-question"]').click();
  await viewer.locator('#v-lb.on').waitFor();
  await viewer.locator('#lblist .row',{hasText:'Anna'}).waitFor();
  // Choosing a view on the host switches automatic off.
  await host.locator('#room-viewer').click();await host.locator('.studio-modal [data-action="viewer-view:game"]').click();await ready(host);
  await viewer.locator('#v-game.on').waitFor();
  assert.equal(await host.evaluate(()=>window.BuzzyView.state.viewerAuto),false);
  assert.deepEqual(h.pageErrors,[]);
 }finally{await h.close();}
});
