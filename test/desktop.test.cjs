const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {EventEmitter} = require('node:events');
const handoff = require('../src/desktop/handoff.js');
const devices = require('../src/devices.cjs');
const {base,pages,asset,bundled,route,allowNetwork} = require('../src/policy.cjs');

test('packaged web projects match the submodule builds',()=>{
  const {smartrosarySources} = require('../package.json');
  for (const [page,files] of Object.entries({
    dashboard:['index.html','js/main.js','js/dashboard-tools.js','js/webmcp.js','design/site.js'],
    installer:['index.html','version.js','usb-install.json','vendor/esp-web-tools/install-button.js',
      ...['','s3/','s3-amoled-1-8-portrait/','s3-amoled-1-8-landscape/'].map(dir=>'firmware/'+dir+'firmware.bin')],
    'smartrosary-filemanager':['index.html','THIRD-PARTY.txt']
  })) for (const file of files) {
    const source = fs.readFileSync(path.join(smartrosarySources[page],'dist',file));
    assert.ok(source.length && source.equals(fs.readFileSync(path.join('web',page,file))),page+'/'+file);
  }
});

test('only mapped resources, expected links and public media',()=>{
  const root=path.resolve('web');
  assert.equal(asset(root,pages.installer+'?lang=de'),path.join(root,'installer/index.html'));
  assert.equal(asset(root,bundled('https://drlechk.github.io/smartrosary-web-installer/version.js')),path.join(root,'installer/version.js'));
  for (const value of ['dashboard/..%2f../LICENSE','installer/.git','installer/%5c..%5csecret','dashboard/%zz','other/index.html'])
    assert.equal(asset(root,base+value),undefined);
  assert.deepEqual(route('https://drlechk.github.io/smartrosary-web-installer/?lang=pl#usbBox'),{page:'installer',search:'?lang=pl',hash:'#usbBox'});
  for (const value of ['file:///tmp/x','javascript:alert(1)','https://user@evil.example','http://example.org']) assert.equal(route(value),undefined);
  const audio={url:'https://drlechk.github.io/smartrosary-audio/audio-data.json',method:'GET',destination:''};
  assert.ok(allowNetwork(audio));
  assert.ok(!allowNetwork({...audio,destination:'script'}));
});

for (const kind of ['USB','Bluetooth']) {
  function fixture() {
    const device = kind==='USB' ? {readable:{}} : {gatt:{connected:true}};
    const button={dataset:{connected:'true'},click(){
      button.disabled=true;
      setImmediate(()=>{
        if (kind==='USB') device.readable=null;
        else device.gatt.connected=false;
        button.dataset.connected='false';
        button.disabled=false;
      });
    }};
    const method=kind==='USB'?'requestPort':'requestDevice';
    const api=kind==='USB'?'serial':'bluetooth';
    const adapter=value=>({[method]:async()=>value});
    const dashboard={document:{getElementById:()=>button,querySelector:()=>null},navigator:{[api]:adapter(device)}};
    const installer={navigator:{userActivation:{isActive:true},[api]:adapter('picker')}};
    const link=handoff(dashboard);
    link.attach(installer);
    return {link,button,installer,device,activate:()=>dashboard.navigator[api][method](),take:()=>installer.navigator[api][method]()};
  }

  test(kind+' on window close only drains a live serial session',async()=>{
    const f=fixture();
    await f.activate();
    await Promise.all([f.link.release(),f.link.release()]);
    assert.equal(f.link.kind(),kind==='USB'?null:kind);
    if(kind==='USB')assert.equal(f.device.readable,null);
  });
  test(kind+' waits for release and hands off exactly the selected object once',async()=>{
    const f=fixture();
    await f.activate();
    assert.equal(f.link.kind(),kind);
    const first=f.take();
    await assert.rejects(f.take(),{name:'InvalidStateError'});
    assert.equal(await first,f.device);
    assert.equal(f.button.dataset.connected,'false');
    assert.equal(await f.take(),'picker');
  });
  test(kind+' requires an action, preserves busy sessions and ignores stale choices',async()=>{
    const f=fixture();
    await f.activate();
    f.installer.navigator.userActivation.isActive=false;
    await assert.rejects(f.take(),{name:'NotAllowedError'});
    f.installer.navigator.userActivation.isActive=true;
    f.button.disabled=true;
    await assert.rejects(f.take(),{name:'InvalidStateError'});
    assert.equal(f.link.kind(),kind);
    f.button.dataset.connected='false';
    assert.equal(await f.take(),'picker');
  });
}

test('chooser rejects wrong senders and unplugged ports and cancels on teardown',()=>{
  const session=new EventEmitter(),ipc=new EventEmitter(),wc=new EventEmitter();
  wc.isDestroyed=()=>false;
  let token;
  wc.send=(_,kind,revision)=>{token=revision;};
  devices(session,ipc,s=>s===wc)(wc);
  const event={preventDefault(){}};
  const replies=[];
  const done=id=>replies.push(id);
  const port={portName:'USB',portId:'test'};
  session.emit('select-serial-port',event,[port],wc,done);
  const stale=token;
  ipc.emit('choose',{sender:{}},token,0);
  session.emit('serial-port-removed',event,port,wc);
  ipc.emit('choose',{sender:wc},stale,0);
  assert.deepEqual(replies,[]);
  session.emit('serial-port-added',event,port,wc);
  ipc.emit('choose',{sender:wc},token,0);
  wc.emit('select-bluetooth-device',event,[{deviceId:'mock',deviceName:'Rosary'}],done);
  wc.emit('destroyed');
  assert.deepEqual(replies,['test','']);
});

test('MCP exports stay private to the application menu and match the pinned skill',()=>{
  const {mcp}=require('../package.json').smartrosarySources;
  for (const [file,dir] of [['smartrosary-codex.zip','dist'],['smartrosary-webmcp.zip','skills']]) {
    assert.ok(fs.readFileSync(path.join(mcp,dir,file)).equals(fs.readFileSync('web/mcp/'+file)));
    assert.equal(asset('web',base+'mcp/'+file),undefined);
  }
});

test('DMG uses a separate macOS volume icon, keeping the application icon independent',()=>{
  const {build}=require('../package.json');
  assert.equal(build.dmg.icon,'build/volume.icns');
  const bytes=fs.readFileSync(build.dmg.icon);
  assert.equal(bytes.toString('ascii',0,4),'icns');
  assert.equal(bytes.readUInt32BE(4),bytes.length);
  assert.notEqual(build.mac.icon,build.dmg.icon);
});
