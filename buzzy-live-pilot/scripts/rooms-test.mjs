// #408 G3: runs a command with Buzzy's room server running locally (wrangler dev, wrangler.local.jsonc),
// as the Firebase emulators did before. Usage: node scripts/rooms-test.mjs "<command>"
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const command=process.argv.slice(2).join(' ');if(!command)throw new Error('Give the command to run.');
const store=mkdtempSync(path.join(tmpdir(),'buzzy-rooms-'));
const server=spawn(process.execPath,[path.join(root,'node_modules/wrangler/bin/wrangler.js'),'dev','--config','wrangler.local.jsonc','--port','8787','--ip','127.0.0.1','--persist-to',store],{cwd:root,stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let log='';server.stdout.on('data',d=>log+=d);server.stderr.on('data',d=>log+=d);
const stop=()=>{server.kill('SIGTERM');try{rmSync(store,{recursive:true,force:true});}catch{}};
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stop();process.exit(1);});
let ready=false;
for(let i=0;i<240&&!ready;i++){try{ready=(await fetch('http://127.0.0.1:8787/rooms')).ok;}catch{}if(!ready){if(server.exitCode!==null)break;await new Promise(r=>setTimeout(r,500));}}
if(!ready){stop();console.error(`The local room server did not start:\n${log.slice(-3000)}`);process.exit(1);}
const child=spawn(command,{cwd:root,stdio:'inherit',shell:true});
child.on('exit',code=>{stop();process.exitCode=code??1;});
