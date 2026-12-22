import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {copyFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createPreview} from '../src/preview.mjs';

const binary=process.env.PHP_BIN||'php';
const php=/[\\/]/.test(binary)?resolve(binary):binary;
const probe=spawnSync(php,['-r','exit(PHP_VERSION_ID>=80100 && extension_loaded("pdo_sqlite") && extension_loaded("mbstring") ? 0 : 77);']);
const skip=probe.error?.code==='ENOENT'||probe.status===77 ? 'PHP 8.1+ avec pdo_sqlite et mbstring requis' : false;

// A fresh PHP process per call also checks that the SQLite state survives requests.
const bridge=`
require 'tournament.php';
[$route,$user,$body]=json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR);
try {
  $data=vgb_api(__DIR__.'/php.sqlite',$route,$user,$body);
  echo json_encode([200,$data],JSON_THROW_ON_ERROR);
} catch (RuntimeException $error) {
  echo json_encode([$error->getCode(),$error->getMessage()],JSON_THROW_ON_ERROR);
}`;
function phpApi(dir){
  const users=[randomBytes(16).toString('hex'),randomBytes(16).toString('hex')];
  return (route,body,user)=>{
    const result=spawnSync(php,['-r',bridge],{
      cwd:dir,encoding:'utf8',input:JSON.stringify([route,users[user],body]),
      maxBuffer:4*1024*1024,timeout:15000
    });
    if(result.error)throw result.error;
    assert.equal(result.status,0,result.stderr||result.stdout.slice(0,500));
    return JSON.parse(result.stdout);
  };
}

// Exercise the real Node preview including its response formatting.
async function nodeApi(server){
  const origin='http://127.0.0.1:'+server.address().port;
  const cookies=[];
  for(let i=0;i<2;i++){
    const response=await fetch(origin+'/_access',{method:'POST',headers:{origin},
      body:new URLSearchParams({password}),redirect:'manual'});
    assert.equal(response.status,303);
    cookies.push(response.headers.get('set-cookie').split(';')[0]);
  }
  return async(route,body,user)=>{
    const [method,path]=route.split(' ');
    const response=await fetch(origin+path,{method,headers:{cookie:cookies[user],origin,'Content-Type':'application/json'},
      body:method==='POST'?JSON.stringify(body):undefined});
    const data=await response.json();
    return [response.status,response.ok?data:data.code||data.error];
  };
}
const password=randomBytes(20).toString('hex');

// Fill the two isolated test databases just below the production threshold.
function addSupporters(path,ids){
  const db=new DatabaseSync(path);
  try{
    const add=db.prepare('INSERT INTO users(id,email,created_at) VALUES(?,?,0)');
    const support=db.prepare('INSERT INTO nomination_votes(user_id,nomination_id) VALUES(?,?)');
    db.exec('BEGIN');
    for(let i=0;i<2499;i++){
      const id='fixture-'+i;
      add.run(id,id+'@example.invalid');
      for(const game of ids)support.run(id,game);
    }
    db.exec('COMMIT');
  }finally{db.close();}
}

// Only generated IDs, absolute timestamps and unordered export rows may differ.
function comparable(data,ids){
  const aliases=new Map([...ids].map(([title,id])=>[id,'nominee:'+title]));
  const result=JSON.parse(JSON.stringify(data,(key,value)=>{
    if((key==='openedAt'||key==='startedAt')&&value!==null){
      assert.ok(Number.isSafeInteger(value)&&value>1e12);
      return 'timestamp';
    }
    return aliases.get(value)??value;
  }));
  if(result.nominationVotes){
    result.nominationVotes.sort((a,b)=>a.nomination_id.localeCompare(b.nomination_id));
    result.nominations.sort((a,b)=>a.id.localeCompare(b.id));
  }
  return result;
}

test('OVH et Node partagent les mêmes poules, bulletins, trois soutiens et trois places GOTY',{skip},async t=>{
  if(probe.error)throw probe.error;
  assert.equal(probe.status,0,probe.stderr.toString());
  const dir=await mkdtemp(join(tmpdir(),'vgb-ovh-'));
  const server=createServer(createPreview({secure:false,key:createHash('sha256').update(password).digest('hex'),
    store:(_,run)=>run(join(dir,'node.sqlite'))}));
  t.after(async()=>{
    if(server.listening)await new Promise(resolve=>server.close(resolve));
    await rm(dir,{recursive:true,force:true});
  });
  await mkdir(join(dir,'data'));
  await copyFile(new URL('../data/games.json',import.meta.url),join(dir,'data/games.json'));
  await copyFile(new URL('../tournament.php',import.meta.url),join(dir,'tournament.php'));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const engines=[
    {api:await nodeApi(server),ids:new Map(),path:join(dir,'node.sqlite')},
    {api:phpApi(dir),ids:new Map(),path:join(dir,'php.sqlite')}
  ];
  async function check(route,body={},user=0,status=200){
    const results=[];
    for(const {api,ids} of engines){
      const params=body.id?{...body,id:ids.get(body.id)??body.id}:body;
      const [actual,data]=await api(route,params,user);
      assert.equal(actual,status,route+' — '+String(data).slice(0,160));
      if(route==='POST /api/nominations'&&status===200){
        const id=data.nominations.candidates.find(game=>game.title===body.title)?.id;
        assert.ok(id);
        ids.set(body.title,id);
      }
      if (data?.matches) {
        if (data.officialVotes) { assert.equal(data.user.email,'Participant'); delete data.officialVotes; }
        else { assert.equal(data.privatePreview,true); delete data.privatePreview; }
        delete data.user;
      }
      results.push(comparable(data,ids));
    }
    assert.deepEqual(results[1],results[0],route);
    return results[0];
  }
  const state='GET /api/state',vote='POST /api/vote',nominate='POST /api/nominations',account='GET /api/account/export';
  const support=(id,value=true,user=0,status=200)=>check('POST /api/nominations/support',{id,support:value},user,status);
  await check('GET /api/admin/state',{},0,404);
  await check('POST /api/admin/goty',{},0,404);
  const initial=await check(state);
  assert.equal(initial.games.length,250);
  assert.equal(initial.stats.open,854);
  assert.equal(initial.matches.length,896);
  assert.equal(initial.nominations.slots,3);
  assert.deepEqual(initial.nominations.goty,[2027,2028,2029].map((awardYear,i)=>({awardYear,seed:254+i,gameId:null})));
  const duel=initial.matches.find(m=>m.status==='open');
  const waiting=initial.matches.find(m=>m.status==='pending');
  await check(vote,{matchId:waiting.id,gameId:waiting.gameA},0,409);
  await check(vote,{matchId:duel.id,gameId:'absent'},0,400);
  const ballot={matchId:duel.id,gameId:duel.gameA};
  const voted=await check(vote,ballot);
  assert.equal(voted.myVotes[duel.id],duel.gameA);
  await check(vote,ballot,0,409);
  const stranger=await check(state,{},1);
  assert.deepEqual(stranger.myVotes,{});
  assert.equal(stranger.matches.find(m=>m.id===duel.id).votesA,null);
  await check(vote,{matchId:duel.id,gameId:duel.gameB},1);
  const entry=title=>({title,platform:'PC',year:'2001'});
  await check(nominate,entry(initial.games[0].aliases.at(-1)),0,409);
  await check(nominate,entry(' '),0,400);
  const titles=['Alpha','Bravo','Charlie','Delta'].map(word=>'Sélection '+word);
  for(const title of titles)await check(nominate,entry(title));
  await check(nominate,entry('SELECTION alpha (2001)'),0,409);
  await support('missing',true,1,404);
  await support(titles[0],'true',1,400);
  for(const title of titles.slice(0,3))await support(title);
  await support(titles[0]); // Repeating the same support is idempotent.
  assert.equal(await support(titles[3],true,0,409),'nomination_limit');
  await support(titles[2],false);
  await support(titles[3]);
  const winners=[titles[3],titles[0],titles[1]];
  assert.equal((await check(account)).nominationVotes.length,3);
  await check(account,{},1);
  for(const {path,ids} of engines)addSupporters(path,winners.map(title=>ids.get(title)));
  const boundary=await check(state);
  assert.equal(boundary.nominations.candidates[0].votes,2500);
  assert.deepEqual(boundary.nominations.selected,[]);
  for(const [index,title] of winners.entries()){
    await support(title,true,1);
    const progress=await check(state);
    assert.equal(progress.stats.open,854+7*(index+1));
    assert.equal(progress.games.at(-1).seed,251+index);
    assert.equal(progress.games.at(-1).title,title);
    assert.equal(progress.myVotes[duel.id],duel.gameA);
    if(index===0)assert.equal(await support(title,false,0,409),'nomination_selected');
  }
  assert.equal(await support(titles[2],true,1,409),'nominations_closed');
  assert.equal(await check(nominate,entry('Fermé'),0,409),'nominations_closed');
  const final=await check(state);
  assert.equal(final.games.length,253);
  assert.equal(final.matches.filter(m=>m.status==='pending').length,21);
  assert.deepEqual(final.nominations.goty,initial.nominations.goty);
});
