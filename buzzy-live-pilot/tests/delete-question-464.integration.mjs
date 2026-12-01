import test from 'node:test';
import assert from 'node:assert/strict';
import {browserHarness} from './browser-support.mjs';
// #464: a prepared question can be deleted from its editor; a second tap confirms, and the device's library follows.
const ready=p=>p.waitForFunction(()=>window.BuzzyView?.state.networkReady&&!document.documentElement.hasAttribute('data-network-busy'));
const idle=p=>p.waitForFunction(()=>!document.documentElement.hasAttribute('data-network-busy'));
const own=p=>p.evaluate(()=>BuzzyView.state.questions.filter(q=>!q.isDemo).map(q=>q.title));
const saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('buzzy-question-library')||'{"questions":[]}').questions.map(q=>q.title));
await test('A prepared question can be deleted after a confirming second tap',async()=>{
 const h=await browserHarness();
 try{
  const c=await h.browser.newContext({viewport:{width:390,height:844}});const host=await c.newPage();host.setDefaultTimeout(15000);
  await host.goto('http://127.0.0.1:5173');await host.locator('#host-entry').click();await ready(host);
  await host.locator('[data-nav="questions"]').click();
  for(const [title,text] of [['First','One?'],['Second','Two?']]){await host.locator('[data-action="new-question"]').click();await host.locator('#qtitle').fill(title);await host.locator('#qtext').fill(text);await host.locator('[data-action="save-question"]').click();await idle(host);}
  assert.deepEqual(await own(host),['First','Second']);
  // A new question has no Delete button.
  await host.locator('[data-action="new-question"]').click();assert.equal(await host.locator('[data-action^="delete-question:"]').count(),0);await host.locator('.studio-modal [data-action="close-modal"]').first().click();
  // Edit the first: one tap arms, the second deletes.
  await host.locator('.library-question-card [data-action="edit-question:0"]:visible').first().click();const del=host.locator('[data-action="delete-question:0"]');
  assert.equal((await del.textContent()).trim(),'Delete question');await del.click();
  await host.waitForFunction(()=>document.querySelector('[data-action="delete-question:0"]')?.textContent.trim()==='Tap again to delete');
  assert.deepEqual(await own(host),['First','Second'],'nothing is deleted on the first tap');
  await host.locator('[data-action="delete-question:0"]').click();await idle(host);
  assert.deepEqual(await own(host),['Second']);
  await host.waitForFunction(()=>JSON.parse(localStorage.getItem('buzzy-question-library')).questions.length===1);
  assert.deepEqual(await saved(host),['Second']);
  // Deleting the last question also empties the device's library.
  await host.locator('.library-question-card [data-action="edit-question:0"]:visible').first().click();await host.locator('[data-action="delete-question:0"]').click();await host.locator('[data-action="delete-question:0"]').click();await idle(host);
  assert.deepEqual(await own(host),[]);
  await host.waitForFunction(()=>JSON.parse(localStorage.getItem('buzzy-question-library')).questions.length===0);
  assert.deepEqual(h.pageErrors,[]);
 }finally{await h.close();}
});
