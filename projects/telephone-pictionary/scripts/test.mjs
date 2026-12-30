import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.js';
const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../drizzle/0000_rooms.sql',import.meta.url),'utf8'));
const DB={prepare(q){return {bind(...args){return {first:async()=>sql.prepare(q).get(...args),run:async()=>({meta:{changes:sql.prepare(q).run(...args).changes}})}}}}};
async function call(path,data,session,code=session?.code){const res=await worker.fetch(new Request('https://example.test/api/'+path+(code?'?code='+code:''),{method:data===undefined?'GET':'POST',headers:session?{authorization:'Bearer '+session.secret}:{},body:data===undefined?undefined:JSON.stringify(data)}),{DB});return {status:res.status,data:await res.json()}}
async function ok(...args){const r=await call(...args);assert.equal(r.status,200,JSON.stringify(r.data));return r.data}
for(const [n,rounds] of [[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[12,12],[16,16],[24,24],[4,8],[4,6],[5,3],[3,10]]){
 const host=await ok('create',{name:'Player 0'}), players=[host];
 assert.equal((await call('start',{},host)).status,400);
 for(let i=1;i<n;i++)players.push(await ok('join',{name:'Player '+i},null,host.code));
 assert.equal((await call('state',undefined,null,host.code)).status,401);
 assert.equal((await call('start',{},players[1])).status,400);
 assert.equal((await call('react',{emoji:'❤️'},host)).status,409);
 assert.equal((await call('start',{rounds:2},host)).status,400);
 await ok('start',rounds===n?{}:{rounds},host);
 assert.equal((await call('join',{name:'Late'},null,host.code)).status,400);
 for(let r=0;r<rounds;r++){
  for(let i=0;i<n;i++){let v=await ok('state',undefined,players[i]);assert.equal(v.round,r);assert.equal(v.rounds,rounds);assert.equal(v.kind,r%2?'draw':'text');assert.equal('chains' in v,false);if(r===0)assert.equal(v.previous,null);else assert.equal(v.previous.author,'Player '+((i-1+n)%n));}
  const requests=players.map((p,i)=>ok('submit',r%2?{round:r,strokes:[{color:'#24232a',size:7,points:[[i,r],[i+1,r+1]]},{tool:'fill',color:'#e44e50',size:3,points:[[500,500]]}]}:{round:r,text:'Phrase '+i+' round '+r},p));
  await Promise.all(requests);
 }
 const a=await ok('react',{emoji:'❤️'},players[1]);assert.equal(a.reactions.length,1);assert.equal(a.reactions[0].emoji,'❤️');
 assert.equal((await call('react',{emoji:'<script>'},host)).status,400);
 assert.equal((await call('react',{emoji:'🔥'},null,host.code)).status,401);
 assert.equal((await call('react',{emoji:'😂'},players[1])).status,429);
 const b=await ok('react',{emoji:'💀'},players[2]);assert.equal(b.reactions.length,2);
 const spectator=await ok('state',undefined,host);assert.deepEqual(spectator.reactions,b.reactions);assert.equal(spectator.reveal.slide,rounds-1);
 for(let c=0;c<n;c++){let v=await ok('state',undefined,host);assert.equal(v.phase,'reveal');assert.equal(v.reveal.chain,c);assert.equal(v.reveal.slide,rounds-1);assert.equal(v.reveal.shownNext,null);
  for(let j=rounds-1;j>0;j--){assert.equal(v.reveal.entry.author,'Player '+((c+j)%n));if(v.reveal.entry.kind==='draw')assert.equal(v.reveal.entry.strokes[1].tool,'fill');const later=v.reveal.entry;v=await ok('reveal',{action:'earlier',chain:c,slide:j},players[c]);assert.deepEqual(v.reveal.shownNext,later);assert.notEqual(v.reveal.entry.kind,later.kind);}
  assert.equal(v.reveal.entry.text,'Phrase '+c+' round 0');
  v=await ok('reveal',{action:'next',chain:c,slide:0},players[c]);
 }
 let end=await ok('state',undefined,host);assert.equal(end.phase,'done');assert.equal(end.chains.length,n);assert.ok(end.chains.every(c=>c.length===rounds));await ok('restart',{},host);assert.equal((await ok('state',undefined,host)).phase,'lobby');assert.equal('reactions' in (await ok('state',undefined,host)),false);
 console.log('PASS: '+n+' players, '+rounds+' rounds, simultaneous rounds, secret views, circular passing, reverse-slideshow, replay');
}
const html=await (await worker.fetch(new Request('https://example.test/'),{DB})).text();
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];new Function(script);console.log('PASS: browser script parses');

const fillSource=script.slice(script.indexOf('function fillCanvas('),script.indexOf('function strokePaint('));
const fillCanvas=new Function(fillSource+';return fillCanvas')();
const width=5,height=5,data=new Uint8ClampedArray(width*height*4).fill(255);
for(let y=0;y<5;y++){const i=(y*5+2)*4;data[i]=data[i+1]=data[i+2]=0;}
const mock={width,height,getContext:()=>({getImageData:()=>({data}),putImageData:()=>{}})};
assert.equal(fillCanvas(mock,[0,0],'#e44e50'),true);
assert.deepEqual([...data.slice(0,4)],[228,78,80,255]);
assert.deepEqual([...data.slice(8,12)],[0,0,0,255]);
assert.deepEqual([...data.slice(16,20)],[255,255,255,255]);
assert.equal(fillCanvas(mock,[0,0],'#e44e50'),false);
console.log('PASS: flood fill stops at boundary, preserves other region, same-color no-op');

const ideaBank=JSON.parse(script.match(/const IDEAS=(\[[\s\S]*?\]);/)[1]);
assert.equal(ideaBank.length,100);assert.equal(new Set(ideaBank).size,100);assert.ok(ideaBank.every(x=>x.length<=220));
for(const n of [3,4,5,6,7,8,9,12,16,24,100])assert.equal(new Set(Array.from({length:n},(_,seat)=>(59+13*seat)%100)).size,n);
console.log('PASS: 100 unique optional starters, distinct initial suggestion per seat');

// The explicit invitation wins over the older stored room. Do not remove
// the previous seat until a new room actually joins successfully.
const selectionSource=script.slice(script.indexOf('function validInvite('),script.indexOf('let inviteRoom='));
const {validInvite,chooseSession}=new Function(selectionSource+';return {validInvite,chooseSession}')();
const saved={code:'ABCD2345',secret:'test-only'};
assert.equal(validInvite('  abcd2345  '),'ABCD2345');
assert.equal(validInvite('ABCI1234'),'');
assert.equal(validInvite('<script>'),'');
assert.deepEqual(chooseSession(saved,'ABCD2345'),{session:saved,suspended:null});
assert.deepEqual(chooseSession(saved,''),{session:saved,suspended:null});
assert.deepEqual(chooseSession(saved,'EFGH6789'),{session:null,suspended:saved});
assert.deepEqual(chooseSession(null,'EFGH6789'),{session:null,suspended:null});
assert.deepEqual(chooseSession({code:'ABCD2345'},'EFGH6789'),{session:null,suspended:null});
console.log('PASS: explicit valid invite supersedes stale local session without discarding prior seat');
const homeSource=script.slice(script.indexOf('function home(){'),script.indexOf('function pickMode('));
const home=new Function('inviteRoom','suspendedSession','button','esc',homeSource+';return home()');
const simpleButton=(id,label)=>'<button id="'+id+'">'+label+'</button>';
const safeEscape=x=>String(x??'').replace(/[<>]/g,'');
const landing=home('',null,simpleButton,safeEscape);
assert.match(landing,/Telephone <span class="second">Pictionary/);
assert.match(landing,/id="paperPlay"/);assert.match(landing,/id="phonePlay"/);
assert.match(landing,/id="paperPanel" hidden/);assert.match(landing,/id="phonePanel" hidden/);
assert.match(landing,/Cowboy on a tiny bicycle/);assert.match(landing,/Grandpa joined the circus/);
assert.match(landing,/earlier entries hidden until the reveal/);
const invitation=home('EFGH6789',saved,simpleButton,safeEscape);
assert.match(invitation,/Invited to room EFGH6789/);
assert.match(invitation,/Resume previous room ABCD2345/);
assert.match(invitation,/value="EFGH6789"/);
assert.match(invitation,/Join invited room/);
console.log('PASS: standalone paper guide, two independent modes, animated example and invitation-aware join copy');

const favicon=await worker.fetch(new Request('https://example.test/favicon.svg'),{DB});
assert.equal(favicon.status,200);assert.match(favicon.headers.get('content-type'),/image\/svg\+xml/);assert.match(await favicon.text(),/viewBox="0 0 80 80"/);
for(const n of [180,192,512]){
 const icon=await worker.fetch(new Request('https://example.test/icon-'+n+'.png'),{DB});
 assert.equal(icon.status,200);assert.equal(icon.headers.get('content-type'),'image/png');
 const bytes=Buffer.from(await icon.arrayBuffer());assert.equal(bytes.subarray(1,4).toString(),'PNG');
 assert.equal(bytes.readUInt32BE(16),n);assert.equal(bytes.readUInt32BE(20),n);
}
const man=await worker.fetch(new Request('https://example.test/manifest.webmanifest'),{DB});
assert.equal(man.status,200);const manifest=await man.json();assert.equal(manifest.name,'Telephone Pictionary');
assert.equal(manifest.start_url,'/');assert.deepEqual(manifest.icons.map(x=>x.sizes),['192x192','512x512']);
assert.match(html,/apple-touch-icon/);assert.match(html,/prefers-reduced-motion:reduce/);
console.log('PASS: real favicon, Apple touch icon and correct install manifest sizes');

const roHost=await ok('create',{name:'Seating Host'});
const seatA=await ok('join',{name:'Seat A'},null,roHost.code);
const seatB=await ok('join',{name:'Seat B'},null,roHost.code);
const previous=(await ok('state',undefined,roHost)).players.map(p=>p.id);
const swapped=[previous[2],previous[0],previous[1]];
assert.equal((await call('reorder',{order:swapped,previous},seatA)).status,403);
assert.equal((await call('reorder',{order:swapped,previous},null,roHost.code)).status,401);
assert.equal((await call('reorder',{order:[previous[1],previous[1],previous[0]],previous},roHost)).status,400);
assert.equal((await call('reorder',{order:[previous[1],'unknown-player',previous[0]],previous},roHost)).status,400);
assert.equal((await call('reorder',{order:previous.slice(1),previous},roHost)).status,409);
const moved=await ok('reorder',{order:swapped,previous},roHost);
assert.deepEqual(moved.players.map(p=>p.id),swapped);
assert.equal(moved.host,true);
assert.equal(moved.me,previous[0]);
assert.equal((await ok('state',undefined,seatB)).host,false);
assert.deepEqual((await ok('state',undefined,seatA)).players.map(p=>p.id),swapped);
assert.equal((await call('reorder',{order:previous,previous},roHost)).status,409);
assert.equal((await call('start',{},seatB)).status,400);
const seatNew=await ok('join',{name:'Joined later'},null,roHost.code);
const finalOrder=[...swapped,seatNew.view.me];
assert.deepEqual(seatNew.view.players.map(p=>p.id),finalOrder);
assert.equal((await call('reorder',{order:swapped,previous:swapped},roHost)).status,409);
const seats=[seatB,roHost,seatA,seatNew];
await ok('start',{},roHost);
assert.equal((await call('reorder',{order:[...finalOrder].reverse(),previous:finalOrder},roHost)).status,409);
for(let round=0;round<4;round++){
 for(let i=0;i<4;i++){const v=await ok('state',undefined,seats[i]);assert.equal(v.round,round);assert.equal(v.host,seats[i]===roHost);if(round)assert.equal(v.previous.author,seats[(i+3)%4].view.players.find(p=>p.id===seats[(i+3)%4].view.me).name);}
 await Promise.all(seats.map((p,i)=>ok('submit',round%2?{round,strokes:[{color:'#24232a',size:7,points:[[50,50],[51,51]]}]}:{round,text:'Seat '+i+' round '+round},p)));
}
const reveal=(await ok('state',undefined,roHost)).reveal;
assert.equal(reveal.ownerId,seatB.view.me);
assert.equal((await call('reveal',{action:'earlier',chain:0,slide:3},seatA)).status,403);
const first=await ok('reveal',{action:'earlier',chain:0,slide:3},roHost);
assert.equal(first.reveal.slide,2);assert.equal(first.host,true);
console.log('PASS: host-only seating reorder, invalid and stale requests, stable host privilege, late join, locked gameplay, exact reordered passing and reveal');

const raceHost=await ok('create',{name:'Race Host'});
await ok('join',{name:'Race A'},null,raceHost.code);await ok('join',{name:'Race B'},null,raceHost.code);
const racePrior=(await ok('state',undefined,raceHost)).players.map(p=>p.id);
const raceResult=await Promise.all([call('reorder',{order:racePrior.slice().reverse(),previous:racePrior},raceHost),call('join',{name:'Race New'},null,raceHost.code)]);
assert.ok([200,409].includes(raceResult[0].status));assert.equal(raceResult[1].status,200);
const raceState=await ok('state',undefined,raceHost);assert.equal(raceState.players.length,4);assert.ok(raceState.players.some(p=>p.name==='Race New'));assert.equal(raceState.host,true);
const otherBefore=raceState.players.map(p=>p.id);
const concurrent=await Promise.all([call('reorder',{order:[otherBefore[1],otherBefore[0],...otherBefore.slice(2)],previous:otherBefore},raceHost),call('reorder',{order:otherBefore.slice().reverse(),previous:otherBefore},raceHost)]);
assert.deepEqual(concurrent.map(x=>x.status).sort(),[200,409]);
console.log('PASS: concurrent joins and stale host-tab reorder never lose players or overwrite a newer seat order');
assert.match(await (await worker.fetch(new Request('https://example.test/favicon.svg'),{DB})).text(),/fill="#ff8c76" d="M9 18/);
assert.match(script,/details class="roundOption"><summary>Game options<\/summary>/);
assert.match(script,/seatGrip/);assert.match(script,/aria-label="Move /);
assert.match(html,/<span class="brandmark"[^\n]*?fill="#ff8c76" d="M9 18/);
assert.ok(script.includes('fill=\\"#78e56a\\" d=\\"M9 18'));
console.log('PASS: orange identity icon, green hero handset, collapsed round settings, accessible reorder controls');
