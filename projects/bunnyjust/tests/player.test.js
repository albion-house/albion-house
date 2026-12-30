// Dependency-free application state regression tests using a deterministic media mock.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../ui/app.js'),'utf8');

class El {
 constructor(){this.attrs={};this.events={};this.dataset={};this.textContent='';this.value='';this.hidden=false;this.children={};let s=new Set();this.classList={add:x=>s.add(x),toggle:(x,y)=>y?s.add(x):s.delete(x),contains:x=>s.has(x)}}
 addEventListener(e,fn){(this.events[e]??=[]).push(fn)}
 emit(e,extra={}){for(const f of this.events[e]||[])f({target:this,preventDefault(){},...extra})}
 setAttribute(k,v){this.attrs[k]=String(v)}
 getAttribute(k){return this.attrs[k]??null}
 removeAttribute(k){delete this.attrs[k]}
 querySelector(s){return this.children[s]??=new El()}
 querySelectorAll(){return []}
 closest(s){return s==='.article'&&this.story?this:null}
 focus(){}
 scrollIntoView(){}
 showModal(){}
 close(){}
}
class MockAudio extends El {
 constructor(){super();this.src='audio/demo-album.wav';this.readyState=4;this.duration=24;this.paused=true;this.ended=false;this.volume=1}
 set src(v){this.attrs.src=v;this.currentTime=0;this.readyState=0;this.duration=v.includes('album')?24:4;this.ended=false}
 get src(){return this.attrs.src}
 play(){if(this.readyState===0){this.readyState=4;this.emit('loadedmetadata')}this.ended=false;this.paused=false;this.emit('play');this.emit('playing');return Promise.resolve()}
 pause(){const was=this.paused;this.paused=true;if(!was)this.emit('pause')}
 end(){this.currentTime=this.duration;this.ended=true;this.paused=true;this.emit('pause');this.emit('ended')}
 tick(seconds){this.currentTime=seconds;this.emit('timeupdate')}
}
function harness(){
 const lookup={};const get=s=>lookup[s]??=new El();const audio=lookup['#demo-audio']=new MockAudio();
 const track=(id,kind,story,title)=>{const b=new El();b.story=story;b.dataset={track:id,kind,title};return b};
 const clipA=track('demo-voice-1','voice',true,'Example spoken clip A');
 const clipB=track('demo-voice-2','voice',true,'Example spoken clip B');
 const songB=track('demo-track-2','named',true,'Example performance B');
 const mediaB=track('demo-track-2','named',false,'Example performance B');
 const cards=[clipA,clipB,songB,mediaB];
 const views=['home','first-story','second-story','listening'].map(id=>Object.assign(new El(),{id}));
 const ramps=[];
 const doc=new El();doc.documentElement=new El();doc.body=new El();
 doc.querySelector=get;doc.querySelectorAll=s=>s==='[data-track]'||s==='button.track[data-track]'?cards:s==='.view'?views:[];
 const win=new El();win.scrollTo=()=>{};win.location={hash:'#home'};
 win.AudioContext=class {constructor(){this.currentTime=0;this.destination={};this.state='running'}resume(){return Promise.resolve()}createGain(){return {gain:{cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(v,t){ramps.push([v,t])}},connect(){return this}}}createMediaElementSource(){return {connect(node){return node}}}};
 get('#now-title').textContent='Example performance A';get('#now-source').textContent='Synthetic example';
 const ctx={document:doc,window:win,location:win.location,CSS:{escape:x=>x},performance:{now:()=>0},setInterval:()=>1,clearInterval(){},console};
 vm.createContext(ctx);vm.runInContext(src,ctx);
 return {audio,clipA,clipB,songB,mediaB,ramps,ctx,get,win,read:x=>vm.runInContext(x,ctx),click:b=>b.emit('click')};
}
let h=harness();h.click(h.get('#hifi-toggle'));h.audio.tick(3.25);h.click(h.clipA);
assert.equal(h.read('activeStory'),true);assert.equal(h.read('returnToMusic.time'),3.25);assert.equal(h.audio.src,'audio/demo-voice-1.wav');
h.win.location.hash='#second-story';h.win.emit('hashchange');assert.equal(h.read('activeStory'),true);
h.audio.end();assert.equal(h.read('current'),'demo-track-1');assert.equal(h.audio.currentTime,3.25);assert.equal(h.audio.paused,false);assert.ok(h.ramps.some(([v,t])=>v===1&&t>0));
console.log('PASS background restoration at exact position with gain ramp after voice ends');
h=harness();h.click(h.get('#hifi-toggle'));h.audio.tick(2);h.click(h.songB);assert.equal(h.audio.currentTime,8);h.audio.tick(16);assert.equal(h.read('current'),'demo-track-1');assert.equal(h.audio.currentTime,2);
console.log('PASS named story track stops at chapter boundary and restores album');
h=harness();h.click(h.get('#hifi-toggle'));h.audio.tick(5);h.click(h.clipA);h.click(h.clipB);assert.equal(h.read('returnToMusic.time'),5);h.audio.end();assert.equal(h.audio.currentTime,5);
console.log('PASS switching between story clips preserves original background snapshot');
h=harness();h.click(h.get('#hifi-toggle'));h.audio.tick(5);h.click(h.clipA);
assert.equal(h.get('#music-state').textContent,'STANDBY · STORY CLIP');assert.equal(h.get('#now-title').textContent,'Example performance A');
h.click(h.clipA);assert.equal(h.read('current'),'demo-track-1');assert.equal(h.audio.currentTime,5);assert.equal(h.audio.paused,false);
console.log('PASS explicit story stop restores background while top title stays music-only');
h=harness();h.click(h.get('#hifi-toggle'));h.audio.tick(5);h.click(h.clipA);h.click(h.get('#hifi-toggle'));assert.equal(h.audio.paused,false);assert.equal(h.read('returnToMusic'),null);h.audio.end();assert.equal(h.audio.paused,true);
console.log('PASS explicit background switch off cancels return without stopping story clip');
h=harness();h.click(h.clipA);assert.equal(h.read('returnToMusic'),null);assert.equal(h.get('#music-state').textContent,'READY');h.audio.end();assert.equal(h.audio.paused,true);
console.log('PASS clip alone does not start background music or turn on hi-fi');
h=harness();h.click(h.clipA);h.click(h.get('#hifi-toggle'));assert.equal(h.read('current'),'demo-track-1');assert.equal(h.read('activeStory'),false);assert.equal(h.audio.paused,false);
console.log('PASS top switch always starts music, never restarts standalone story clip');
h=harness();h.click(h.get('#hifi-toggle'));h.get('#volume-level').value='50';h.get('#volume-level').emit('input');assert.equal(h.read('level'),0.5);
h.get('#song-seek').value='50';h.get('#song-seek').emit('input');assert.equal(h.audio.currentTime,4);
h.click(h.clipA);assert.equal(h.get('#song-seek').disabled,true);h.audio.end();assert.equal(h.audio.currentTime,4);assert.ok(h.ramps.some(([v,t])=>v===0.5&&t>0));
console.log('PASS volume and per-track seek stay music-only and fade restores selected volume');
