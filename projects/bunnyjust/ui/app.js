'use strict';
document.documentElement.classList.add('js');
const $$=(q,root=document)=>[...root.querySelectorAll(q)],$=(q,root=document)=>root.querySelector(q);
const views=$$('.view'),nav=$$('.site-header nav a'),search=$('#search'),groups=$$('.index-group'),player=$('.player'),audio=$('#demo-audio'),now=$('#now-title'),source=$('#now-source'),status=$('#player-status'),toggle=$('#hifi-toggle'),powerState=$('#power-state'),powerLabel=$('#power-label'),menuButton=$('#menu-toggle'),menu=$('#site-menu'),progress=$('#song-progress'),clock=$('#song-clock');
let played=false,current='demo-track-1',kind='named',home=true,selectedGroup=null,seekPending=null;
let activeStory=false,returnToMusic=null,switching=false,fadeOnPlay=false,fadeTimer=0,audioCtx=null,gain=null,level=1;
const albumSource=audio.getAttribute('src');
const mini=$('#mini-player'),miniTitle=$('#mini-title'),miniPause=$('#mini-pause');
let miniVisible=false,miniFrame=0;
function syncMini(){
 if(!mini)return;
 const playing=isBackground()&&!audio.paused;
 const bottom=player.getBoundingClientRect().bottom;
 const show=playing&&(miniVisible?bottom<76:bottom<28);
 if(miniTitle&&miniTitle.textContent!==now.textContent)miniTitle.textContent=now.textContent;
 if(show===miniVisible)return;
 miniVisible=show;mini.classList.toggle('is-visible',show);mini.inert=!show;mini.setAttribute('aria-hidden',String(!show));
 if(miniPause)miniPause.tabIndex=show?0:-1;
}
function requestMini(){if(miniFrame)return;miniFrame=requestAnimationFrame(()=>{miniFrame=0;syncMini()})}
window.addEventListener('scroll',requestMini,{passive:true});
window.addEventListener('resize',requestMini,{passive:true});
if(miniPause)miniPause.addEventListener('click',()=>{manualPause();if(document.activeElement===miniPause){const h=document.querySelector('.view.active h1,.view.active h2');h?.focus({preventScroll:true})}});

let lastMusic={track:current,kind:'named',time:0,src:albumSource,title:now.textContent,source:source.textContent};
const isBackground=()=>!activeStory&&kind!=='voice';
function rememberMusic(){if(isBackground()&&seekPending===null)lastMusic=snapshotBackground()}

function initGain(){
 if(audioCtx){if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});return}
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return;
 try{audioCtx=new Context();gain=audioCtx.createGain();gain.gain.value=level;audioCtx.createMediaElementSource(audio).connect(gain).connect(audioCtx.destination);audioCtx.resume().catch(()=>{})}catch{gain=null}
}
function stopFade(){clearInterval(fadeTimer);fadeTimer=0;if(gain){gain.gain.cancelScheduledValues(audioCtx.currentTime);gain.gain.setValueAtTime(level,audioCtx.currentTime)}else try{audio.volume=level}catch{}}
function fadeIn(){
 stopFade();
 if(gain){let t=audioCtx.currentTime;gain.gain.setValueAtTime(level*.08,t);gain.gain.linearRampToValueAtTime(level,t+1.4);return}
 try{audio.volume=level*.08;let start=performance.now();fadeTimer=setInterval(()=>{audio.volume=level*Math.min(1,.08+.92*(performance.now()-start)/1400);if(performance.now()-start>=1400){clearInterval(fadeTimer);fadeTimer=0}},65)}catch{}
}
function cancelReturn(){returnToMusic=null;fadeOnPlay=false;stopFade()}
function manualPause(){rememberMusic();cancelReturn();audio.pause();power(false);setPlayerMode()}
function snapshotBackground(){return {track:current,kind,time:audio.currentTime,src:audio.getAttribute('src'),title:now.textContent,source:source.textContent}}

const namedTracks=[
 {id:'demo-track-1',title:'Example performance A',time:0},
 {id:'demo-track-2',title:'Example performance B',time:8},
 {id:'demo-track-3',title:'Example performance C',time:16}
];
const norm=v=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'");
function fmt(n){n=Math.max(0,Math.floor(n||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
function applyFilter(){
 const query=norm(search.value.trim());let total=0;
 for(const g of groups){
  let count=0,all=$$('.story-card',g);
  for(const c of all){const show=(!selectedGroup||g.dataset.group===selectedGroup)&&(!query||norm(c.dataset.search).includes(query));c.hidden=!show;if(show)count++}
  const banner=$('h3 span',g);banner.textContent=count<all.length?count+' of '+all.length+' stories':all.length+' '+(all.length===1?'story':'stories');
  g.hidden=!count;total+=count;
 }
 $('#match-count').textContent=total===0?'No matching stories. Try another search.':total+' '+(total===1?'story':'stories');
 $('#clear-filter').hidden=!selectedGroup&&!query;
}
function trackStates(){
 if(miniTitle&&miniTitle.textContent!==now.textContent)miniTitle.textContent=now.textContent;
 for(const b of $$('button.track[data-track]')){
  const active=b.dataset.track===current&&(!b.closest('.article')||activeStory),on=active&&!audio.paused,resume=active&&played;
  b.classList.toggle('current',active);b.classList.toggle('is-playing',on);b.setAttribute('aria-pressed',String(on));
  const stopping=on&&activeStory&&!!returnToMusic,verb=on?(stopping?'Stop':'Pause'):resume?'Resume':'Play';
  const act=$('.track-action',b),ic=$('.track-icon',b);if(act)act.textContent=verb;if(ic)ic.textContent=on?(stopping?'■':'Ⅱ'):'▶';
  b.setAttribute('aria-label',verb+' '+b.dataset.title+(stopping?' and resume music':''));
 }
}
function power(){
 const playing=isBackground()&&!audio.paused,suspended=!!returnToMusic&&!isBackground(),enabled=playing||suspended;
 player.classList.toggle('power-on',playing);player.classList.toggle('power-suspended',suspended);toggle.setAttribute('aria-checked',String(enabled));
 powerState.textContent=playing?'ON':suspended?'STANDBY':'OFF';powerLabel.textContent=playing?'Pause Avery’s music':suspended?'Turn off background music':'Play Avery’s music';toggle.setAttribute('aria-label',powerLabel.textContent);
 const state=$('#music-state');if(state)state.textContent=playing?'PLAYING':suspended?'STANDBY · STORY CLIP':'READY';
 trackStates();syncMini();
}
function closeMenu(){menu.hidden=true;menuButton.setAttribute('aria-expanded','false')}
menuButton.addEventListener('click',()=>{const open=menu.hidden;menu.hidden=!open;menuButton.setAttribute('aria-expanded',String(open))});
menu.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){closeMenu();menuButton.focus()}});
document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!e.target.closest('.header-wrap'))closeMenu()});closeMenu();
function setPlayerMode(){
 // Keep the hi-fi in its original spot under the header; CSS makes it sticky only during playback.
 player.classList.toggle('compact',!home&&(audio.paused||!isBackground()));
 document.body.classList.toggle('audio-playing',isBackground()&&!audio.paused);requestMini();
}
function route({focus=true}={}){
 let id;try{id=decodeURIComponent(location.hash.slice(1)||'home')}catch{id='home'}
 if(id==='top')id='home';if(id==='listen')id='listening';const contact=id==='family-contact';
 selectedGroup=id.startsWith('chapter-')&&groups.some(g=>g.dataset.group===id)?id:null;
 let active=selectedGroup?'stories':id;if(!views.some(v=>v.id===active))active='home';
 home=active==='home';document.body.dataset.route=active;closeMenu();
 for(const v of views){v.classList.toggle('active',v.id===active);v.hidden=v.id!==active}
 const section=contact?'contact':id==='how-it-started'?'foreword':active==='home'?'home':active==='gallery'?'gallery':active==='listening'?'listening':'stories';
 for(const a of nav){if(a.dataset.nav===section)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 if(active==='stories')applyFilter();
 setPlayerMode();if(contact){$('#family-contact .memory-note').open=true;$('#family-contact').scrollIntoView({block:'start'});if(focus)$('#family-contact summary').focus({preventScroll:true});return}window.scrollTo(0,0);if(focus){const h=$('#'+CSS.escape(active)+' h1, #'+CSS.escape(active)+' h2');if(h)h.focus({preventScroll:true});}
}
window.addEventListener('hashchange',()=>route());menu.querySelector('[data-nav=contact]').addEventListener('click',()=>{if(location.hash==='#family-contact')route()});route({focus:false});search.addEventListener('input',applyFilter);
$('#clear-filter').addEventListener('click',e=>{search.value='';selectedGroup=null;if(location.hash==='#stories'){e.preventDefault();applyFilter()}});
$$('.chapter-card,.crumb').forEach(a=>{if(a.getAttribute('href')?.startsWith('#chapter-'))a.addEventListener('click',()=>{search.value=''})});
$('.site-header a[data-nav="stories"]').addEventListener('click',()=>{search.value='';if(location.hash==='#stories')applyFilter()});
function startAudio({fade=false}={}){
 played=true;setPlayerMode();status.textContent='';fadeOnPlay=fade;
 if(fade){if(gain){gain.gain.cancelScheduledValues(audioCtx.currentTime);gain.gain.setValueAtTime(level*.08,audioCtx.currentTime)}else try{audio.volume=level*.08}catch{}}
 audio.play().catch(()=>{switching=false;fadeOnPlay=false;stopFade();status.textContent='Tap Play Avery’s music again to start listening.';power(false);setPlayerMode()});
}
function setAudio(track,title,typ,{story=false}={}){
 const n=namedTracks.find(t=>t.id===track);const nextKind=n?'named':typ||'music';
 const interrupt=story||nextKind==='voice';
 rememberMusic();
 if(interrupt){if(isBackground()&&!audio.paused)returnToMusic=snapshotBackground()}
 else cancelReturn();
 stopFade();switching=true;audio.pause();activeStory=interrupt;
 if(n){
  const changing=kind!=='named';seekPending=n.time;if(changing)audio.src=albumSource;
  else if(audio.readyState>=1){audio.currentTime=n.time;seekPending=null}
  if(!interrupt){now.textContent=n.title;source.textContent='Demo’s synthetic example recording'}
 }else{
  seekPending=0;if(current!==track||kind!==nextKind)audio.src='audio/'+encodeURIComponent(track)+'.wav';
  else if(audio.readyState>=1){audio.currentTime=0;seekPending=null}
  if(!interrupt){now.textContent=title||'Family recording';source.textContent='Additional family recording · title unconfirmed'}
 }
 current=track;kind=nextKind;if(!interrupt)lastMusic={track,kind:nextKind,time:n?n.time:0,src:audio.getAttribute('src'),title:now.textContent,source:source.textContent};startAudio();power();updateProgress();
}
function restoreMusic(saved,{fade=false}={}){
 returnToMusic=null;activeStory=false;switching=true;audio.pause();stopFade();
 current=saved.track;kind=saved.kind;now.textContent=saved.title;source.textContent=saved.source;
 seekPending=saved.time;const changing=audio.getAttribute('src')!==saved.src;if(changing)audio.src=saved.src;
 else if(audio.readyState>=1){audio.currentTime=saved.time;seekPending=null}
 lastMusic=saved;startAudio({fade});power();updateProgress();
}
function finishStory(){
 if(!activeStory)return;
 const saved=returnToMusic;
 if(saved){restoreMusic(saved,{fade:true});return}
 returnToMusic=null;switching=false;audio.pause();played=false;
 const begin=kind==='named'?namedTracks.find(t=>t.id===current)?.time||0:0;
 if(audio.readyState>=1)audio.currentTime=begin;
 power();setPlayerMode();updateProgress();
}
function updateProgress(){
 const bg=isBackground(),state=bg?{track:current,kind,time:audio.currentTime}:lastMusic;
 let elapsed=state.time,total=bg&&Number.isFinite(audio.duration)?audio.duration:0;
 if(state.kind==='named'){const i=namedTracks.findIndex(t=>t.id===state.track);if(i>=0){elapsed-=namedTracks[i].time;total=(namedTracks[i+1]?.time||(bg&&audio.duration)||24)-namedTracks[i].time}}
 elapsed=Math.max(0,elapsed);progress.value=total?Math.min(100,elapsed/total*100):0;
 const seekControl=$('#song-seek');if(seekControl){seekControl.disabled=!bg||!Number.isFinite(audio.duration);seekControl.value=progress.value;seekControl.setAttribute('aria-valuetext',fmt(elapsed)+' of '+fmt(total));}
 player.style?.setProperty('--tuning-position',progress.value+'%');clock.textContent=fmt(elapsed)+(total?' / '+fmt(total):'');
 rememberMusic()
}
audio.addEventListener('loadedmetadata',()=>{if(seekPending!==null){audio.currentTime=seekPending;seekPending=null}updateProgress()});
audio.addEventListener('timeupdate',()=>{
 if(kind==='named'&&seekPending===null&&!audio.paused){
  const i=namedTracks.findIndex(t=>t.id===current);
  if(activeStory){const end=namedTracks[i+1]?.time||audio.duration;if(Number.isFinite(end)&&audio.currentTime>=end-.025){finishStory();return}}
  else {const n=[...namedTracks].reverse().find(t=>t.time<=audio.currentTime+.05);if(n&&n.id!==current){current=n.id;now.textContent=n.title;trackStates()}}
 }
 updateProgress()
});
$$('[data-track]').forEach(b=>b.addEventListener('click',()=>{
 initGain();const story=!!b.closest('.article'),same=b.dataset.track===current;
 if(same&&(!story||activeStory)){
  if(audio.paused)startAudio();else if(activeStory&&returnToMusic)finishStory();else manualPause();
 }else setAudio(b.dataset.track,b.dataset.title,b.dataset.kind,{story});
}));
toggle.addEventListener('click',()=>{
 initGain();
 if(isBackground()&&!audio.paused){manualPause();return}
 if(returnToMusic&&!isBackground()){cancelReturn();power();setPlayerMode();return}
 if(isBackground()){startAudio();return}
 restoreMusic(lastMusic);
});
audio.addEventListener('play',()=>{played=true;power(true);setPlayerMode();status.textContent=''});
audio.addEventListener('playing',()=>{switching=false;if(fadeOnPlay){fadeOnPlay=false;fadeIn()}power(true);setPlayerMode()});
audio.addEventListener('pause',()=>{if(!audio.ended&&!switching)cancelReturn();power(false);setPlayerMode()});
audio.addEventListener('ended',()=>{if(activeStory){finishStory();return}power(false);setPlayerMode()});
audio.addEventListener('error',()=>{switching=false;cancelReturn();power(false);setPlayerMode();status.textContent='This recording could not load. Try another track or reopen this page.'});
function nextSong(delta){initGain();const i=namedTracks.findIndex(t=>t.id===lastMusic.track),n=namedTracks[i<0?0:(i+delta+namedTracks.length)%namedTracks.length];setAudio(n.id,n.title,'named')}
$('#next-track').addEventListener('click',()=>nextSong(1));$('#prev-track').addEventListener('click',()=>nextSong(-1));
const volume=$('#volume-level');
if(volume)volume.addEventListener('input',()=>{level=Number(volume.value)/100;initGain();stopFade();if(gain){gain.gain.value=level;gain.gain.setValueAtTime(level,audioCtx.currentTime)}});
const seek=$('#song-seek');
if(seek)seek.addEventListener('input',()=>{
 if(!isBackground())return;
 const n=Number(seek.value)/100,i=kind==='named'?namedTracks.findIndex(t=>t.id===current):-1;
 const begin=i>=0?namedTracks[i].time:0,end=i>=0?(namedTracks[i+1]?.time||audio.duration):audio.duration;
 if(Number.isFinite(end)&&end>begin){audio.currentTime=begin+(end-begin)*n;seekPending=null;updateProgress()}
});
$$('a.external,a.video-source').forEach(a=>a.addEventListener('click',()=>manualPause()));
function filterGallery(id){for(const g of $$('.gallery-section'))g.hidden=id!==0&&Number(g.dataset.gallerySection)!==id;for(const f of $$('.gallery-filter'))f.setAttribute('aria-pressed',String(Number(f.dataset.gallery)===id));$('#gallery-select').value=String(id)}
$$('.gallery-filter').forEach(b=>b.addEventListener('click',()=>filterGallery(Number(b.dataset.gallery))));$('#gallery-select').addEventListener('change',e=>filterGallery(Number(e.target.value)));
let previous=null;const dialog=$('#photo-dialog');$$('.photo-link').forEach(b=>b.addEventListener('click',()=>{previous=b;$('#photo-full').src=b.dataset.photo;$('#photo-full').alt=b.dataset.caption;$('#photo-caption').textContent=b.dataset.caption;$('#full-photo-link').href=b.dataset.photo;const a=$('#photo-source-link');a.hidden=!b.dataset.source;if(b.dataset.source)a.href=b.dataset.source;else a.removeAttribute('href');dialog.showModal();$('#photo-close').focus();}));
$('#photo-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('close',()=>{if(previous)previous.focus({preventScroll:true});$('#photo-full').removeAttribute('src')});
function memoryEmailLink(note){const body=note.trim().replace(/\r?\n/g,'\r\n');return 'mailto:archive-editor@example.invalid?subject='+encodeURIComponent('Avery Example — a family memory or correction')+'&body='+encodeURIComponent(body)}
$('#memory-form').addEventListener('submit',event=>{event.preventDefault();const field=$('#memory-text'),result=$('#email-status');if(!field.value.trim()){result.textContent='Write a note first.';field.focus();return}result.textContent='Your email app will open with your note. Tap Send there; you can also attach photos.';result.textContent="Demo only: no email was sent."});
trackStates();updateProgress();
