import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {existsSync} from 'node:fs';
import {dirname} from 'node:path';
import {BlobError,BlobPreconditionFailedError} from '@vercel/blob';
import {withPreviewStore} from '../src/preview-store.mjs';

function mockStore(){
  const data=new Map(),reads=[],writes=[];
  return {
    reads,writes,
    async get(key,options){
      reads.push({key,options});
      const current=data.get(key);
      if(!current)return null;
      const {etag,bytes}=current;
      return {statusCode:200,blob:{etag,size:bytes.length},stream:new Response(bytes).body};
    },
    async put(key,bytes,options){
      writes.push({key,options});
      if(!options.allowOverwrite&&data.has(key))throw new BlobError('File already exists');
      if(options.ifMatch&&data.get(key)?.etag!==options.ifMatch)throw new BlobPreconditionFailedError();
      const etag='"v'+writes.length+'"';
      data.set(key,{etag,bytes:Buffer.from(bytes)});
      return {etag,pathname:key};
    }
  };
}
function counter(path,increment=0){
  const db=new DatabaseSync(path);
  try{
    db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS counter(value INTEGER)');
    if(increment)db.prepare('INSERT INTO counter VALUES(?)').run(increment);
    return db.prepare('SELECT COALESCE(SUM(value),0) total FROM counter').get().total;
  }finally{db.close();}
}

test('recette privée : création, lecture cohérente, sauvegarde sous condition et nettoyage',async()=>{
  const client=mockStore();
  const dirs=[];
  const request=increment=>withPreviewStore(increment>0,path=>{
    dirs.push(dirname(path));
    return counter(path,increment);
  },client);
  assert.equal(await request(0),0);
  assert.equal(await request(1),1);
  assert.equal(await request(0),1);
  assert.equal(await request(2),3);
  assert.equal(await request(0),3);
  assert.equal(client.writes.length,2);
  assert.equal(client.writes[0].options.allowOverwrite,false);
  assert.equal(client.writes[0].options.ifMatch,undefined);
  assert.equal(client.writes[1].options.allowOverwrite,true);
  assert.equal(client.writes[1].options.ifMatch,'"v1"');
  assert.ok(client.writes.every(x=>x.options.access==='private'&&x.options.addRandomSuffix===false));
  assert.ok(client.reads.every(x=>x.options.access==='private'&&x.options.useCache===false));
  assert.equal(new Set(dirs).size,5);
  assert.ok(dirs.every(dir=>!existsSync(dir)));
});

for(const initial of [0,1])test('recette privée : conflit sans écrasement en '+(initial?'mise à jour':'création'),async()=>{
  const client=mockStore();
  if(initial)await withPreviewStore(true,path=>counter(path,initial),client);
  let dir;
  await assert.rejects(withPreviewStore(true,async path=>{
    dir=dirname(path);
    const stale=counter(path,5);
    await withPreviewStore(true,other=>counter(other,2),client);
    return stale;
  },client),{status:409,code:'preview_conflict'});
  assert.equal(existsSync(dir),false);
  assert.equal(await withPreviewStore(false,counter,client),initial+2);
});

test('recette privée : lectures en erreur, incomplètes ou ambiguës sans réinitialisation',async()=>{
  const client=mockStore();
  let called=false;
  for(const get of [
    async()=>{throw Object.assign(new Error('private provider details'),{status:403});},
    async()=>undefined,
    async()=>({statusCode:304,stream:null,blob:{etag:'"v1"'}}),
    async()=>({statusCode:200,stream:new Response('abc').body,blob:{etag:''}}),
    async()=>({statusCode:200,stream:new Response('').body,blob:{etag:'"v1"'}}),
    async()=>({statusCode:200,stream:new Response('abc').body,blob:{etag:'"v1"',size:5000}}),
    async()=>({statusCode:200,stream:new Response(Buffer.alloc(1024)).body,blob:{etag:'"v1"',size:1024}})
  ]){
    await assert.rejects(withPreviewStore(true,()=>{called=true;},{...client,get}),
      {status:503,code:'preview_unavailable'});
  }
  assert.equal(called,false);
  assert.equal(client.writes.length,0);
});

test('recette privée : aucun succès si la sauvegarde échoue, aucune écriture si le traitement échoue',async()=>{
  const client=mockStore();
  let dir;
  await assert.rejects(withPreviewStore(true,path=>{
    dir=dirname(path);
    return counter(path,1);
  },{...client,async put(){throw new Error('offline');}}),{status:503});
  assert.equal(existsSync(dir),false);
  await assert.rejects(withPreviewStore(true,path=>{
    dir=dirname(path);
    counter(path,2);
    throw Object.assign(new Error('Duel fermé'),{status:409});
  },client),{status:409,message:'Duel fermé'});
  assert.equal(existsSync(dir),false);
  assert.equal(client.writes.length,0);
});

test('recette privée : les déploiements de production et de prévisualisation sont isolés',async ctx=>{
  const original=process.env.VERCEL_ENV;
  ctx.after(()=>{
    if(original===undefined)delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV=original;
  });
  const client=mockStore();
  process.env.VERCEL_ENV='production';
  assert.equal(await withPreviewStore(true,path=>counter(path,7),client),7);
  process.env.VERCEL_ENV='preview';
  assert.equal(await withPreviewStore(true,path=>counter(path,2),client),2);
  assert.notEqual(client.writes[0].key,client.writes[1].key);
  process.env.VERCEL_ENV='production';
  assert.equal(await withPreviewStore(false,counter,client),7);
});
