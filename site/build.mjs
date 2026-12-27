import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export const repo='https://github.com/drlechk/smartrosary-desktop-app';
export const suffixes=['mac-arm64.dmg','mac-x64.dmg','win-x64.exe','linux-x86_64.AppImage'];
const locales={
 de:['Download','Versionsverlauf','Einblicke','Zuletzt bereitgestellt','Verwalte deinen Rosenkranz und installiere Updates über USB oder Bluetooth. Dashboard und Installer teilen sich ein Fenster.','Apple Silicon oder Intel wählen. Die App ist nicht von Apple notarisiert.','Setup ohne Herausgeberzertifikat.','AppImage vor dem Start ausführbar machen.','Anleitung','Farbmodus','Installationsprogramm'],
 en:['Download','Version history','Screenshots','Last deployed','Manage your rosary and install updates via USB or Bluetooth. The dashboard and installer share one window.','Choose Apple Silicon or Intel. The app is not notarized by Apple.','Setup without a publisher certificate.','Make the AppImage executable before opening it.','Instructions','Appearance','Installer'],
 pl:['Pobierz','Historia wersji','Zrzuty ekranu','Ostatnie wdrożenie','Zarządzaj różańcem i instaluj aktualizacje przez USB lub Bluetooth. Panel i instalator działają w jednym oknie.','Wybierz Apple Silicon lub Intel. Aplikacja nie ma notaryzacji Apple.','Instalator bez certyfikatu wydawcy.','Nadaj plikowi AppImage prawo do wykonywania.','Instrukcja','Motyw','Instalator'],
 es:['Descargar','Historial de versiones','Capturas de pantalla','Último despliegue','Gestiona tu rosario e instala actualizaciones por USB o Bluetooth. El panel y el instalador comparten una ventana.','Elige Apple Silicon o Intel. Sin notarización de Apple.','Instalador sin certificado de editor.','Da permiso de ejecución al AppImage.','Instrucciones','Tema','Instalador'],
 fr:['Télécharger','Historique des versions','Captures d’écran','Dernier déploiement','Gérez votre chapelet et installez les mises à jour par USB ou Bluetooth. Le tableau de bord et le programme d’installation partagent la même fenêtre.','Choisissez Apple Silicon ou Intel. Sans notarisation Apple.','Installation sans certificat d’éditeur.','Rendez le fichier AppImage exécutable.','Instructions','Thème','Installation'],
 pt:['Transferir','Histórico de versões','Capturas de ecrã','Última publicação','Gere o teu terço e instala atualizações por USB ou Bluetooth. O painel e o instalador partilham a mesma janela.','Escolhe Apple Silicon ou Intel. Sem notarização da Apple.','Instalador sem certificado de editor.','Dá permissão de execução ao AppImage.','Instruções','Tema','Instalador']
};
export function releases(input){
  return input.flat().filter(r=>!r.draft&&!r.prerelease&&/^v\d+\.\d+\.\d+$/.test(r.tag_name)&&
    Number.isFinite(Date.parse(r.published_at))).map(r=>{
      const tag=r.tag_name, version=tag.slice(1);
      const urls=[...suffixes.map(end=>'SmartRosary-'+version+'-'+end),'SHA256SUMS.txt'].map(name=>{
        const url=repo+'/releases/download/'+tag+'/'+name;
        return r.assets.some(a=>a.name===name && a.size>0 && a.browser_download_url===url)?url:null;
      });
      return {tag,urls,date:new Date(r.published_at),complete:urls.every(Boolean)};
    }).sort((a,b)=>b.tag.slice(1).localeCompare(a.tag.slice(1),'en',{numeric:true}));
}

export function render(lang,history,stamp){
 const [download,log,shots,deployed,lead,mac,win,linux,help,mode,installer]=locales[lang];
 const latest=history.find(r=>r.complete);
 const date=(time,clock=false)=>time.toLocaleString(lang,{dateStyle:'long',timeZone:'UTC',...(clock?{timeStyle:'short'}:{})});
 const link=(i,name)=>latest?'<a class="get" href="'+latest.urls[i]+'">↓ '+name+'</a>':'';
 const tile=(title,text,buttons)=>'<article><h3>'+title+'</h3><p>'+text+'</p><div>'+buttons+'</div></article>';
 const langs=Object.keys(locales).map(k=>'<option value="'+k+'" '+(lang===k?'selected':'')+'>'+k.toUpperCase()+'</option>').join('');
 const rows=history.map(r=>'<li><a href="'+repo+'/releases/tag/'+r.tag+'">'+r.tag+' ↗</a><time datetime="'+r.date.toISOString()+'">'+date(r.date)+'</time></li>').join('');
 const images=['dashboard','installer'].map((page,i)=>{
   const title=i?installer:'Dashboard',name='screens/'+lang+'-light-'+page+'.webp';
   return '<a class="shot" href="'+name+'"><img width="1280" height="848" src="'+name+'" alt="'+title+'"><span>'+title+' ↗</span></a>';
 }).join('');
 return `<!doctype html>
<html lang="${lang}" data-site="desktop"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Smart Rosary Desktop · ${download}</title><meta name="description" content="${lead}">
<link rel="icon" href="favicon.svg"><link rel="stylesheet" href="design/base.css"><link rel="stylesheet" href="page.css"><script defer src="page.js"></script></head>
<body><header><a href="../smartrosary/${lang}.html"><img width="38" height="38" src="favicon.svg" alt="">Smart Rosary</a><nav><a href="#history">${log}</a><a href="#screens">${shots}</a></nav><button id="sr-mode" aria-label="${mode}">◐</button><select aria-label="Language">${langs}</select></header>
<main><div class="sky"><div><strong>SMART ROSARY ${latest?' · '+latest.tag:''}</strong><h1>Smart Rosary Desktop</h1><p>${lead}</p>
<a href="${repo}#${lang}">${help} ↗</a></div></div>
<section><h2>${download} ${latest?.tag||''}</h2><div class="platforms">
${tile('macOS',mac,link(0,'Apple Silicon')+link(1,'Intel'))}
${tile('Windows',win,link(2,'Setup · x64'))}
${tile('Linux',linux,link(3,'AppImage · x86-64'))}</div>
<div class="links"><a href="${repo}/releases">GitHub Releases ↗</a>${latest?'<a href="'+latest.urls[4]+'">SHA-256</a>':''}</div></section>
<section id="history"><h2>${log}</h2><ul>${rows||'<li><a href="'+repo+'/releases">GitHub Releases ↗</a></li>'}</ul></section>
<section id="screens"><h2>${shots}</h2><div class="gallery">${images}</div></section></main>
<footer><span>${deployed} · <time datetime="${stamp.toISOString()}">${date(stamp,true)} UTC</time></span><a href="${repo}">GitHub ↗</a></footer></body></html>`;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const history=releases(JSON.parse(readFileSync(process.argv[2])));
 const output=process.argv[3]||'_site', stamp=new Date();
 mkdirSync(output+'/design',{recursive:true});
 for(const name of ['screens','page.css','page.js']) cpSync('site/'+name,output+'/'+name,{recursive:true});
 for(const name of ['favicon.svg',...['manrope.woff2','Manrope-LICENSE.txt','base.css','night.svg','sky.svg'].map(n=>'design/'+n)])
   cpSync('sources/smartrosary-dashboard/'+name,output+'/'+name);
 for(const lang of Object.keys(locales))writeFileSync(output+'/'+lang+'.html',render(lang,history,stamp));
 writeFileSync(output+'/index.html',render('en',history,stamp));
}
