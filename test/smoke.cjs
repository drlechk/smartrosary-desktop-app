const assert = require('node:assert/strict');
const {Menu,nativeTheme,session,BrowserWindow} = require('electron');
const {setTimeout: delay} = require('node:timers/promises');
async function until(test, name) {
  for (let i=0; i<100; ++i) {
    if (await test()) return;
    await delay(80);
  }
  throw Error('Timed out waiting for '+name);
}
module.exports = async (host,openedLinks) => {
  const run = script => host.webContents.executeJavaScript(script,true);
  async function shot(name) {
    if (!process.env.ROSARY_PREVIEW) return;
    await delay(350);
    const image = await host.webContents.capturePage();
    require('node:fs').writeFileSync(process.env.ROSARY_PREVIEW+'/'+name+'.png',image.resize({width:850}).toPNG());
  }
  await run('window.d=document.getElementById("dashboard").contentDocument;void 0');
  await until(()=>run('d.querySelector("#dashboardSplash")?.dataset.phase==="idle" && !!d.querySelector("#desktopInstallerTab")'),'dashboard');
  assert.equal(await run('isSecureContext && !!d.defaultView.navigator.serial && !!d.defaultView.navigator.bluetooth && typeof require==="undefined"'),true);
  for (const mode of ['dark','light']) {
    nativeTheme.themeSource = mode;
    await delay(400);
    await until(async()=>await run('d.documentElement.dataset.srTheme')===mode,mode);
  }
  assert.equal(await run('d.defaultView.fetch("https://drlechk.github.io/smartrosary-web-installer/version.js").then(r=>r.text()).then(s=>s.includes("SMARTROSARY_VERSION"))'),true);
  await run('const fm=d.createElement("iframe");fm.src="../smartrosary-filemanager/?view=files";d.body.append(fm);void 0');
  await until(()=>run('typeof fm.contentWindow.mountRosaryFiles==="function"'),'SD file browser');
  await run('fm.remove()');
  for (const kind of ['USB','Bluetooth']) {
    let choice;
    const event = {preventDefault(){}};
    const callback = id => {choice=id;};
    if (kind==='USB') session.defaultSession.emit('select-serial-port',event,[],host.webContents,callback);
    else host.webContents.emit('select-bluetooth-device',event,[{deviceId:'mock',deviceName:'Rosary'}],callback);
    await until(()=>run('!!document.querySelector("#desktopChooser[open]")'),kind);
    await shot(kind);
    await run('document.querySelector("#desktopChooser").requestClose()');
    await until(()=>choice==='',kind+' cancellation');
  }
  await run('d.querySelector("#langSelect").value="de";d.querySelector("#langSelect").dispatchEvent(new Event("change"))');
  await until(()=>run('d.documentElement.lang==="de"'),'language');
  await until(()=>Menu.getApplicationMenu().getMenuItemById('downloads').label==='Downloads und Installation','localized desktop menu');
  Menu.getApplicationMenu().getMenuItemById('downloads').click();
  assert.equal(openedLinks.at(-1),'https://github.com/drlechk/smartrosary-desktop-app/releases');
  const version='Smart Rosary Desktop · v'+require('../package.json').version;
  assert.deepEqual(await run('Array.from(d.querySelectorAll(".desktop-version"),el=>el.textContent)'),[version,version]);
  for (const footer of ['.splash-footer','footer.footer']) {
    for (const [index,prefix] of ['','privacy-','about-'].entries()) {
      const count=openedLinks.length;
      await run('d.querySelectorAll("'+footer+' .sr-project-links a")['+index+'].click()');
      await until(()=>openedLinks.length>count,'browser link '+prefix);
      const destination=new URL(openedLinks[count]);
      assert.equal(destination.origin+destination.pathname,'https://drlechk.github.io/smartrosary/'+prefix+'de.html');
      assert.ok(!destination.search || destination.searchParams.get('lang')==='de');
      assert.equal(await run('d===document.getElementById("dashboard").contentDocument'),true);
    }
  }
  await shot('dashboard');
  await run('d.querySelector("#desktopInstaller").click()');
  await until(()=>run('window.i=document.getElementById("installer")?.contentDocument; i?.querySelector("#desktopBack")?.textContent==="← Zurück"'),'installer');
  assert.equal(await run('i.querySelector(".desktop-version").textContent'),version);
  assert.equal(await run('i.querySelectorAll("#firmwareHardware option").length'),4);
  assert.equal(await run('!!i.defaultView.navigator.serial && !!i.defaultView.navigator.bluetooth'),true);
  assert.equal(await run('i.defaultView.fetch("firmware/firmware.bin").then(r=>r.arrayBuffer()).then(b=>b.byteLength>100000)'),true);
  for (const [doc,mode] of [['i','dark'],['d','light']]) {
    await run(doc+'.querySelector("#sr-mode").click()');
    await until(async()=>await run('[d,i].every(doc=>doc.documentElement.dataset.srTheme==="'+mode+'" && doc.defaultView.getComputedStyle(doc.documentElement).colorScheme==="'+mode+'")') && nativeTheme.themeSource===mode,'shared '+mode);
    await shot('installer-'+mode);
  }
  await until(()=>run('!!i.querySelector("esp-web-install-button").manifest'),'USB manifest');
  assert.equal(await run('typeof i.defaultView.t'), 'function');
  assert.equal(await run('i.querySelector("esp-web-install-button").hasAttribute("install-supported")'),true);
  assert.equal(await run('prepareNative(i,i.querySelector("esp-web-install-button").manifest).then(input=>desktopUSB.install(input))'),'simulated');
  await run('i.querySelector("[data-install=full]").click()');
  await run('i.querySelector("#desktopBack").click()');
  await until(()=>run('!d.defaultView.frameElement.hidden && i.defaultView.frameElement.hidden'),'back');
  await run('d.querySelector("#dashboardSplash").close();d.body.style.minHeight="300vh";d.defaultView.scrollTo(0,480)');
  await delay(300);
  const [offset,top,bottom,nav] = await run('[d.defaultView.scrollY,d.querySelector("header").getBoundingClientRect().top,d.querySelector("header").getBoundingClientRect().bottom,d.querySelector("nav").getBoundingClientRect().top]');
  console.log('Scroll, header and tabs',offset,top,bottom,nav);
  assert.ok(offset>100 && top===0 && Math.abs(bottom-nav)<=1);
  await shot('pinned');
  await run('d.querySelector("#desktopInstallerTab").click()');
  assert.equal(await run('!i.defaultView.frameElement.hidden && !i.querySelector("main[data-choosing]")'),true);
  await run('i.querySelector("#desktopBack").click()');
  Menu.getApplicationMenu().getMenuItemById('installer').click();
  await until(()=>run('!i.defaultView.frameElement.hidden'),'menu');
  assert.equal(BrowserWindow.getAllWindows().length,1);
  console.log('Desktop smoke passed');
};
