import test from 'node:test';
import assert from 'node:assert/strict';
import {deadline} from '../src/connection.js';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
test('Timeout ends UI waiting but preserves a late operation result',async()=>{
 let finish;const operation=new Promise(resolve=>{finish=resolve;});
 await assert.rejects(deadline(operation,10),{code:'network/timeout'});finish('same room');assert.equal(await operation,'same room');
});
