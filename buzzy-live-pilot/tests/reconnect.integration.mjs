import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {browserHarness,identity,call} from './browser-support.mjs';
// Reconnection on the room server (#408 G3; before: on the Firebase emulators). The room server runs at 127.0.0.1:8787.
const report={status:'running',checks:[],pageErrors:[]};
const record=message=>{report.checks.push(message);console.log(message);};
const ROOMS='http://127.0.0.1:8787/**';
const ready=p=>p.waitForFunction(()=>window.BuzzyView?.state.networkReady&&!document.documentElement.hasAttribute('data-network-busy'),{},{timeout:30000});
await test('Network interruption restores the room and the same participant, with a bounded start',async()=>{
 const h=await browserHarness();let debugPage;
 try{
  const hc=await h.browser.newContext(),pc=await h.browser.newContext();
  const sockets=[];await hc.routeWebSocket('ws://127.0.0.1:8787/**',ws=>{sockets.push(ws);ws.connectToServer();});
  const host=await hc.newPage(),player=await pc.newPage();debugPage=host;for(const p of [host,player])p.on('pageerror',e=>report.pageErrors.push(e.message));
  await host.goto('http://127.0.0.1:5173');await host.locator('#host-entry').click();await ready(host);
  const code=await host.evaluate(()=>window.BuzzyView.state.code),uid=await identity(host);
  await player.goto('http://127.0.0.1:5173');await player.locator('#room-code').fill(code);await player.locator('#player-name').fill('Network player');await player.locator('.join-button').click();await ready(player);const playerId=await identity(player);
  for(const [context,page,id] of [[hc,host,uid],[pc,player,playerId]]){
   await context.setOffline(true);await page.waitForFunction(()=>document.documentElement.hasAttribute('data-network-busy'),{},{timeout:20000});
   await context.setOffline(false);await ready(page);assert.equal(await identity(page),id);assert.equal(await page.evaluate(()=>window.BuzzyView.state.code),code);
  }
  record('Host and player: offline/online restores the same participant and room');
  // The room runs on the server: a paused host tab does not stop a player from coming back.
  const hostDebugger=await hc.newCDPSession(host);await hostDebugger.send('Debugger.enable');await hostDebugger.send('Debugger.pause');
  let holdPlayer=true;await pc.routeWebSocket('ws://127.0.0.1:8787/**',ws=>{if(holdPlayer)ws.close();else ws.connectToServer();});
  await pc.route(ROOMS,route=>holdPlayer?route.abort():route.continue());
  try{
   const started=Date.now();await player.reload();await player.locator('#network-retry:not([hidden])').waitFor({timeout:6500});
   assert.ok(Date.now()-started<6500,'Recovery is offered within a few seconds');
   assert.match(await player.locator('#network-status').textContent(),/Still connecting|couldn’t reconnect/);
   holdPlayer=false;await player.locator('#network-retry').click();await ready(player);
   assert.equal(await identity(player),playerId);assert.equal(await player.evaluate(()=>window.BuzzyView.state.code),code);
  }finally{holdPlayer=false;await hostDebugger.send('Debugger.resume');await hostDebugger.detach();await pc.unroute(ROOMS);}
  record('Slow player reload offers recovery and restores the same participant while the host tab is paused');
  await host.evaluate(()=>{window.onlineEvents=0;window.addEventListener('online',()=>window.onlineEvents++);});
  sockets.at(-1).close();await ready(host);assert.equal(await identity(host),uid);assert.equal(await host.evaluate(()=>window.onlineEvents),0);
  record('A dropped connection without a browser online event reconnects');
  // The room server cannot be reached while the host page reloads; the page itself still loads.
  let block=true;await hc.route(ROOMS,route=>block?route.abort():route.continue());await hc.routeWebSocket('ws://127.0.0.1:8787/**',ws=>{if(block)ws.close();else ws.connectToServer();});
  await host.reload();assert.equal(await host.locator('#leave-room').getAttribute('aria-label'),'Leave room');assert.equal(await host.title(),'Buzzy · Host');
  await host.locator('#network-retry:not([hidden])').waitFor({timeout:22000});
  block=false;await host.locator('#network-retry').click().catch(()=>{});await ready(host);assert.equal(await identity(host),uid);assert.equal(await host.evaluate(()=>window.BuzzyView.state.code),code);
  record('Unreachable room server on reload: finite wait, retry, and the same host comes back');
  // A repeated create (an answer lost to the browser) gives the same room.
  const createId=crypto.randomUUID();const one=await call(host,{action:'create',commandId:createId});assert.equal(one.ok,true,JSON.stringify(one));const two=await call(host,{action:'create',commandId:createId});assert.equal(two.ok,true);assert.equal(one.data.code,two.data.code);
  record('Repeated create command after an uncertain answer returns the same room');
  // Creating a room while the room server cannot be reached: a finite wait, then a working retry.
  await host.goto('http://127.0.0.1:5173');block=true;await host.locator('#host-entry').click();
  await host.waitForFunction(()=>!document.querySelector('#host-entry').disabled,{},{timeout:25000});
  assert.match(await host.locator('#entry-status').textContent(),/connection|Connection|reach/);
  block=false;await host.locator('#host-entry').click({timeout:5000}).catch(()=>{});await ready(host);
  assert.notEqual(await host.evaluate(()=>window.BuzzyView.state.code),code);assert.equal(await host.evaluate(()=>sessionStorage.getItem('buzzy-pending-room-create')),null);
  record('New room after the room server was unreachable: finite wait, enabled retry and a new room');
  // An ended room gives a clear notice, and reload or retry never brings it back.
  await host.evaluate(code=>sessionStorage.setItem('buzzy-spark-ui-session',JSON.stringify({code,role:'host'})),code);await host.goto('http://127.0.0.1:5173/host');await ready(host);
  await host.locator('#leave-room').click();await host.locator('[data-action="network-confirm-exit"]').click();await host.locator('#host-entry').waitFor();
  await player.waitForFunction(()=>window.BuzzyView.state.modal==='network-ended');
  await host.evaluate(code=>sessionStorage.setItem('buzzy-spark-ui-session',JSON.stringify({code,role:'host'})),code);await host.goto('http://127.0.0.1:5173/host');
  await host.waitForFunction(()=>/no longer available|not found/i.test(document.querySelector('#network-status').textContent),{},{timeout:20000});
  record('An ended room gives an explicit notice; reload never recreates it');
  assert.deepEqual(report.pageErrors,[]);report.status='passed';
 }catch(e){report.status='failed';report.error=e.stack;report.ui=await debugPage?.evaluate(()=>({url:location.href,entry:document.querySelector('#entry-status')?.textContent,status:document.querySelector('#network-status')?.textContent,ready:window.BuzzyView?.state.networkReady})).catch(()=>null);throw e;}
 finally{await h.close();writeFileSync('reports/reconnect.json',JSON.stringify(report,null,2)+'\n');}
});
