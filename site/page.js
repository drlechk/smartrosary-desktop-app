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
document.querySelector('select').onchange=e=>location.assign(e.target.value+'.html'+location.hash);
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
