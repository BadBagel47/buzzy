import {isRoomCode,isNetworkKitCode,SESSION_KEY,BACKEND_KEY,TEST_FIREBASE_KEY} from './room-code.js';
import {deadline} from './connection.js';
import {clientOf} from './backend.js';
import {installStaleChunkReload} from './stale-chunks.js';
installStaleChunkReload();
// The landing view opens no Firebase connection until Create/Join.
const form=document.getElementById('join-form'),code=document.getElementById('room-code'),name=document.getElementById('player-name'),host=document.getElementById('host-entry'),status=document.getElementById('entry-status');
const normalize=value=>value.toUpperCase().replace(/\s+/g,'');
function error(input,id,message){input.setAttribute('aria-invalid',String(!!message));const node=document.getElementById(id);node.textContent=message;node.hidden=!message;}
code.addEventListener('input',()=>{code.value=normalize(code.value);error(code,'code-error','');});name.addEventListener('input',()=>error(name,'name-error',''));
const prefilled=new URL(location.href).searchParams.get('room');if(prefilled&&isRoomCode(prefilled))code.value=prefilled;
let busy=false,pending,client,stopConnection;
// A status of two sentences shows them on two lines (#462), for example "Connection is taking too long." / "Check your connection and try again."
const lines=text=>String(text||'').replace(/\. (?=[A-Z])/,'.\n');
// #459: while a room is being created or joined, the pressed button says so and both buttons look disabled,
// so nobody thinks nothing happened. The status line below stays for screen readers and longer waits.
const joinButton=form.querySelector('button'),labels=new Map([[joinButton,joinButton.querySelector('span')?.textContent||'Join game'],[host,host.firstChild?.textContent?.trim()||'Host a game']]);
function setBusy(role,on){
 const pressed=role==='host'?host:joinButton;
 for(const button of [host,joinButton]){button.disabled=on;button.toggleAttribute('data-busy',on&&button===pressed);button.setAttribute('aria-busy',String(on&&button===pressed));}
 const text=on?(role==='host'?'Creating room…':'Joining…'):null;
 const span=joinButton.querySelector('span');if(span)span.textContent=pressed===joinButton&&text?text:labels.get(joinButton);
 if(host.firstChild?.nodeType===3)host.firstChild.textContent=(pressed===host&&text?text:labels.get(host))+' ';
}
// #408 G1: every new room is a network-kit room. #461: the trial's saved choice is removed, so an old 'firebase'
// cannot send the host to Firebase. Until Firebase is removed (G3), only the Firebase tests set TEST_FIREBASE_KEY.
try{localStorage.removeItem(BACKEND_KEY);}catch{}
const hostOnNetworkKit=()=>{try{return localStorage.getItem(TEST_FIREBASE_KEY)!=='1';}catch{return true;}};
const createKey='buzzy-pending-room-create';
function resume(){if(pending&&!busy&&(pending.role==='host'||(pending.input.code===code.value&&pending.input.name===name.value.trim())))enter(pending.role);}
function createCommand(){let id=sessionStorage.getItem(createKey);if(!id){id=crypto.randomUUID();sessionStorage.setItem(createKey,id);}return {action:'create',commandId:id};}
async function enter(role){
 if(busy)return;
 if(role==='player'){
  code.value=normalize(code.value);const ce=isRoomCode(code.value)?'':'Enter the 6-character room code from your host.',ne=name.value.trim()?'':'Enter your name.';
  error(code,'code-error',ce);error(name,'name-error',ne);if(ce){code.focus();return;}if(ne){name.focus();return;}
 }
 busy=true;setBusy(role,true);status.hidden=false;status.textContent=role==='host'?'Creating your room…':'Joining your room…';
 try{
  const input=role==='host'?createCommand():{action:'join',code:code.value,name:name.value.trim()};
  const nk=role==='host'?hostOnNetworkKit():isNetworkKitCode(input.code);
  const key=JSON.stringify({...input,nk});
  if(!pending||pending.key!==key)pending={key,role,input,task:null};
  const attempt=pending;
  attempt.task??=(async()=>{
   client=await clientOf(nk);
   stopConnection??=client.watchConnection(value=>{if(value)resume();});
   await client.waitForConnection();
   const result=await client.command(input);
   if(pending!==attempt)return;
   sessionStorage.setItem(SESSION_KEY,JSON.stringify({code:result.code,role,...(role==='player'?{name:input.name}:{})}));
   if(role==='host')sessionStorage.removeItem(createKey);
   location.assign(`/${role}`);
  })().catch(error=>{attempt.task=null;throw error;});
  await deadline(attempt.task,20000);
 }catch(e){
  if(role==='player'&&e.code==='name-taken'){error(name,'name-error',e.message);status.textContent='';status.hidden=true;name.focus({preventScroll:true});}
  else if(role==='player'&&e.message==='Room full.'){error(code,'code-error','This room is full.');status.textContent='';status.hidden=true;}
  else if(role==='player'&&e.message==='Room not found.'){
   error(code,'code-error',"We couldn’t find a room with that code.");
   status.textContent='';status.hidden=true;code.focus({preventScroll:true});
  }else status.textContent=lines(e.code==='PERMISSION_DENIED'?'Unable to join this room. Check the code with your host.':e.message);
  busy=false;setBusy(role,false);
 }

}
form.addEventListener('submit',e=>{e.preventDefault();enter('player');});host.addEventListener('click',()=>enter('host'));

window.addEventListener('online',()=>{if(pending&&!busy){client?.reconnect();resume();}});

// #406: privacy information in the start page's dialog.
const privacy=document.getElementById('privacy-dialog');
document.getElementById('privacy-open')?.addEventListener('click',()=>privacy.showModal());
document.getElementById('privacy-close')?.addEventListener('click',()=>privacy.close());
privacy?.addEventListener('click',e=>{if(e.target!==privacy)return;const r=privacy.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)privacy.close();});
