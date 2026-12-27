const {app, BrowserWindow, Menu, session, ipcMain, protocol, net, shell, dialog, nativeTheme} = require('electron');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {base, asset, route, bundled, allowNetwork} = require('./policy.cjs');
const devices = require('./devices.cjs');

const smoke = !app.isPackaged && process.argv.includes('--smoke');
const root = path.join(app.isPackaged ? process.resourcesPath : path.resolve(__dirname,'..'), 'web');
let host;
const openedLinks = [];

const mac = process.platform === 'darwin';
const {flash,plan} = require('./flash.cjs');
const platform = {win32:'win',linux:'linux',darwin:'mac'}[process.platform];
const tool = path.join(app.isPackaged ? path.join(process.resourcesPath,'native') :
  path.resolve(__dirname,'../native',platform+'-'+process.arch),platform==='win'?'esptool.exe':'esptool');
let bind, selection, writing=false;
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-features','WebBluetooth');
const icons = app.isPackaged ? path.join(process.resourcesPath,'icons') : path.resolve(__dirname,'../build');
if (process.platform === 'win32') app.setAppUserModelId('net.smartrosary.desktop');
if (smoke) app.setPath('userData',require('node:fs').mkdtempSync(path.join(app.getPath('temp'),'rosary-test-')));

// Test windows never share a user profile or appear as another Dock app.
if (mac && smoke) app.dock.hide();
const primary = smoke || app.requestSingleInstanceLock();
if (!primary) {
  if (mac) app.dock.hide();
  app.quit();
} else if (!smoke) {
  app.on('second-instance',()=>{
    if (!host || host.isDestroyed()) {
      if (app.isReady() && !quitting) void createWindow();
      return;
    }
    if (host.isMinimized()) host.restore();
    host.show();
    host.focus();
  });
}

const usbLabels={
  de:['Abbrechen','Auswahl installieren','Alle Daten löschen und installieren'],
  en:['Cancel','Install selection','Erase all data and install'],
  pl:['Anuluj','Zainstaluj wybrane','Usuń wszystkie dane i zainstaluj'],
  es:['Cancelar','Instalar selección','Borrar todos los datos e instalar'],
  fr:['Annuler','Installer la sélection','Tout effacer et installer'],
  it:['Annulla','Installa selezione','Cancella tutti i dati e installa'],
  pt:['Cancelar','Instalar seleção','Apagar todos os dados e instalar']
};
function trusted(sender) {
  return host && sender === host.webContents && !sender.isDestroyed() && sender.getURL() === base+'desktop/index.html';
}

function navigate(value) {
  const target = route(value);
  if (target?.page) open(target.page, target);
  else if (target?.external && smoke) openedLinks.push(target.external);
  else if (target?.external) shell.openExternal(target.external).catch(() => dialog.showErrorBox('Smart Rosary',menuLabels[locale][3]));
}

function createWindow() {
  host = new BrowserWindow({
    width:1280, height:880, minWidth:730, minHeight:560, show:false,
    title:'Smart Rosary', backgroundColor:nativeTheme.shouldUseDarkColors ? '#102743' : '#e6f4ff',
    icon:path.join(icons, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences:{sandbox:true, contextIsolation:true, nodeIntegration:false, backgroundThrottling:false,
      additionalArguments:['--rosary-version='+app.getVersion()],
      preload:path.join(__dirname,'preload.cjs'), devTools:!app.isPackaged}
  });
  const wc = host.webContents;
  const current = host;
  let draining = false, drained = false;
  current.on('close', event=>{
    if (drained) return;
    event.preventDefault();
    if (writing || draining) return;
    draining = true;
    // Keep the frame alive for the final USB acknowledgement. A crashed
    // renderer or unplugged device must never trap the user in this window.
    const finish = ()=>{
      if (drained || current.isDestroyed()) return;
      clearTimeout(deadline);
      if (writing) { draining = false; return; }
      drained = true;
      if (quitting) app.quit();
      else current.close();
    };
    const deadline = setTimeout(finish,3500);
    if (!trusted(wc) || wc.isCrashed()) return finish();
    wc.executeJavaScript('connection?.release()').then(finish,finish);
  });
  host.on('closed',()=>{ host=null; selection=null; });
  host.once('ready-to-show',()=>{ if (!smoke) host.show(); });
  wc.setWindowOpenHandler(({url}) => { navigate(url); return {action:'deny'}; });
  wc.on('will-navigate', event => { event.preventDefault(); navigate(event.url); });
  wc.on('will-attach-webview', event => event.preventDefault());
  bind(wc);
  if (smoke) wc.on('console-message', details => {
    if (details.level === 'error') console.error(details.message.slice(0,200));
  });
  return host.loadURL(base+'desktop/index.html');
}

async function open(page, {search='',hash=''} = {}) {
  if (!host) await createWindow();
  host.webContents.send('page', {page,search,hash});
}

const menuLabels={
  de:['Dashboard','Installer','Downloads und Installation','Link konnte nicht geöffnet werden.'],
  en:['Dashboard','Installer','Downloads and installation','Cannot open link.'],
  pl:['Panel','Instalator','Pobieranie i instalacja','Nie można otworzyć odnośnika.'],
  fr:['Tableau de bord','Installation','Téléchargement et installation','Impossible d’ouvrir le lien.'],
  es:['Panel','Instalador','Descargas e instalación','No se puede abrir el enlace.'],
  pt:['Painel','Instalador','Transferências e instalação','Não foi possível abrir a ligação.']
};
let locale='en';
function menu(lang='en') {
  locale=Object.hasOwn(menuLabels,lang)?lang:'en';
  const [dashboard,installer,downloads]=menuLabels[locale];
  const template = [
    ...(mac ? [{role:'appMenu'}] : []),
    {label:'Smart Rosary', submenu:[
      {label:dashboard, accelerator:'CmdOrCtrl+1', click:()=>open('dashboard')},
      {id:'installer', label:installer, accelerator:'CmdOrCtrl+2', click:()=>open('installer')},
      {id:'mcp',label:'MCP && Skill',submenu:['smartrosary-codex.zip','smartrosary-webmcp.zip'].map(name=>({
        label:name,click:async()=>{
          const {filePath,canceled}=await dialog.showSaveDialog(host,{defaultPath:path.join(app.getPath('downloads'),name),filters:[{name:'ZIP',extensions:['zip']}]});
          if (!canceled && filePath) await require('node:fs/promises').copyFile(path.join(root,'mcp',name),filePath)
            .catch(error=>dialog.showErrorBox('Smart Rosary',error.message));
        }
      }))},
      {id:'downloads',label:downloads,click:()=>navigate('https://drlechk.github.io/smartrosary-desktop-app/'+locale+'.html')},
      {type:'separator'}, {role:'close'}, ...(!mac ? [{role:'quit'}] : [])
    ]},
    {role:'editMenu'},
    {role:'viewMenu', submenu:[{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]},
    {role:'windowMenu'}
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

let quitting=false;
app.on('before-quit',event=>{
  if (writing) { event.preventDefault(); return; }
  quitting=true;
});
if (primary) app.whenReady().then(async () => {
  if (mac && smoke) app.setActivationPolicy('prohibited');
  const ses = session.defaultSession;
  // The firmware accepts localhost Dashboard origins. Electron serves this
  // origin internally, without binding a port or trusting a local HTTP server.
  async function local(request, url) {
    const resource = url.slice(base.length);
    if (url.startsWith(base) && resource.split('?')[0]==='installer/vendor/esp-web-tools/install-button.js')
      return net.fetch(pathToFileURL(path.join(__dirname,'desktop/native-button.js')).href);
    const file = url.startsWith(base) && ['desktop/index.html','desktop/shell.js','desktop/handoff.js'].includes(resource)
      ? path.join(__dirname,resource) : asset(root,url);
    if (!file || !['HEAD','GET'].includes(request.method)) return new Response(null,{status:404});
    const response = await net.fetch(pathToFileURL(file).href, {headers:request.headers})
      .catch(() => new Response(null,{status:404}));
    const headers = new Headers(response.headers);
    headers.set('Access-Control-Allow-Origin',new URL(base).origin);
    return new Response(request.method==='HEAD' ? null : response.body, {status:response.status,headers});
  }
  protocol.handle('http',request=>local(request,request.url));
  protocol.handle('https',request=>{
    const url = bundled(request.url);
    if (url) return local(request,url);
    if (smoke || !allowNetwork(request)) return new Response(null,{status:403});
    return net.fetch(request,{bypassCustomProtocolHandlers:true,redirect:'error',credentials:'omit'});
  });
  // A normal web page on localhost must never be treated as this packaged Dashboard.
  ses.webRequest.onBeforeSendHeaders({urls:['ws://*/*','wss://*/*']}, (details,done)=>{
    const {url,frame,webContents,requestHeaders}=details;
    if (url==='ws://192.168.4.1:8766/updates') return done({cancel:smoke});
    if (!trusted(webContents) || frame?.parent!==webContents.mainFrame ||
        frame.url.split(/[?#]/)[0]!==base+'dashboard/' ||
        !/^ws:\x2f\x2f127\.0\.0\.1:\d{4,5}\/smartrosary$/.test(url) ||
        +new URL(url).port<1024 || requestHeaders.Origin!==new URL(base).origin)
      return done({cancel:true});
    requestHeaders.Origin='smartrosary://desktop';
    done({requestHeaders});
  });
  let update;
  ipcMain.handle('desktop-update',event=>{
    if(!trusted(event.sender) || event.senderFrame!==event.sender.mainFrame) return null;
    if(smoke) return '9.10.0';
    return update ??= require('./update.cjs').checkUpdate(app.getVersion());
  });
  ipcMain.on('theme', ({sender}, theme) => {
    if (trusted(sender) && ['dark','light'].includes(theme)) nativeTheme.themeSource = theme;
  });
  const allow = (sender,permission) => trusted(sender) &&
    ['serial','screen-wake-lock','clipboard-sanitized-write','fullscreen'].includes(permission);
  ses.setPermissionCheckHandler(allow);
  ses.setPermissionRequestHandler(async (sender,permission,done)=>{
    if (!smoke && trusted(sender) && ['local-network','local-network-access'].includes(permission)) {
      const result = await dialog.showMessageBox(host,{
        message:'Smart Rosary · Wi-Fi (192.168.4.1)',buttons:['Cancel','OK'],cancelId:0,defaultId:0
      });
      return done(result.response===1 && trusted(sender));
    }
    done(allow(sender,permission));
  });
  bind = devices(ses,ipcMain,trusted,(sender,port)=>{ selection={sender,name:port.portName}; });
  ipcMain.on('unplug',({sender})=>{ if (trusted(sender)) selection=null; });
  ipcMain.handle('usb-install',async ({sender,senderFrame},input)=>{
    if (!trusted(sender) || senderFrame!==sender.mainFrame || writing) return 'busy';
    const installer=path.join(root,'installer');
    if (smoke) {
      await plan(installer,input);
      return 'simulated';
    }
    const current=selection;
    if (!current || current.sender!==sender) return 'port';
    writing=true;
    try {
      return await flash({
        root:installer,tool,input,
        port:{name:current.name,valid:()=>current===selection && trusted(sender)},
        progress:n=>{ if (trusted(sender)) sender.send('usb-progress',n); },
        confirm:async ({model,port,erase,files})=>{
          const labels=usbLabels[input.lang] || usbLabels.en;
          const parts={
            de:['System','Sprachen','Anliegen','Bilder','Audio','Werkseinstellungen'],
            en:['System','Languages','Intentions','Images','Audio','Factory settings'],
            es:['Sistema','Idiomas','Intenciones','Imágenes','Audio','Ajustes de fábrica'],
            fr:['Système','Langues','Intentions','Images','Audio','Réglages d’usine'],
            it:['Sistema','Lingue','Intenzioni','Immagini','Audio','Impostazioni di fabbrica'],
            pl:['System','Języki','Intencje','Obrazy','Dźwięk','Ustawienia fabryczne'],
            pt:['Sistema','Idiomas','Intenções','Imagens','Áudio','Definições de fábrica']
          };
          const names=parts[input.lang] || parts.en;
          const scope=['firmware','nvslang','nvsints','wallpaper','audio-rosary','nvsprefs']
            .flatMap((key,i)=>files.includes(key)?[names[i]]:[]);
          const display={'esp32-c3-01':'ESP32-C3 · 1.28″','esp32-s3-touch-amoled-1-75':'AMOLED · 1.75″',
            'esp32-s3-touch-amoled-1-8-portrait':'AMOLED · 1.8″ ↕','esp32-s3-touch-amoled-1-8-landscape':'AMOLED · 1.8″ ↔'};
          const result=await dialog.showMessageBox(host,{
            type:erase?'warning':'question',title:'Smart Rosary · USB',
            message:erase?labels[2]:labels[1],
            detail:[display[model] || model,port,scope.join(' · ')].join('\n'),
            buttons:[labels[0],erase?labels[2]:labels[1]],cancelId:0,defaultId:0,noLink:true
          });
          return result.response===1;
        }
      });
    } catch (error) {
      return ['port','layout','tool','device'].includes(error.message)?error.message:'invalid';
    } finally { selection=null;writing=false; }
  });
  ipcMain.on('language',({sender,senderFrame},lang)=>{
    if (trusted(sender) && senderFrame===sender.mainFrame && typeof lang==='string' && locale!==lang) menu(lang);
  });
  menu(app.getLocale().split('-')[0]);
  await createWindow();
  app.on('activate',()=>{ if (!host) createWindow(); });
  if (smoke) {
    await require('../test/smoke.cjs')(host,openedLinks);
    app.exit(0);
  }
}).catch(error=>{console.error(error);app.exit(1);});
app.on('window-all-closed',()=>{if (!mac || smoke) app.quit();});
