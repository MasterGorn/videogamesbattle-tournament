import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const logo=readFileSync(join(process.cwd(),'public/assets/vgb-logo-horizontal-sombre.svg')).toString('base64');
const ttl=12*3600;
const attempts=new Map();
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function loginPage(target,error=''){
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accès privé · Video Games Battle</title><meta name="robots" content="noindex,nofollow,noarchive">
<style>
*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100vh;min-height:100svh;background:radial-gradient(ellipse at 50% 24%,#2b3741,transparent 58%),#171c21;color:#ffffff;font:16px/1.5 system-ui,sans-serif}
main{width:min(90vw,410px);margin:3rem auto}img{display:block;width:67%;margin:0 auto 2.4rem}
form{padding:clamp(22px,6vw,36px);background:#20272e;border:1px solid #414c56;border-radius:20px;box-shadow:0 24px 70px #06090f45}
h1{font-size:clamp(26px,7vw,32px);line-height:1.15;letter-spacing:-.04em;margin:0 0 1.65rem;display:flex;align-items:center;gap:12px}
svg{color:#ff733d;width:24px}label{color:#d6dfe7;font-size:14px;font-weight:600}
input,button{display:block;width:100%;border-radius:9px;min-height:50px;padding:12px 14px;font:inherit}
input{margin:7px 0 16px;background:#10161b;color:inherit;border:1px solid #52606e}button{background:#ff733d;color:#14171b;font-weight:750;border:none;cursor:pointer}
button:hover{background:#ff895e}button:focus-visible,input:focus-visible{outline:2px solid #ff7b37;outline-offset:3px}
p{color:#ffb297;margin:0 0 16px;font-size:14px}
</style></head><body><main>
<img alt="Video Games Battle" width="1256" style="height:auto" src="data:image/svg+xml;base64,${logo}">
<form method="post" action="/_access"><h1><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"/></svg>Accès privé</h1>
<input type="hidden" name="next" value="${escape(target)}">
<label for="password">Mot de passe</label><input id="password" type="password" name="password" autocomplete="current-password" maxlength="160" required>
${error?'<p role="alert">'+escape(error)+'</p>':''}<button>Entrer dans l’arène &nbsp; →</button></form></main></body></html>`;
}
export function privateHeaders(res) {
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive, nosnippet');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'");
}
export function sendJson(res,status,data){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
}
function safeNext(value){
  if(typeof value!=='string'||value.length>1500||!/^\/(?![\/\\])/.test(value)||/[\s\\]/.test(value))return '/';
  const u=URL.parse(value,'https://local.invalid');
  return u?.origin==='https://local.invalid'&&!u.pathname.startsWith('//')&&u.pathname!=='/_access'?u.pathname+u.search:'/';
}
export async function readBody(req,format='application/json'){
  if(req.headers['content-type']?.split(';')[0].trim()!==format)throw Object.assign(new Error('Format incorrect.'),{status:415});
  const max=16384;
  if(Number(req.headers['content-length'])>max)throw Object.assign(new Error('Requête trop longue.'),{status:413});
  // Vercel may have parsed the body before invoking the Node handler.
  if(req.body && typeof req.body==='object'&&!Buffer.isBuffer(req.body)){
    if(Buffer.byteLength(JSON.stringify(req.body))>max)throw Object.assign(new Error('Requête trop longue.'),{status:413});
    return req.body;
  }
  let raw=req.body;
  if(raw===undefined){
    const parts=[];let size=0;
    for await(const part of req){
      size+=part.length;
      if(size>max)throw Object.assign(new Error('Requête trop longue.'),{status:413});
      parts.push(Buffer.from(part));
    }
    raw=Buffer.concat(parts);
  }
  try{
    if(format==='application/x-www-form-urlencoded')return Object.fromEntries(new URLSearchParams(raw.toString()));
    return JSON.parse(raw.toString())||{};
  }catch{throw Object.assign(new Error('Requête incorrecte.'),{status:400});}
}

export function validAccessKey(key){
  return typeof key==='string'&&/^[a-f0-9]{64}$/.test(key);
}
export function clearAccess(res,secure){
  res.setHeader('Set-Cookie',cookie('',0,secure));
}
const cookieName=secure=>secure?'__Host-vgb_access':'vgb_access';
const cookie=(value,age,secure)=>cookieName(secure)+'='+value+'; Path=/; Max-Age='+age+'; HttpOnly; SameSite=Lax'+(secure?'; Secure':'');
function throttled(ip,now){
  if(attempts.size>5000)for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
  let entry=attempts.get(ip);
  if(!entry||entry.until<=now){
    if(attempts.size>5000)return true;
    entry={until:now+10*60*1000,count:0};
    attempts.set(ip,entry);
  }
  return ++entry.count>10;
}

// All content, including the API, must pass through this gate. No client-side secret.
export async function authorize(req,res,url,{key,origin,ip,secure=true}){
  privateHeaders(res);
  if(!validAccessKey(key))return sendJson(res,503,{error:'Accès privé indisponible.'});
  const sign=value=>createHmac('sha256',Buffer.from(key,'hex')).update('vgb-access-v1:'+origin+':'+value).digest('hex');
  const now=Date.now();
  function show(status,target,error){
    res.writeHead(status,{'Content-Type':'text/html; charset=utf-8'});
    res.end(req.method==='HEAD'?undefined:loginPage(safeNext(target),error));
  }
  if(req.method==='POST'&&(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'))
    return sendJson(res,403,{error:'Origine refusée.'});
  if(url.pathname==='/_access'&&req.method==='POST'){
    if(throttled(origin+'|'+ip,now))return show(429,'/','Trop de tentatives. Réessaie dans dix minutes.');
    const {password,next}=await readBody(req,'application/x-www-form-urlencoded');
    const digest=createHash('sha256').update(typeof password==='string'?password:'').digest();
    if(!timingSafeEqual(digest,Buffer.from(key,'hex')))return show(401,next,'Mot de passe incorrect.');
    attempts.delete(origin+'|'+ip);
    const value=randomBytes(16).toString('hex')+'.'+(now+ttl*1000);
    res.writeHead(303,{'Set-Cookie':cookie(value+'.'+sign(value),ttl,secure),Location:safeNext(next)});
    res.end();return;
  }
  const prefix=cookieName(secure)+'=';
  const raw=req.headers.cookie?.split(';').map(c=>c.trim()).find(c=>c.startsWith(prefix))?.slice(prefix.length);
  const parts=/^([a-f0-9]{32})\.(\d{13})\.([a-f0-9]{64})$/.exec(raw);
  if(parts&&Number(parts[2])>now&&timingSafeEqual(Buffer.from(parts[3],'hex'),Buffer.from(sign(parts[1]+'.'+parts[2]),'hex')))return parts[1];
  if(['GET','HEAD'].includes(req.method)&&/^\/(?:|poules|tableau|jeux|propositions|profil|admin|regles|duel\/[^/]+)\/?$/.test(url.pathname))
    return show(401,url.pathname+url.search);
  sendJson(res,401,{code:'access_required',error:'Accès privé.'});
}
