import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import worker from '../worker/index.js';
const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../drizzle/0000_rooms.sql',import.meta.url),'utf8'));
const DB={prepare(q){return {bind(...args){return {first:async()=>sql.prepare(q).get(...args),run:async()=>({meta:{changes:sql.prepare(q).run(...args).changes}})}}}}};
const port=Number(process.env.PORT||3000);
createServer(async(res,reply)=>{try{const buf=[];for await(const c of res)buf.push(c);const request=new Request('http://localhost:'+port+res.url,{method:res.method,headers:res.headers,body:['GET','HEAD'].includes(res.method)?undefined:Buffer.concat(buf)});const result=await worker.fetch(request,{DB});reply.writeHead(result.status,Object.fromEntries(result.headers));reply.end(Buffer.from(await result.arrayBuffer()))}catch(e){reply.writeHead(500);reply.end('Error')}}).listen(port,'0.0.0.0',()=>console.log('Preview on '+port));
