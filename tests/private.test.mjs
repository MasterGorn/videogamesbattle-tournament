import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPreview} from '../src/preview.mjs';

const password=randomBytes(18).toString('base64url');
const hash=createHash('sha256').update(password).digest('hex');
async function serverFixture(t,key=hash){
  const dir=await mkdtemp(join(tmpdir(),'vgb-test-'));
  const server=createServer(createPreview({key,store:(_,run)=>run(join(dir,'test.sqlite'))}));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async()=>{server.close();await once(server,'close');await rm(dir,{recursive:true,force:true});});
  const base='http://127.0.0.1:'+server.address().port;
  const origin=base.replace('http:','https:');
  const get=(route,cookie='',options={})=>fetch(base+route,{headers:{cookie},redirect:'manual',...options});
  const post=(route,cookie,body,from=origin)=>get(route,cookie,{method:'POST',headers:{cookie,origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const login=(value=password,next='/',from=origin)=>get('/_access','',{method:'POST',headers:{origin:from},body:new URLSearchParams({password:value,next})});
  return {get,post,login};
}

test('accès privé : échec fermé si la clé manque',async t=>{
  const {get,login}=await serverFixture(t,'');
  assert.equal((await get('/')).status,503);
  assert.equal((await login()).status,503);
});
test('accès privé : pages, métadonnées, ressources et API sont protégées',async t=>{
  const {get,login,post}=await serverFixture(t);
  for(const path of ['/','/duel/P01-1','/propositions','/app.js','/assets/icon.png','/covers/astro-bot.webp','/index.html','/api/state','/api/index?vgb_path=api%2Fstate','/api/admin/state','/admin','/manifest.webmanifest','/health']){
    const r=await get(path);
    assert.equal(r.status,401,path);
    assert.match(r.headers.get('cache-control'),/no-store/);
    assert.match(r.headers.get('x-robots-tag'),/noindex/);
    const text=await r.text();
    assert.doesNotMatch(text,/Metacritic|<script|nominationVotes|votesA/);
    assert.ok(!text.includes(hash));
    if(path==='/')assert.match(text,/type="password"/);
  }
  assert.equal((await get('/app.js','',{method:'HEAD'})).status,401);
  assert.equal((await post('/api/vote','',{})).status,401);
  assert.equal((await login('wrong')).status,401);
  assert.equal((await login(password,'/','https://outside.invalid')).status,403);
  for(const next of ['//example.com','/\\example.com','https://example.com','/..//example.com']){
    assert.equal((await login(password,next)).headers.get('location'),'/');
  }
  for(let i=0;i<10;i++)assert.equal((await login('wrong')).status,401);
  assert.equal((await login('wrong')).status,429);
});
test('accès privé : cookie signé, liens directs, session de test et déconnexion',async t=>{
  const {get,login,post}=await serverFixture(t);
  const auth=await login(password,'/propositions');
  assert.equal(auth.status,303);
  assert.equal(auth.headers.get('location'),'/propositions');
  const header=auth.headers.get('set-cookie');
  assert.match(header,/^__Host-vgb_access=.*HttpOnly; SameSite=Lax; Secure/);
  const cookie=header.split(';')[0];
  assert.equal((await get('/',cookie+'x')).status,401);
  assert.equal((await get('/',cookie.replace(/=./,'=x'))).status,401);
  for(const path of ['/','/poules','/app.js','/covers/astro-bot.webp','/api/index?vgb_path=propositions']){
    const r=await get(path,cookie);
    assert.equal(r.status,200,path);
    assert.match(r.headers.get('cache-control'),/no-store/);
  }
  for(const path of ['/.env','/data/games.json','/src/access.mjs','/api/admin/state','/admin','/api/%2e%2e%2fsrc/server.mjs']){
    assert.equal((await get(path,cookie)).status,404);
  }
  const state=await (await get('/api/index?vgb_path=api%2Fstate',cookie)).json();
  assert.equal(state.privatePreview,true);
  assert.equal(state.nominations.slots,3);
  assert.equal(state.stats.open,854);
  const m=state.matches.find(m=>m.status==='open');
  const ballot={matchId:m.id,gameId:m.gameA};
  assert.equal((await post('/api/vote',cookie,ballot,'https://outside.invalid')).status,403);
  assert.equal((await post('/api/vote',cookie,ballot)).status,200);
  assert.equal((await post('/api/vote',cookie,ballot)).status,409);
  assert.equal((await (await get('/api/state',cookie)).json()).myVotes[m.id],m.gameA);
  const other=(await login()).headers.get('set-cookie').split(';')[0];
  assert.deepEqual((await (await get('/api/state',other)).json()).myVotes,{});
  assert.equal((await post('/api/nominations',cookie,{title:'Test fixture',year:1999,platform:'PC'})).status,200);
  const id=(await (await get('/api/state',other)).json()).nominations.candidates[0].id;
  assert.equal((await post('/api/nominations/support',other,{id,support:true})).status,200);
  const logout=await post('/api/auth/logout',cookie,{});
  assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
});
