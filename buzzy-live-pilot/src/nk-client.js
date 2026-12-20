// #408: the network-kit client with the same interface as client.js (Firebase), so the
// pages (bridge.js, entry.js, viewer.js) work with either backend. The rules that answer
// these commands are in rooms/rules.js. One page is in at most one room.
import {NetworkRoom,RoomError} from '../vendor/network-kit/client/index.js';
import {SESSION_KEY} from './room-code.js';
import {deadline} from './connection.js';

const LOCAL_HOSTS=new Set(['127.0.0.1','localhost']);
/** The room server: Buzzy's own Worker; locally `wrangler dev` (see wrangler.local.jsonc). */
// #408 G2: pages built for the Worker (VITE_BUZZY_ROOMS_URL=same-origin) use the address they were loaded from.
export function roomsServer(){const set=import.meta.env?.VITE_BUZZY_ROOMS_URL;if(set==='same-origin')return location.origin;return set||(LOCAL_HOSTS.has(location.hostname)?'http://127.0.0.1:8787':'https://buzzy-rooms.trythis.one');}
const VIEWER_KEY='buzzy-viewer-key:';
const CLOSED_TEXT={4001:'You have been removed. Return to the start page to rejoin.',4002:'You are banned from this session.',4005:'Room full.',4007:'This viewer link is not valid any more. Ask the host for a new one.',
 // #455: each reason for a closed connection has its own message.
 4003:'This room is open in another tab or window of this browser.',4009:'Buzzy has been updated. Reload the page to continue.',4011:'You left the room.',4012:'Too many messages were sent from this page. Reload the page to continue.',4013:'This room has used all its messages for today. The host can start a new room.'};
// Codes that mean the room itself is over (the host ended it, it expired or no longer exists).
const ROOM_OVER=new Set([4000,4004]);
let instance;
export function getNkClient(){return instance??=Promise.resolve(makeClient());}

function friendly(error){
 if(!(error instanceof RoomError))return error;
 const text=error.code===4004?'Room not found.':error.code===4000?'This room is no longer available.':CLOSED_TEXT[error.code]||error.message||'We couldn’t reach the room server.';
 return Object.assign(new Error(text),{code:error.code===0?'network/timeout':`nk/${error.code}`});
}
function session(){try{return JSON.parse(sessionStorage.getItem(SESSION_KEY))||{};}catch{return {};}}

function makeClient(){
 const server=roomsServer();
 let room=null,roomCode='',joining=null,view=null,closed=null,rid=0,joinWaiting=false;
 const views=new Set(),connections=new Set(),errors=new Set(),requests=new Map(),viewWaiters=[],created=new Map();
 const online=()=>!room||room.status==='online';
 const notifyConnection=()=>{for(const fn of connections)fn(online());};
 function attach(r){
  room=r;roomCode=r.code;closed=null;
  r.on('status',()=>notifyConnection());
  r.on('message',({data})=>{
   // #454: a page whose name was refused, or that found the room full, gives its seat back at once.
   if(data?.t==='name-taken'||data?.t==='room-full'){if(!joinWaiting)r.leave();return;}
   if(data?.t==='state'){view=data.v;viewWaiters.splice(0).forEach(resolve=>resolve());for(const fn of views)fn(view);}
   else if(data?.t==='res'){const pending=requests.get(data.rid);if(pending){requests.delete(data.rid);data.ok?pending.resolve(data.value):pending.reject(new Error(data.error||'Unable to complete this action.'));}}
  });
  r.on('closed',({code})=>{
   if(room!==r)return;
   closed={code};const text=CLOSED_TEXT[code]||(ROOM_OVER.has(code)?'This room is no longer available.':'The connection to the room was lost.');
   for(const p of requests.values())p.reject(new Error(text));requests.clear();
   // Removed or banned: show it as Firebase does (the player's own status), then stop.
   if((code===4001||code===4002)&&view&&r.me){view={...view,moderation:{...view.moderation,[r.me]:code===4002?'banned':'kicked'}};for(const fn of views)fn(view);}
   else{
    // #455: only a room that is over ends the game on the page; other reasons get their own message, and after the
    // kit gives up reconnecting (code 0) the page's Retry joins again.
    const error=Object.assign(new Error(ROOM_OVER.has(code)?'This room is no longer available.':text),{code:ROOM_OVER.has(code)?'room/not-found':code===0?'network/timeout':`nk/${code}`});
    for(const fn of errors)fn(error);
   }
   notifyConnection();
  });
  notifyConnection();
 }
 async function enter(code,options){
  if(room&&roomCode===code&&!closed)return room;
  return joining??=(async()=>{
   try{const r=await NetworkRoom.join(server,{code,...options});attach(r);return r;}
   catch(error){throw friendly(error);}
   finally{joining=null;}
  })();
 }
 /** Join this page's room in the role the start page chose. */
 function ensure(code){
  const saved=session();
  if(/\/viewer(\.html)?$/.test(location.pathname))// The room has one viewer seat: the same browser takes its own seat back, also from a new tab (identity per device).
  return enter(code,{role:'viewer',key:localStorage.getItem(VIEWER_KEY+code)||undefined,slot:'screen',identity:'device',name:'Viewer'});
  // The host joins only as the host (with this browser's owner key); a page without the key is refused instead of becoming a player (#458).
  if(saved.role==='host')return enter(code,{name:'Host',role:'host'});
  // #456: a player is the same participant in every tab of this browser, so closing the tab does not lose the score.
  return enter(code,{name:saved.name||'Player',identity:'device'});
 }
 async function currentView(code){await ensure(code);if(!view)await deadline(new Promise(resolve=>viewWaiters.push(resolve)));return view;}
 function request(action,input){
  if(!room||closed)return Promise.reject(new Error('This room is no longer available.'));
  const id=`r${++rid}`;
  const answer=new Promise((resolve,reject)=>requests.set(id,{resolve,reject}));
  const msg={t:'cmd',rid:id,...input,action};
  // #417: a message larger than the room accepts is refused with its own explanation, not as a lost connection.
  if(new TextEncoder().encode(JSON.stringify({t:'msg',d:msg})).length>(room.maxMessageBytes||256*1024)){requests.delete(id);return Promise.reject(new Error('This is too much to save in the room. Shorten or remove some questions, then try again.'));}
  if(!room.send(msg)){requests.delete(id);return Promise.reject(new Error('You are offline. Reconnect before changing the game.'));}
  return deadline(answer,15000).finally(()=>requests.delete(id));
 }
 async function command(input){
  const x={commandId:crypto.randomUUID(),...input};
  if(x.action==='create'){
   // A repeated create (its answer was lost) gives the same room, as on Firebase.
   if(input.commandId&&created.has(input.commandId))return {code:created.get(input.commandId)};
   try{
    const r=await NetworkRoom.create(server,{name:'Host'});
    // The host page claims the owner's seat with the owner key this browser keeps.
    r.disconnect();if(input.commandId)created.set(input.commandId,r.code);return {code:r.code};
   }catch(error){throw friendly(error);}
  }
  const code=String(x.code||'').toUpperCase();
  if(x.action==='join'){
   const name=String(x.name||'').trim();if(!name||name.length>24)throw new Error('Name must contain 1–24 characters.');
   joinWaiting=true;let r;
   try{r=await enter(code,{name,identity:'device'});}finally{joinWaiting=false;}
   // #449: the room refuses a name that is already used; wait for membership or that answer.
   const taken=await deadline(new Promise(resolve=>{
    const check=()=>{if(view?.members?.[r.me]){stop();resolve(false);}};
    const stopMessage=r.on('message',({data})=>{if(data?.t==='name-taken'||data?.t==='room-full'){stop();resolve(data.t);}});
    const stopView=(fn=>{views.add(fn);return ()=>views.delete(fn);})(check);
    const stop=()=>{stopMessage();stopView();};check();
   }));
   if(taken==='room-full'){r.leave();room=null;view=null;throw Object.assign(new Error('Room full.'),{code:'nk/4005'});}
   if(taken){r.leave();room=null;view=null;throw Object.assign(new Error('That name is already taken in this room. Add a number or choose another name.'),{code:'name-taken'});}
   // The player page joins again as the same participant.
   r.disconnect();room=null;view=null;return {code};
  }
  if(x.action==='view'){await currentView(code);return {code,slot:'0'};}
  await ensure(code);
  if(x.action==='delete'){
   // The page leaves right after this: wait until the room confirms that it closed, so the end reaches everyone.
   const r=room;
   await deadline(new Promise(resolve=>{if(closed){resolve();return;}const offOk=r.on('ok',({command})=>{if(command==='close'){offOk();offClosed();resolve();}});const offClosed=r.on('closed',()=>{offOk();offClosed();resolve();});r.close();}),8000,'Ending the game is taking too long. Check your connection and try again.');
   return {code};
  }
  if(x.action==='moderate'){
   const before=view?.moderation?.[x.playerId];
   await request('moderate',x);
   if(x.status==='kicked')room.kick(x.playerId);
   else if(x.status==='banned')room.kick(x.playerId,{ban:true});
   else if(before==='banned')room.unban(x.playerId);
   return {code};
  }
  await request(x.action,x);return {code};
 }
 function snapshot(code,v){
  const c=v.control,a=v.attempt,members=v.members||{},moderation=v.moderation||{};
  const players=Object.entries(members).map(([id,p])=>({id,name:p.name,score:v.scores?.[id]||0,status:['banned','kicked'].includes(moderation[id])?moderation[id]:p.fromRound<=c.r?'active':v.settings?.allowJoinDuringQuestion===false?'queued':'waiting',joined:p.at})).sort((x,y)=>x.joined-y.joined);
  const hits=c.mode==='first'?(a.first?[[a.first.uid,{...a.first,i:1}]]:[]):Object.entries(a.hits||{});
  const buzzes=hits.map(([id,h])=>({playerId:id,name:members[id]?.name||'Player',order:h.i,acceptedAt:h.at,result:a.judgments?.[id]?.kind||'pending',judgment:a.judgments?.[id]||null})).sort((x,y)=>x.order-y.order);
  const loads=v.loads?.key&&v.loads.key===v.presentation?.loadKey?v.loads.map:{};
  return {code,revision:c.version,control:{...c},presentation:v.presentation||null,settings:v.settings||{},celebration:v.celebration||null,adjustments:v.adjustments||{},selection:v.selection||null,loads,players,
   round:{id:c.r,attempt:c.a,phase:c.phase==='open'&&c.mode==='first'&&a.first?'locked':c.phase,mode:c.mode,deadline:c.startedAt+c.ms,excluded:v.excluded?.r===c.r?Object.keys(v.excluded.ids||{}):[],buzzes}};
 }
 function watch(code,next,error){
  const fn=v=>next(snapshot(code,v));views.add(fn);if(error)errors.add(error);
  ensure(code).then(()=>{if(view)fn(view);},e=>error?.(e));
  return ()=>{views.delete(fn);errors.delete(error);};
 }
 const roomData=code=>({
  control:async()=>(await currentView(code)).control,
  meta:async()=>{const v=await currentView(code);return {owner:v.ownerId,createdAt:v.createdAt};},
  archive:async()=>{await currentView(code);return request('get',{what:'archive'});},
  archivedRound:async r=>{await currentView(code);return request('get',{what:'round',round:r});},
  hostState:async()=>{await currentView(code);return request('get',{what:'ui'});},
  presentation:async()=>(await currentView(code)).presentation,
  settings:async()=>(await currentView(code)).settings,
  ownMember:async()=>{const v=await currentView(code);return v.members?.[room.me]||null;},
 });
 function watchViewers(code,next){const fn=v=>next((v.viewers||[]).length);views.add(fn);if(view)fn(view);return ()=>views.delete(fn);}
 function watchOwnViewer(code,next){const fn=()=>next(!!room&&!closed);connections.add(fn);fn();return ()=>connections.delete(fn);}
 function watchConnection(next){connections.add(next);next(online());return ()=>connections.delete(next);}
 return {
  backend:'network-kit',
  get uid(){return room?.me??null;},
  command,room:roomData,watch,watchViewers,watchOwnViewer,watchConnection,
  serverNow:()=>room?room.serverNow():Date.now(),
  // A page that leaves the room on purpose gives its seat back at once.
  setOnline:value=>{if(!value&&room&&!closed){room.leave();}},
  // #455: after the kit gave up (code 0), the next use joins the room again.
  reconnect:()=>{if(closed?.code===0){room=null;closed=null;view=null;}},
  waitForConnection:()=>online()?Promise.resolve():new Promise(resolve=>{const stop=watchConnection(v=>{if(v){stop?.();resolve();}});}),
  viewerKey:()=>room?.inviteKeys?.viewer?.k||'',
  /** The room's latest state as the rules sent it (tests read it). */
  view:async code=>currentView(code),
 };
}

/** The viewer page keeps the key from its link for reloads and takes it out of the address bar. */
export function takeViewerKey(code){
 const params=new URLSearchParams(location.hash.slice(1)),key=params.get('key');
 if(key){localStorage.setItem(VIEWER_KEY+code,key);history.replaceState(history.state,'',location.pathname+location.search);}
 return localStorage.getItem(VIEWER_KEY+code)||'';
}
