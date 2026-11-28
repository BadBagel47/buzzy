// #408 G2: the pages for the Worker (wrangler.jsonc "assets"): the same pages as Firebase Hosting, talking to the
// room server at their own address, with the security headers Firebase Hosting set (firebase.pilot.json) in _headers.
import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const out='dist-worker';
const env={...process.env,VITE_BUZZY_TARGET:'pilot',VITE_BUZZY_ROOMS_URL:'same-origin',BUZZY_OUT_DIR:out};
for(const args of [['scripts/build-pages.mjs'],['node_modules/vite/bin/vite.js','build','--mode','pilot']]){
 const result=spawnSync(process.execPath,args,{env,stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);
}
const csp=["default-src 'self'","script-src 'self' 'unsafe-inline'","style-src 'self' 'unsafe-inline'","img-src 'self' https: data:","font-src 'self'","connect-src 'self' https://api.anthropic.com","frame-ancestors 'none'","base-uri 'self'","object-src 'none'","form-action 'self'"].join('; ');
writeFileSync(`${out}/_headers`,`/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: ${csp}

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`);
console.log(`Built ${out} for the Worker`);
