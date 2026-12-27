const pref=matchMedia('(prefers-color-scheme: dark)');
const root=document.documentElement;
if(location.pathname.endsWith('/')||location.pathname.endsWith('/index.html')){
 const lang=navigator.language.split('-')[0];
 if(['de','fr','pl','es','pt'].includes(lang))location.replace(lang+'.html'+location.hash);
}
let saved;
try{saved=localStorage.getItem('dashboard-theme')}catch{}
function apply(){
 const mode=['light','dark'].includes(saved)?saved:pref.matches?'dark':'light';
 root.dataset.srTheme=mode;
 document.querySelector('#sr-mode').textContent=mode==='dark'?'☀':'☾';
 for(const link of document.querySelectorAll('.shot')){
    link.href=link.href.replace(/-(light|dark)-/,'-'+mode+'-');
    link.querySelector('img').src=link.href;
 }
}
document.querySelector('#sr-mode').onclick=()=>{
 saved=root.dataset.srTheme==='dark'?'light':'dark';
 try{localStorage.setItem('dashboard-theme',saved)}catch{}
 apply();
};
document.querySelector('header select').onchange=e=>location.assign(e.target.value+'.html'+location.hash);
pref.addEventListener('change',apply);
apply();
const dialog=document.querySelector('dialog');
const preview=dialog.querySelector('img');
for(const link of document.querySelectorAll('.shot'))link.onclick=e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 e.preventDefault();
 preview.src=link.href;
 preview.alt=link.firstElementChild.alt;
 dialog.showModal();
};
dialog.onclick=()=>dialog.close();
const items=[...document.querySelectorAll('.shot')];
const screens=document.querySelector('#screens');
const toggle=document.querySelector('#play');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=reduced.matches,visible=false,index=0,timer;
function schedule(){
 clearTimeout(timer);
 if(!paused&&visible&&!document.hidden&&!dialog.open&&!screens.matches(':focus-within,:hover'))
   timer=setTimeout(()=>move(1),6500);
}
function move(step){
 index=(index+step+items.length)%items.length;
 items.forEach((item,i)=>{
   const offset=(i-index+items.length)%items.length;
   const slot=offset===0?'center':offset===1?'right':offset===items.length-1?'left':'';
   if(slot)item.dataset.slot=slot;else delete item.dataset.slot;
   item.inert=!slot;
   item.tabIndex=offset===0?0:-1;
 });
 screens.querySelector('.caption').textContent=items[index].firstElementChild.alt;
 screens.querySelector('output').textContent=(index+1)+' / '+items.length;
 toggle.textContent=paused?'▶':'Ⅱ';
 toggle.setAttribute('aria-label',paused?toggle.dataset.play:toggle.dataset.pause);
 schedule();
}
for(const item of items){
 item.addEventListener('click',e=>{
   if(item.dataset.slot==='center')return;
   e.preventDefault();
   e.stopImmediatePropagation();
   move(item.dataset.slot==='left'?-1:1);
 },true);
}
document.querySelector('#prev').onclick=()=>move(-1);
document.querySelector('#next').onclick=()=>move(1);
toggle.onclick=()=>{paused=!paused;move(0);toggle.blur()};
screens.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();move(e.key==='ArrowLeft'?-1:1);
};
let touch;
screens.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
screens.addEventListener('touchend',e=>{
 const end=e.changedTouches[0];if(!touch||!end)return;
 const dx=end.clientX-touch.clientX;
 if(Math.abs(dx)>45&&Math.abs(dx)>1.5*Math.abs(end.clientY-touch.clientY))move(dx<0?1:-1);
 touch=null;
},{passive:true});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(screens);
for(const event of ['mouseenter','mouseleave','focusin','focusout'])screens.addEventListener(event,()=>queueMicrotask(schedule));
dialog.addEventListener('close',schedule);
document.addEventListener('visibilitychange',schedule);
reduced.onchange=()=>{paused=reduced.matches;move(0)};
move(0);

const version=document.querySelector('#changelogVersion');
const entries=[...document.querySelectorAll('#history li')];
function showVersion(tag){
 const selected=entries.find(entry=>entry.id===tag);
 if(!selected)return;
 version.value=selected.id;
 for(const entry of entries)entry.hidden=entry!==selected;
}
function fromLink(){
 const tag=location.hash.slice(1);
 if(!entries.some(entry=>entry.id===tag))return;
 showVersion(tag);
 document.getElementById('history').scrollIntoView();
}
version.onchange=()=>{
 showVersion(version.value);
 history.replaceState(null,'','#'+version.value);
};
window.addEventListener('hashchange',fromLink);
fromLink();
