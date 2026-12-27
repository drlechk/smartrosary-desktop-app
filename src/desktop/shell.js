'use strict';
const pages = {dashboard:'/dashboard/',installer:'/installer/',files:'/smartrosary-filemanager/'};
const frames = new Map();
const labels = {
  de:['Installer','Zurück'], en:['Installer','Back'], pl:['Instalator','Wstecz'],
  es:['Instalador','Volver'], fr:['Installation','Retour'], pt:['Instalador','Voltar'],
  it:['Installazione','Indietro'], la:['Installatio','Retro']
};
let active, connection, hardware, installing=false, installerSession;
function theme(doc) {
  const root = doc.documentElement;
  const mode = localStorage.getItem('dashboard-theme');
  if (mode && mode !== root.dataset.srTheme) doc.getElementById('sr-mode')?.click();
  root.style.colorScheme = root.dataset.srTheme;
  if (active.contentDocument === doc) {
    document.documentElement.style.colorScheme = mode || 'light dark';
    dispatchEvent(new CustomEvent('desktop-theme',{detail:mode || 'system'}));
  }
}

const updateLabels={
  de:['Desktop-Update verfügbar','Zum Download','Schließen'],
  en:['Desktop update available','View download','Dismiss'],
  fr:['Mise à jour de Desktop disponible','Télécharger','Fermer'],
  pl:['Dostępna aktualizacja Desktop','Pobierz','Zamknij'],
  es:['Actualización de Desktop disponible','Descargar','Cerrar'],
  pt:['Atualização do Desktop disponível','Transferir','Fechar'],
  it:['Aggiornamento Desktop disponibile','Scarica','Chiudi'],
  la:['Nova versio Desktop praesto est','Depone','Claude']
};
function updateBanner(doc) {
  const banner=doc.createElement('div'), label=doc.createElement('strong');
  const link=doc.createElement('a'), close=doc.createElement('button');
  banner.id='desktopUpdate';
  banner.setAttribute('role','status');
  link.target='_blank';
  link.rel='noopener noreferrer';
  close.type='button';
  close.textContent='×';
  close.onclick=()=>banner.remove();
  banner.append(label,link,close);
  let latest;
  function translate() {
    if(!latest) return;
    const [available,download,dismiss]=updateLabels[doc.documentElement.lang]||updateLabels.en;
    label.textContent=available+' · v'+latest;
    const lang=doc.documentElement.lang;
    const page=['de','en','es','fr','pl','pt'].includes(lang) ? lang : 'en';
    link.href='https://drlechk.github.io/smartrosary-desktop-app/'+page+'.html';
    link.textContent=download+' ↗';
    close.setAttribute('aria-label',dismiss);
  }
  window.desktopUpdate().then(version=>{
    if(!version) return;
    latest=version;
    translate();
    doc.getElementById('dashboardSplash').prepend(banner);
  }).catch(()=>{});
  return translate;
}

function dashboard(doc) {
  connection = handoff(doc.defaultView);
  doc.defaultView.navigator.serial?.addEventListener('disconnect',()=>desktopUSB.unplug());
  doc.addEventListener('sr-hardware',event=>{hardware=event.detail;});
  const style = doc.createElement('style');
  style.textContent = `
    html[data-site] body {overflow-x:clip}
    html[data-site] body > header.sr-mast {position:sticky;top:0;z-index:1000}
    html[data-site] body > nav.sr-tabs {position:sticky;top:var(--desktop-head);z-index:999;background:var(--sr-page)}
    html[data-site] {scroll-padding-top:calc(var(--desktop-head) + var(--desktop-tabs) + 10px)}
    #desktopUpdate {display:none}
    #dashboardSplash[data-phase="idle"] #desktopUpdate {
      position:absolute;inset:0 0 auto;display:flex;align-items:center;justify-content:center;
      gap:14px;min-height:44px;background:#124e84;color:white;font:14px/1.3 system-ui;
      padding:0 12px;text-align:center;z-index:2}
    [data-sr-theme="dark"] #dashboardSplash[data-phase="idle"] #desktopUpdate {background:#bbdeff;color:#092949}
    #desktopUpdate a {color:inherit;text-decoration:underline;text-underline-offset:3px;font-weight:600}
    #desktopUpdate button {background:none;border:0;color:inherit;font:23px system-ui;cursor:pointer;width:40px;height:40px}
    #dashboardSplash[data-phase="idle"]:has(#desktopUpdate) #splashTools {top:56px}
    #dashboardSplash[data-phase="idle"]:has(#desktopUpdate) .splash-center {padding-top:120px}
    #desktopInstaller {display:inline-flex;align-items:center;color:inherit;text-decoration:none;
      font:600 15px system-ui;padding:0 16px;min-height:42px;border-radius:26px;
      border:1px solid color-mix(in srgb,currentColor 32%,transparent)}
    #desktopInstaller:hover {background:color-mix(in srgb,currentColor 10%,transparent)}
  `;
  doc.head.append(style);
  const bar = doc.querySelector('header.sr-mast'), nav = doc.querySelector('nav.sr-tabs');
  const resize = new ResizeObserver(()=>{
    doc.documentElement.style.setProperty('--desktop-head',bar.offsetHeight+'px');
    doc.documentElement.style.setProperty('--desktop-tabs',(nav.parentElement===doc.body ? nav.offsetHeight : 0)+'px');
  });
  resize.observe(bar);
  resize.observe(nav);
  const links = ['desktopInstaller','desktopInstallerTab'].map(id=>{
    const a=doc.createElement('a');
    a.id=id;
    a.href='/installer/';
    a.onclick=event=>{event.preventDefault();show({page:'installer'});};
    return a;
  });
  doc.querySelector('#splashTools').prepend(links[0]);
  nav.querySelector('.sr-help').before(links[1]);
  const translateUpdate=updateBanner(doc);
  return words=>{
    links.forEach(link=>{link.textContent=words[0];});
    translateUpdate();
  };
}

const usbErrors={
  de:'USB-Übertragung fehlgeschlagen. Prüfe Gerät, Modell und Kabel.',
  en:'USB transfer failed. Check the device, model and cable.',
  pl:'Błąd USB. Sprawdź urządzenie, model i kabel.',
  es:'Error USB. Comprueba el dispositivo, el modelo y el cable.',
  fr:'Échec USB. Vérifiez le périphérique, le modèle et le câble.',
  it:'Errore USB. Verifica dispositivo, modello e cavo.',
  pt:'Falha USB. Verifique o dispositivo, o modelo e o cabo.'
};
async function prepareNative(doc,source) {
  const request=async url=>{
    const location=new URL(url);
    if (location.origin!==window.location.origin) throw Error('source');
    const response=await doc.defaultView.fetch(url);
    if (!response.ok) throw Error('download');
    return response;
  };
  const manifest=await (await request(source)).json();
  const parts=await Promise.all(manifest.builds[0].parts.map(async part=>({
    offset:part.offset,bytes:new Uint8Array(await (await request(part.path)).arrayBuffer())
  })));
  return {model:manifest.smartrosary_device,partial:manifest.smartrosary_partial,
    erase:manifest.smartrosary_erase,months:manifest.smartrosary_months,lang:doc.documentElement.lang,parts};
}
function installProgress(doc){
  const copy={
    de:['Installation vorbereiten …','Installation läuft','Bitte lass das USB-Kabel angeschlossen.','Installation abgeschlossen.'],
    en:['Preparing installation…','Installing','Keep the USB cable connected.','Installation complete.'],
    fr:['Préparation de l’installation…','Installation en cours','Laisse le câble USB branché.','Installation terminée.'],
    es:['Preparando la instalación…','Instalando','Mantén el cable USB conectado.','Instalación completada.'],
    it:['Preparazione…','Installazione in corso','Lascia collegato il cavo USB.','Installazione completata.'],
    pt:['A preparar a instalação…','A instalar','Mantém o cabo USB ligado.','Instalação concluída.'],
    pl:['Przygotowywanie instalacji…','Trwa instalacja','Nie odłączaj kabla USB.','Instalacja zakończona.']
  };
  const words=()=>copy[doc.documentElement.lang]||copy.en;
  const dialog=doc.createElement('dialog');
  dialog.id='desktopInstall';
  dialog.setAttribute('aria-labelledby','desktopInstallLabel');
  dialog.style.cssText='max-width:min(420px,90vw);border:1px solid var(--sr-line);border-radius:20px;padding:26px;text-align:center;background:var(--sr-card);color:var(--sr-ink)';
  const label=doc.createElement('strong');
  label.id='desktopInstallLabel';
  label.setAttribute('role','status');
  const bar=doc.createElement('progress');
  bar.max=100;
  bar.setAttribute('aria-labelledby',label.id);
  bar.style.cssText='display:block;width:100%;margin:16px 0;accent-color:var(--sr-blue)';
  const hint=doc.createElement('span');
  dialog.append(label,bar,hint);
  dialog.oncancel=e=>e.preventDefault();
  doc.body.append(dialog);
  return {
    begin(){
      bar.removeAttribute('value');
      label.textContent=words()[0];
      hint.textContent=words()[2];
      dialog.showModal();
    },
    update(value){
      if(!dialog.open || !Number.isInteger(value) || value<0 || value>100)return;
      bar.value=value;
      label.textContent=words()[1]+' · '+value+' %';
    },
    success:()=>words()[3],
    end(){dialog.close();}
  };
}
function installer(doc) {
  connection.attach(doc.defaultView);
  const component=doc.querySelector('esp-web-install-button');
  const activate=doc.getElementById('usbInstallActivate');
  const status=doc.createElement('p');
  status.id='desktopFlashStatus';
  status.setAttribute('role','status');
  status.style.cssText='text-align:center;color:var(--sr-ink);font-weight:600';
  doc.getElementById('flashAction').after(status);
  doc.querySelector('#usbBox .footer')?.remove();
  const feedback=installProgress(doc);
  activate.addEventListener('click',async event=>{
    if (!event.isTrusted || installing || activate.disabled || !component.manifest) return;
    installing=true;
    const frame=doc.defaultView;
    const source=component.manifest;
    const before=activate.textContent;
    const update=e=>feedback.update(e.detail);
    activate.disabled=true;
    status.textContent='';
    let port;
    const unplug=e=>{if(e.target===port) desktopUSB.unplug();};
    try {
      port=await frame.navigator.serial.requestPort();
      frame.navigator.serial.addEventListener('disconnect',unplug);
      if (source!==component.manifest) throw Error('selection');
      feedback.begin();
      const payload=await prepareNative(doc,source);
      if (source!==component.manifest) throw Error('selection');
      addEventListener('usb-progress',update);
      const result=await desktopUSB.install(payload);
      if (result==='done') status.textContent='✓ '+feedback.success();
      else if (result==='cancelled') status.textContent=frame.t('usbCancelled');
      else if (result==='layout') status.textContent=frame.t('usbUnsafe');
      else status.textContent=(usbErrors[doc.documentElement.lang]||usbErrors.en);
    } catch(error) {
      status.textContent=error.name==='NotFoundError' ? frame.t('usbCancelled') :
        (usbErrors[doc.documentElement.lang]||usbErrors.en);
    } finally {
      removeEventListener('usb-progress',update);
      frame.navigator.serial.removeEventListener('disconnect',unplug);
      feedback.end();
      activate.textContent=before;
      const erase=doc.getElementById('usbErase');
      if (erase.checked) {
        erase.checked=false;
        erase.dispatchEvent(new Event('change'));
      }
      activate.disabled=!component.manifest;
      installing=false;
    }
  });
  const back=doc.createElement('button');
  back.type='button';
  back.id='desktopBack';
  back.title='Dashboard';
  back.style.cssText='order:-2;min-height:42px;width:auto;margin:0;padding:0 15px;border:1px solid var(--sr-line);border-radius:12px;background:var(--sr-soft);color:var(--sr-blue);font:700 14px Manrope,system-ui,sans-serif;cursor:pointer';
  back.onclick=()=>show({page:'dashboard'});
  doc.querySelector('.sr-mast .header-controls').prepend(back);
  return words=>{back.textContent='← '+words[1];};
}

function ready(frame,page) {
  const doc = frame.contentDocument;
  // Send project links through Electron's window-open policy instead of
  // navigating the device's iframe away from its active session.
  for (const link of doc.querySelectorAll('.sr-project-links a')) {
    link.target='_blank';
    link.rel='noopener noreferrer';
  }
  for (const stamp of doc.querySelectorAll('#splashDeployInfo, #deployInfo')) {
    const version=doc.createElement('small');
    version.className='deploy-info desktop-version';
    version.textContent='Smart Rosary Desktop · v'+window.desktopVersion;
    stamp.replaceWith(version);
  }
  const translate = page==='dashboard' ? dashboard(doc) : page==='installer' ? installer(doc) : ()=>{};
  function language() {
    const lang=doc.documentElement.lang;
    if (frame===active) document.documentElement.lang=lang;
    translate(labels[lang] || labels.en);
  }
  language();
  new MutationObserver(language).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
  doc.addEventListener('sr-theme',()=>theme(doc));
  frame.contentWindow.addEventListener('storage',e=>{if(e.key==='dashboard-theme')theme(doc);});
  theme(doc);
}

function show({page,search='',hash=''}) {
  if (installing || !Object.hasOwn(pages,page) || document.querySelector('#desktopChooser[open]')) return;
  if (active?.id==='installer' && active.contentDocument.querySelector('#globalProg.is-active,ewt-install-dialog')) return;
  let frame=frames.get(page);
  if (page==='installer' && connection?.kind() && installerSession!==connection.session()) {
    // A previous board's selection, especially erase, must never carry over.
    frame?.remove();
    frame=null;
    installerSession=connection.session();
  }
  if (!frame) {
    const url=new URL(pages[page]+search+hash,location.href);
    if (page!=='dashboard') url.searchParams.set('lang',document.documentElement.lang);
    if (page==='installer' && connection?.kind()) {
      if (hardware) url.searchParams.set('device',hardware);
      url.searchParams.set('setup','existing');
      url.hash=connection.kind()==='USB' ? 'usbBox' : 'otaFwBox';
    }
    frame=document.createElement('iframe');
    frame.id=page;
    frame.allow='serial; bluetooth; screen-wake-lock; clipboard-write';
    frame.title=page;
    frame.onload=()=>ready(frame,page);
    frame.src=url.href;
    frames.set(page,frame);
    document.body.append(frame);
  } else {
    document.documentElement.lang=frame.contentDocument.documentElement.lang;
    if (page==='dashboard' && /^#[a-zA-Z]+Title$/.test(hash)) frame.contentWindow.location.hash=hash;
  }
  active=frame;
  for (const child of frames.values()) child.hidden=child!==frame;
  document.title='Smart Rosary · '+({dashboard:'Dashboard',installer:'Installer',files:'File Manager'})[page];
  frame.focus();
}
addEventListener('desktop-page',e=>show(JSON.parse(e.detail)));
show({page:'dashboard'});
