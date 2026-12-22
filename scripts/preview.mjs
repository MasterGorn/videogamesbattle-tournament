import {createServer} from 'node:http';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {createPreview} from '../src/preview.mjs';
const dir=resolve('runtime/private-preview');
mkdirSync(dir,{recursive:true});
const password=randomBytes(18).toString('base64url');
const key=createHash('sha256').update(password).digest('hex');
const store=(_write,run)=>run(resolve(dir,'tournament.sqlite'));
const port=Number(process.env.PORT)||3100;
createServer(createPreview({key,store,secure:false})).listen(port,'127.0.0.1',()=>{
  console.log('Aperçu local · http://127.0.0.1:'+port+' · Mot de passe temporaire : '+password);
});
