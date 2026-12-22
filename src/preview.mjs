// Password-protected rehearsal on the production domain. No real accounts or public ballots.
import {readFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {join,resolve,sep,extname} from 'node:path';
import {createTournament} from './tournament.mjs';
import {authorize,clearAccess,readBody,sendJson} from './access.mjs';

const root=process.cwd();
const webRoot=join(root,'public');
const games=JSON.parse(readFileSync(join(root,'data/games.json'),'utf8'));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2'};
const pages=/^\/(?:|poules|tableau|jeux|propositions|profil|regles|duel\/[\w-]+)\/?$/;
const missing=()=>Object.assign(new Error('Page introuvable.'),{status:404});
const routes=new Set(['GET /api/state','GET /api/account/export','POST /api/nominations','POST /api/nominations/support','POST /api/vote']);
async function file(req,res,pathname,origin){
  const filename=pages.test(pathname)?'/index.html':decodeURIComponent(pathname);
  const target=resolve(webRoot,'.'+filename);
  const type=mime[extname(target)];
  if(!type||!target.startsWith(webRoot+sep)||filename.includes('\0'))throw missing();
  let bytes=await readFile(target).catch(()=>{throw missing();});
  if(target===join(webRoot,'index.html')){
    bytes=Buffer.from(bytes.toString().replaceAll('__PAGE_TITLE__','Video Games Battle · Accès privé')
      .replaceAll('__OG_URL__',origin+'/').replaceAll('__OG_IMAGE__',origin+'/assets/social.png'));
  }
  res.writeHead(200,{'Content-Type':type});
  res.end(req.method==='HEAD'?undefined:bytes);
}

function processApi(path,route,userId,body){
  const t=createTournament({path,games,community:true});
  try{
    if(route.startsWith('POST ')){
      t.db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?)').run(userId,userId+'@test.invalid',Date.now());
      if(route==='POST /api/vote')t.vote(userId,String(body.matchId||''),String(body.gameId||''));
      else if(route==='POST /api/nominations')t.nominate(userId,body);
      else t.supportNomination(userId,String(body.id||''),body.support);
    }
    if(route==='GET /api/account/export'){
      return {votes:t.state(userId).myVotes,
        nominations:t.db.prepare('SELECT id,title,platform,year FROM nominations WHERE user_id=?').all(userId),
        nominationVotes:t.db.prepare('SELECT nomination_id FROM nomination_votes WHERE user_id=?').all(userId)};
    }
    const selection={games:t.games,nominations:t.nominationState(userId)};
    if(route.startsWith('POST /api/nominations'))return selection;
    return {...t.state(userId),...selection,ok:true,privatePreview:true,user:{email:'Testeur'},
      development:false,turnstileSiteKey:null,contact:null,catalogueDate:'2026-11-11',sponsors:{},ads:{}};
  }finally{t.close();}
}

export function createPreview({store,secure=true,key=process.env.VGB_ACCESS_KEY}){
  return async function handler(req,res){
    try{
      const host=req.headers.host;
      if(!/^[a-z0-9.-]+(?::\d+)?$/i.test(host||''))return sendJson(res,400,{error:'Hôte incorrect.'});
      const origin=(secure?'https://':'http://')+host;
      const url=new URL(req.url,origin);
      // Rewrites can expose the original request URI, or the handler URI with the capture.
      if(['/api','/api/','/api/index','/api/index.js'].includes(url.pathname)&&url.searchParams.has('vgb_path')){
        url.pathname='/'+url.searchParams.get('vgb_path').replace(/^\/+/, '');
      }
      url.searchParams.delete('vgb_path');
      if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
      const ip=process.env.VERCEL?req.headers['x-real-ip']:req.socket.remoteAddress;
      const userId=await authorize(req,res,url,{key,origin,ip,secure});
      if(!userId)return;
      const route=req.method+' '+url.pathname;
      if(route==='POST /api/auth/logout'){
        clearAccess(res,secure);
        return sendJson(res,200,{ok:true});
      }
      if(!url.pathname.startsWith('/api/')){
        if(!['GET','HEAD'].includes(req.method))throw missing();
        return await file(req,res,url.pathname,origin);
      }
      if(!routes.has(route))throw missing();
      const write=req.method==='POST';
      const body=write?await readBody(req):null;
      const result=await store(write,path=>processApi(path,route,userId,body));
      if(route==='GET /api/account/export')res.setHeader('Content-Disposition','attachment; filename="mes-tests-vgb.json"');
      sendJson(res,200,result);
    }catch(error){
      if(res.headersSent)return;
      const status=error.status||500;
      sendJson(res,status,{code:error.status?error.code:undefined,error:error.status?error.message:'Aperçu indisponible.'});
    }
  };
}
