import test from 'node:test';
import assert from 'node:assert/strict';
import {browserHarness} from './browser-support.mjs';
// #469 points 6 and 8: the start page says what Buzzy is and offers hosting as a button; players see who is in the
// room while they wait, and the game ends on the final standings.
const ready=p=>p.waitForFunction(()=>window.BuzzyView?.state.networkReady&&!document.documentElement.hasAttribute('data-network-busy'),{},{timeout:30000});
await test('Start page, waiting players and the podium at the end',async()=>{
 const h=await browserHarness();
 try{
  const page=async()=>{const c=await h.browser.newContext({viewport:{width:390,height:844}});const p=await c.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>h.pageErrors.push(e.message));await p.goto('http://127.0.0.1:5173');return p;};
  const host=await page();
  assert.match(await host.locator('.pitch').textContent(),/quiz buzzer/);
  assert.match(await host.locator('#host-entry').textContent(),/Host a new game/);
  await host.locator('#host-entry').click();await ready(host);const code=await host.evaluate(()=>window.BuzzyView.state.code);
  const players=[];for(const name of ['Anna','Alex']){const p=await page();await p.locator('#room-code').fill(code);await p.locator('#player-name').fill(name);await p.locator('.join-button').click();await ready(p);players.push(p);}
  await players[1].locator('.player-room .player-waiting-count',{hasText:'2'}).waitFor();
  assert.equal(await players[1].locator('.player-waiting-chips .is-me').textContent(),'Alex');
  await host.locator('.quickplay-main[data-action="open"]').click();await players[0].waitForFunction(()=>window.BuzzyView.state.phase==='open');
  for(const p of players)await p.locator('.coin-buzzer').click();
  await host.waitForFunction(()=>window.BuzzyView.state.phase==='closed',{},{timeout:20000});await ready(host);
  await host.locator('.play-judge [data-action="correct"]').click();
  await players[0].waitForFunction(()=>window.BuzzyView.state.players.some(p=>p.score===1));
  await host.locator('[data-nav="more"]').click();await host.locator('[data-action="end-room"]').click();await host.locator('[data-action="network-confirm-exit"]').click();
  await players[1].waitForFunction(()=>window.BuzzyView.state.modal==='network-ended');
  assert.match(await players[1].locator('.final-own').textContent(),/You finished 2nd with 0\spts/);
  assert.deepEqual(await players[1].locator('.podium .podium-name').allTextContents(),['Alex','Anna'],'second place left, the winner in the middle');
  assert.equal(await players[1].locator('.podium-step.is-me .podium-name').textContent(),'Alex');
  assert.deepEqual(h.pageErrors,[]);
 }finally{await h.close();}
});
