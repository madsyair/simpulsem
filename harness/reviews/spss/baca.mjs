import {readFileSync} from 'node:fs'; import {readSpss} from '../../../app/js/readers/spss.js';
const out={}; for(const f of process.argv.slice(2)){try{const r=await readSpss(new Uint8Array(readFileSync(f)));out[f]=Object.fromEntries(r.columns.map(c=>[c.name,{t:c.type,v:c.values.slice(0,3000),m:c.missing??[],l:c.label??''}]));out[f].__=r.unknownPage}catch(e){out[f]={ERR:e.message}}}
process.stdout.write(JSON.stringify(out));
