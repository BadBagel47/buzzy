import test from 'node:test';
import assert from 'node:assert/strict';
import {browserHarness} from './browser-support.mjs';
// #436–#440: focus ring, landmarks, quiet live announcements, the buzzer on screen sideways, consistent words.
const ready=p=>p.waitForFunction(()=>window.BuzzyView?.state.networkReady&&!document.documentElement.hasAttribute('data-network-busy'),{},{timeout:30000});
const live=p=>p.evaluate(()=>document.getElementById('live-announcer')?.textContent||'');
await test('Accessibility basics for host, players and the viewer',async()=>{
 const h=await browserHarness();
 try{
  const page=async(w,ht,opts={},path='')=>{const c=await h.browser.newContext({viewport:{width:w,height:ht},...opts});const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>h.pageErrors.push(e.message));await p.goto('http://127.0.0.1:5173'+path);return p;};
  const host=await page(390,844);await host.locator('#host-entry').click();await ready(host);const code=await host.evaluate(()=>window.BuzzyView.state.code);
  // Host: the tab bar is a labelled navigation landmark that marks the current tab.
  assert.equal(await host.locator('nav.nav[aria-label="Host sections"] [data-nav="play"][aria-current="page"]').count(),1);
  await host.locator('[data-nav="questions"]').click();
  assert.equal(await host.locator('[data-nav="questions"][aria-current="page"]').count(),1);assert.equal(await host.locator('[data-nav="play"][aria-current]').count(),0);
  await host.locator('[data-nav="play"]').click();
  // Keyboard focus is clearly visible.
  await host.keyboard.press('Tab');
  const ring=await host.evaluate(()=>{const e=document.activeElement;const c=getComputedStyle(e);return {tag:e.tagName,style:c.outlineStyle,width:c.outlineWidth,color:c.outlineColor};});
  assert.equal(ring.style,'solid',JSON.stringify(ring));assert.equal(ring.color,'rgb(49, 93, 232)',JSON.stringify(ring));
  assert.equal(await host.locator('#leave-room').getAttribute('aria-label'),'End game','the host button says what it does');
  // Player: landmarks, and the buzzer stays on screen on a phone held sideways.
  const player=await page(667,375,{isMobile:true,hasTouch:true});await player.locator('#room-code').fill(code);await player.locator('#player-name').fill('Anna');await player.locator('.join-button').click();await ready(player);
  assert.equal(await player.locator('main h1').count(),1,'the player page has a main landmark and a heading');
  const link=new URL(await host.evaluate(()=>window.BuzzyNetwork.viewerUrl()));
  const viewer=await page(1280,720,{},link.pathname+link.search+link.hash);await viewer.locator('#v-join.on').waitFor();
  assert.equal(await viewer.locator('#viewer[aria-live]').count(),0,'the viewer does not read everything aloud');
  await host.locator('.quickplay-main[data-action="open"]').click();await player.waitForFunction(()=>window.BuzzyView.state.phase==='open');
  await player.waitForFunction(()=>document.getElementById('live-announcer')?.textContent==='Buzz now');
  const coin=await player.evaluate(()=>{const r=document.querySelector('.coin-buzzer').getBoundingClientRect();return {bottom:r.bottom,height:innerHeight};});
  assert.ok(coin.bottom<=coin.height,`the buzzer is on screen sideways: ${JSON.stringify(coin)}`);
  await player.locator('.coin-buzzer').click();
  await host.waitForFunction(()=>document.getElementById('live-announcer')?.textContent==='Anna buzzed first');
  await host.waitForFunction(()=>window.BuzzyView.state.phase==='closed',{},{timeout:20000});await ready(host);
  await host.locator('.play-judge [data-action="correct"]').click();
  await player.waitForFunction(()=>/^Correct!\. You were right/.test(document.getElementById('live-announcer')?.textContent||''));
  assert.match(await live(player),/\+1\spt/);
  // Words: the source switch and the editor use one style.
  assert.match(await host.locator('[data-action="set-play-mode:prepared"]').textContent(),/Prepared questions/);
  assert.deepEqual(h.pageErrors,[]);
 }finally{await h.close();}
});
