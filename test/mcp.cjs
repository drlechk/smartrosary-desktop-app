const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const readline = require('node:readline');
const {Menu} = require('electron');

module.exports=async function bridge(host,run,until) {
  assert.equal(Menu.getApplicationMenu().getMenuItemById('mcp').submenu.items.length,2);
  const server=spawn(process.execPath,['web/mcp/server.mjs'],{
    env:{...process.env,ELECTRON_RUN_AS_NODE:'1'},stdio:['pipe','pipe','inherit']
  });
  const reader=readline.createInterface({input:server.stdout})[Symbol.asyncIterator]();
  let id=0;
  async function send(method,params,notify=false) {
    server.stdin.write(JSON.stringify({jsonrpc:'2.0',id:notify?undefined:++id,method,params})+'\n');
    if (!notify) return JSON.parse((await reader.next()).value).result;
  }
  async function call(name) {
    return JSON.parse((await send('tools/call',{name,arguments:{}})).content[0].text);
  }
  async function click(selector) {
    const [x,y]=await run(`(()=>{const r=d.querySelector('${selector}').getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})()`);
    for (const type of ['mouseDown','mouseUp']) host.webContents.sendInputEvent({type,x,y,button:'left',clickCount:1});
  }
  try {
    await send('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'smoke',version:'1'}});
    await send('notifications/initialized',{},true);
    assert.equal((await send('tools/list',{})).tools.length,15);
    const {code}=await call('smartrosary_pair');
    // Keep the real renderer and server. Replace only the connected device callbacks.
    await run(`d.defaultView.eval(\`(async()=>{
      document.body.innerHTML='<section id="webmcpCard" style="position:fixed;inset:0;background:white;z-index:10000"><input style="appearance:auto;position:static;width:32px;height:32px;opacity:1" type="checkbox" id="webmcpAccess">'+['title','scope','share','state','guide'].map(id=>'<span id="webmcp-'+id+'"></span>').join('')+'</section>';
      const {initWebMCP}=await import('/dashboard/js/webmcp.js');
      window.checkMcp=initWebMCP({lang:()=>'en',status:()=>({batteryPercent:81,sdReady:false})});
      checkMcp.connect(()=>true);
    })()\`)`);
    await click('#webmcpAccess');
    await until(()=>run('!d.querySelector("#webmcpBridge").hidden'),'WebMCP session');
    await run('d.querySelector("#webmcpBridge").open=true;d.querySelector("#webmcpCode").value='+JSON.stringify(code)+';void 0');
    await click('#webmcpBridge button');
    await until(()=>run('d.querySelector("#webmcpBridge span").textContent==="Connected"'),'desktop pairing');
    assert.deepEqual(await call('smartrosary_device_status'),{batteryPercent:81,sdReady:false});
    await click('#webmcpAccess');
    await until(async()=>(await call('smartrosary_device_status')).status==='not_paired','revocation');
  } finally {server.kill();}
};
