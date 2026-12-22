import {mkdtemp,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import * as blob from '@vercel/blob';

// Only for private acceptance testing. Never use whole-file transfers for live voting.
const maxBytes=16*1024*1024;
const signature=Buffer.from('SQLite format 3\0');
function storageError(conflict=false) {
  return Object.assign(new Error(conflict
    ? 'Une autre modification vient d’être enregistrée. Actualise la page puis réessaie.'
    : 'Le stockage de la recette est temporairement indisponible.'),{
    status:conflict?409:503,code:conflict?'preview_conflict':'preview_unavailable'
  });
}
function storeKey() {
  const env=process.env.VERCEL_ENV;
  const scope=env==='production'||env==='preview'?env:'development';
  return 'vgb/private-preview/v1/'+scope+'/tournament.sqlite';
}
function checkSnapshot(bytes) {
  if(bytes.length<512||bytes.length>maxBytes||!bytes.subarray(0,16).equals(signature))throw storageError();
  const pageSize=bytes.readUInt16BE(16)===1?65536:bytes.readUInt16BE(16);
  if(bytes.readUInt32BE(28)*pageSize!==bytes.length)throw storageError();
}
async function load(client,key,path) {
  const result=await client.get(key,{access:'private',useCache:false,abortSignal:AbortSignal.timeout(15000)});
  // The SDK returns null only for a missing object. A bad or failed read must never initialize an empty DB.
  if(result===null)return null;
  const {etag,size}=result.blob;
  if(result.statusCode!==200||typeof etag!=='string'||!etag.trim()||etag.trim()==='*'||size>maxBytes){
    await result.stream?.cancel();
    throw storageError();
  }
  let length=0;
  const chunks=[];
  for await(const chunk of result.stream){
    length+=chunk.byteLength;
    if(length>maxBytes)throw storageError();
    chunks.push(chunk);
  }
  if(size&&size!==length)throw storageError();
  const bytes=Buffer.concat(chunks,length);
  checkSnapshot(bytes);
  await writeFile(path,bytes,{mode:0o600,flag:'wx'});
  return etag;
}
async function save(client,key,path,etag) {
  // Closing the final SQLite handle checkpoints WAL. Do not upload a partial transaction.
  const wal=await stat(path+'-wal').catch(e=>{if(e.code!=='ENOENT')throw e;});
  if(wal?.size||(await stat(path)).size>maxBytes)throw storageError();
  const bytes=await readFile(path);
  checkSnapshot(bytes);
  try {
    await client.put(key,bytes,{
      access:'private',addRandomSuffix:false,contentType:'application/octet-stream',
      abortSignal:AbortSignal.timeout(15000),
      ...(etag===null?{allowOverwrite:false}:{allowOverwrite:true,ifMatch:etag})
    });
  } catch(error) {
    const conflict=error instanceof blob.BlobPreconditionFailedError||
      (etag===null&&/already exists/i.test(error?.message));
    throw storageError(conflict);
  }
}

// run opens and closes its own SQLite handle. Return its response only after the conditional put.
export async function withPreviewStore(write,run,client=blob) {
  const key=storeKey();
  let dir,running=false;
  try {
    dir=await mkdtemp(join(tmpdir(),'vgb-preview-'));
    const path=join(dir,'tournament.sqlite');
    const etag=await load(client,key,path);
    running=true;
    const response=await run(path);
    running=false;
    if(write)await save(client,key,path,etag);
    return response;
  } catch(error) {
    if(error?.code==='preview_conflict'||(running&&error?.status>=400&&error.status<500))throw error;
    throw storageError();
  } finally {
    if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>{throw storageError();});
  }
}
