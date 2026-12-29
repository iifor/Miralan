// Run from the repository root. Optional arguments are an output base
// (public/models) and the creature keys or families to rebuild.
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {save} from '../miralan-herd/write.mjs';
import {clocks} from './roster.mjs';
import {makeBlob} from './blob.mjs';

const makers={blob:makeBlob};
const [folder=fileURLToPath(new URL('../../public/models',import.meta.url)),...requested]=process.argv.slice(2);
const names=Object.keys(clocks);
for(const id of requested){
 if(!names.includes(id)&&!(id in makers))throw Error('Unknown creature or family: '+id);
}
for(const key of names){
 const group=key.includes('/')?key.split('/')[0]:'ink';
 if(requested.length&&!requested.includes(key)&&!requested.includes(group))continue;
 const make=makers[group];
 if(!make){if(!requested.length)continue;throw Error('Missing maker for '+group)}
 const b=make(key);
 const dir=join(folder,group==='ink'?'quaternius':'wild/'+group);
 if(group==='ink')b.id='ink-'+key;
 if(!b.clips.length)throw Error('No clips '+key);
 save(dir,b,{Coat:b.g},b.clips);
}
