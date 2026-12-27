const {ipcRenderer,contextBridge} = require('electron');
contextBridge.exposeInMainWorld('desktopUpdate',()=>ipcRenderer.invoke('desktop-update'));
contextBridge.exposeInMainWorld('desktopVersion',
  process.argv.find(arg=>arg.startsWith('--rosary-version='))?.split('=')[1]);
contextBridge.exposeInMainWorld('desktopUSB',{
  install:input=>ipcRenderer.invoke('usb-install',input),
  unplug:()=>ipcRenderer.send('unplug')
});
ipcRenderer.on('usb-progress',(_event,n)=>window.dispatchEvent(new CustomEvent('usb-progress',{detail:n})));
const strings = {
  de: ['Installer','Gerät auswählen','Suche nach Geräten …','Abbrechen'],
  en: ['Installer','Select a device','Searching for devices …','Cancel'],
  pl: ['Instalator','Wybierz urządzenie','Wyszukiwanie urządzeń …','Anuluj'],
  es: ['Instalador','Selecciona un dispositivo','Buscando dispositivos …','Cancelar'],
  fr: ['Installation','Choisir un appareil','Recherche d’appareils …','Annuler'],
  pt: ['Instalador','Selecionar dispositivo','A procurar dispositivos …','Cancelar'],
  it: ['Installazione','Scegli un dispositivo','Ricerca dispositivi …','Annulla'],
  la: ['Installatio','Elige instrumentum','Instrumenta quaeruntur …','Rescinde']
};
function copy() { return strings[document.documentElement.lang] || strings.en; }

ipcRenderer.on('page', (_event, target) => {
  window.dispatchEvent(new CustomEvent('desktop-page',{detail:JSON.stringify(target)}));
});
window.addEventListener('desktop-theme', event => ipcRenderer.send('theme',event.detail));

const hints = {
  de:['Wähle den USB-Port des Rosary, oft „USB JTAG/Serial“ oder „usbmodem“. Ziehe bei Unsicherheit das Kabel kurz ab und stecke es wieder ein.','Wähle „rosary-…“ mit dem Namen deines Geräts.'],
  en:['Select the Rosary USB port, often USB JTAG/Serial or usbmodem. Reconnect its cable to identify the port.','Select the rosary-… entry matching your device.'],
  pl:['Wybierz port różańca USB JTAG/Serial lub usbmodem.','Wybierz swój różaniec o nazwie rosary-…'],
  es:['Elige el puerto del rosario, USB JTAG/Serial o usbmodem.','Elige la entrada rosary-… de tu dispositivo.'],
  fr:['Choisissez le port du chapelet, USB JTAG/Serial ou usbmodem.','Choisissez le nom rosary-… de votre appareil.'],
  pt:['Selecione a porta do rosário, USB JTAG/Serial ou usbmodem.','Selecione o nome rosary-… do seu dispositivo.'],
  it:['Scegli la porta del rosario, USB JTAG/Serial o usbmodem.','Scegli il nome rosary-… del tuo dispositivo.'],
  la:['Elige portum USB JTAG/Serial vel usbmodem.','Elige nomen rosary-… instrumenti tui.']
};
let picker, content;
ipcRenderer.on('chooser-close', () => {
  picker?.close();
  picker?.remove();
  picker = null;
});
ipcRenderer.on('chooser', (_event, kind, token, labels) => {
  const [,title,search,cancel] = copy();
  if (!picker) {
    picker = document.createElement('dialog');
    picker.id = 'desktopChooser';
    picker.style.cssText = 'color-scheme:inherit;background:Canvas;color:CanvasText;border:none;border-radius:18px;padding:24px;width:min(380px,80vw);box-shadow:0 12px 70px #0005;font:16px system-ui';
    const container = document.createElement('div');
    content = container.attachShadow({mode:'closed'});
    picker.append(container);
    document.body.append(picker);
    picker.showModal();
  }
  const heading = document.createElement('strong');
  heading.textContent = kind + ' · ' + title;
  picker.setAttribute('aria-label',heading.textContent);
  const hint = document.createElement('p');
  hint.textContent = (hints[document.documentElement.lang] || hints.en)[kind === 'USB' ? 0 : 1];
  hint.style.cssText = 'font-size:14px;line-height:1.5';
  content.replaceChildren(heading,hint);
  const choose = index => ipcRenderer.send('choose',token,index);
  picker.oncancel = event => { event.preventDefault(); choose(-1); };
  if (!labels.length) {
    const status = document.createElement('p');
    status.textContent = search;
    content.append(status);
  }
  function option(label, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.cssText = 'display:block;width:100%;margin-top:12px;padding:12px;border:1px solid #788da677;border-radius:10px;font:inherit;cursor:pointer;overflow-wrap:anywhere;white-space:normal;background:' + (index < 0 ? 'transparent;color:inherit' : '#135b99;color:white');
    button.textContent = label;
    button.onclick = event => { if (event.isTrusted) choose(index); };
    content.append(button);
  }
  labels.forEach(option);
  option(cancel,-1);
  content.lastChild.focus();
});

window.addEventListener('DOMContentLoaded',()=>{
  const sendLanguage=()=>ipcRenderer.send('language',document.documentElement.lang);
  new MutationObserver(sendLanguage).observe(document.documentElement,{attributeFilter:['lang']});
  sendLanguage();
});
