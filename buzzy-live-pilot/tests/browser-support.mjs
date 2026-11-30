import {createServer} from 'vite';
import {chromium} from 'playwright';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export async function browserHarness(onPage=async()=>{}){
  const server=await createServer({root,server:{host:'127.0.0.1',port:5173,strictPort:true},logLevel:'error'});
  try{await server.listen();}catch(e){await server.close();throw e;}
  let browser;
  try{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});}
  catch(error){await server.close();throw error;}
  const pageErrors=[];
  return {browser,pageErrors,
    async page(width=390){const context=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600});const page=await context.newPage();page.on('pageerror',error=>pageErrors.push(error.message));await onPage(page);await page.goto('http://127.0.0.1:5173/');await page.locator('#host-entry').waitFor();return page;},
    async close(){await browser.close();await server.close();}
  };
}
// #408 G3: the room client (network-kit) as the pages use it.
export const call=(page,input)=>page.evaluate(async input=>{const c=await import('/src/nk-client.js').then(m=>m.getNkClient());try{return {ok:true,data:await c.command(input)};}catch(e){return {ok:false,code:e.code,message:e.message};}},input);
export const identity=page=>page.evaluate(async()=>{const c=await import('/src/nk-client.js').then(m=>m.getNkClient());return c.uid;});
// Reads a part of a room by its old Firebase path (rooms/CODE/part[/key]), from the room's state or, for the host's
// own data, by asking the room; a player asking for the host's data is refused like Firebase refused it.
export const read=(page,path)=>page.evaluate(async path=>{
 const c=await import('/src/nk-client.js').then(m=>m.getNkClient());
 const [,code,part,key]=path.split('/');const room=c.room(code);
 if(part==='private')return key?room.hostState():{ui:await room.hostState()};
 if(part==='archive')return key?room.archivedRound(Number(String(key).replace('round-',''))):room.archive();
 const v=await c.view(code);
 if(part==='meta')return {owner:v.ownerId,createdAt:v.createdAt};
 if(part==='loads')return v.loads?.key===key?v.loads.map:null;
 if(part==='viewers')return Object.fromEntries((v.viewers||[]).map(id=>[id,true]));
 if(part==='seats')return Object.fromEntries(Object.keys(v.members||{}).map((id,i)=>[String(i),true]));
 const value=v[part];return key===undefined?value??null:value?.[key]??null;
},path);
