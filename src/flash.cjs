const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const {createHash} = require('node:crypto');
const {pathToFileURL} = require('node:url');
const vm = require('node:vm');

const targets = {
  'esp32-c3-01':'',
  'esp32-s3-touch-amoled-1-75':'s3/',
  'esp32-s3-touch-amoled-1-8-portrait':'s3-amoled-1-8-portrait/',
  'esp32-s3-touch-amoled-1-8-landscape':'s3-amoled-1-8-landscape/'
};
function check(value) { if (!value) throw Error('layout'); }
function serialPath(name,platform=process.platform) {
  if (typeof name !== 'string') throw Error('port');
  if (platform==='win32' && /^COM[1-9]\d*$/i.test(name)) return name;
  const leaf = name.replace(/^\/dev\//,'');
  if (platform==='linux' && /^tty(ACM|USB)\d+$/.test(leaf)) return '/dev/'+leaf;
  if (platform==='darwin' && /^(cu|tty)\.[\w.-]+$/.test(leaf)) return '/dev/'+leaf;
  throw Error('port');
}

// Only the bundled executable and internally built arguments are permitted.
// Never log device output, MAC addresses, temporary files or application data.
function invoke(tool,args,cwd,progress) {
  return new Promise((resolve,reject)=>{
    const child=spawn(tool,args,{cwd,windowsHide:true,stdio:['ignore','pipe','pipe']});
    child.once('error',()=>reject(Error('tool')));
    child.once('close',code=>code===0 ? resolve() : reject(Error('device')));
    // esptool may split a percentage across pipe chunks, or emit several
    // updates per chunk. Keep only the unfinished numeric suffix.
    for(const stream of [child.stdout,child.stderr]){
      let pending='';
      stream.on('data',chunk=>{
        const text=pending+chunk.toString();
        for(const m of text.matchAll(/(\d{1,3}(?:\.\d+)?)\s*%/g)){
          if(Number(m[1])<=100)progress(Number(m[1]));
        }
        pending=text.match(/\d{1,3}(?:\.\d*)?\s*$/)?.[0].slice(-12) || '';
      });
    }
  });
}

function partitions(table) {
  const ranges = new Map();
  for (let at=0; at+32<=table.length && table.readUInt16LE(at)===0x50aa; at+=32) {
    const name=table.toString('ascii',at+12,at+28).split('\0')[0];
    ranges.set(name,{address:table.readUInt32LE(at+4),size:table.readUInt32LE(at+8)});
  }
  return ranges;
}
const digest=bytes=>createHash('md5').update(bytes).digest('hex');
const hex=n=>'0x'+n.toString(16);
async function plan(root,input) {
  const {model,partial,erase,parts,months}=input;
  check(Object.hasOwn(targets,model) && typeof partial==='boolean' && typeof erase==='boolean');
  check(!(partial && erase) && Array.isArray(parts) && parts.length>=1 && parts.length<=9);
  const family=targets[model] ? 'ESP32-S3':'ESP32-C3';
  const firmware='firmware/'+targets[model];
  const get=relative=>fs.readFile(path.join(root,relative));
  const table=await get(firmware+'partitions.bin');
  const layout=partitions(table);
  const permitted=new Map();
  const required=new Set();
  for (const [address,name] of [[0,'bootloader'],[0x8000,'partitions'],[0xe000,'boot_app0'],[0x10000,'firmware']]) {
    if (!partial || name==='firmware') permitted.set(address,{name,source:firmware+name+'.bin'});
    if (!partial) required.add(address);
  }
  for (const name of ['nvslang','nvsints','wallpaper','audio-rosary']) {
    const part=layout.get(name);
    if (!part) continue;
    permitted.set(part.address,{name,size:part.size});
    if (!partial && name!=='nvsints') required.add(part.address);
  }
  const files=[];
  for (const {offset,bytes} of parts) {
    const rule=permitted.get(offset);
    check(rule && bytes instanceof Uint8Array && bytes.length>0);
    permitted.delete(offset);
    required.delete(offset);
    const data=Buffer.from(bytes);
    if (rule.source) check(data.equals(await get(rule.source)));
    else check(data.length===rule.size);
    files.push({address:offset,data,name:rule.name});
  }
  check(!required.size);
  // Load the pin's own NVS builder, merge rules and factory layout validator.
  const window={};
  vm.runInNewContext((await get('intentions-nvs.js')).toString(),
    {window,TextEncoder,TextDecoder,Uint8Array,DataView,ArrayBuffer});
  const factory=await import(pathToFileURL(path.join(root,'factory-defaults.js')).href);
  const prefs=factory.checkLayout(model,table.toString('latin1'));
  if (erase) {
    const defaults=JSON.parse(await get('factory-defaults.json'));
    const bytes=factory.buildPreferences(defaults,model,window.SmartRosaryNvsBuilder,months);
    files.push({name:'nvsprefs',address:prefs,data:Buffer.from(bytes)});
  }
  return {files,family,table,merge:window.IntentionsNVS.mergeInstalled};
}

async function flash({root,input,port,tool,confirm,progress,run=invoke}) {
  const device=serialPath(port.name);
  const {files,family,table,merge}=await plan(root,input);
  const chip=family.toLowerCase().replace('-','');
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'smartrosary-'));
  // The tool reports per-file progress, including preliminary reads. Only
  // count the final write, weighted by image size. Reserve completion for exit 0.
  let index=0, written=0, last=-1;
  const total=files.reduce((sum,f)=>sum+f.data.length,0);
  function transfer(percent){
    if (!files[index] || !Number.isFinite(percent) || percent<0 || percent>100) return;
    const size=files[index].data.length;
    const value=Math.min(99,Math.floor((written*100+size*percent)/total));
    if(value>last){last=value;progress?.(value);}
    if(percent===100){index++;written+=size;}
  }
  const command=(...args)=>{
    if (!port.valid()) throw Error('port');
    return run(tool,['--chip',chip,'--port',device,'--baud','460800',...args],temp,
      args[0]==='write-flash' ? transfer : ()=>{});
  };
  async function read(address,size) {
    const name=path.join(temp,'read-'+address+'.bin');
    await command('read-flash',hex(address),hex(size),name);
    const bytes=await fs.readFile(name);
    check(bytes.length===size);
    return bytes;
  }
  try {
    // Chip mismatch is rejected by esptool. Never convert a partial update
    // into an erase when a factory board or unknown table is found.
    const installed=await read(0x8000,table.length);
    if (!input.erase) check(installed.equals(table));
    if (input.partial) {
      const {prepareUsbUpdate}=await import(pathToFileURL(path.join(root,'vendor/esp-web-tools/smartrosary-usb.js')).href);
      // Adapt the checked CLI read to the Installer's verified OTA-slot reader.
      // verify-flash performs a separate device comparison before slot selection.
      let verified;
      const loader={
        IS_STUB:true,chip:{CHIP_NAME:family},
        async readFlash(address,size) {
          check(address===0xe000 && size===8192);
          const data=await read(address,size);
          await command('verify-flash',hex(address),path.join(temp,'read-'+address+'.bin'));
          verified=digest(data);
          return data;
        },
        transport:{async *read(){yield Buffer.from(verified,'hex');}},
        toHex:value=>value.toString('hex'),
        flashMd5sum:address=>address===0x8000 ? digest(installed) : verified
      };
      const update=files.map(f=>({address:f.address,data:f.data.toString('latin1')}));
      await prepareUsbUpdate(loader,update,false);
      update.forEach((f,i)=>{files[i].address=f.address;});
    }
    const intentions=files.find(f=>f.name==='nvsints');
    if (!input.erase && intentions) {
      const existing=await read(intentions.address,intentions.data.length);
      const merged=merge(new Uint8Array(existing),new Uint8Array(intentions.data));
      check(merged.length===intentions.data.length);
      intentions.data=Buffer.from(merged);
    }
    files.sort((a,b)=>a.address-b.address);
    const args=[];
    for (const file of files) {
      const name=path.join(temp,file.name+'.bin');
      await fs.writeFile(name,file.data,{flag:'wx',mode:0o600});
      args.push(hex(file.address),name);
    }
    if (!await confirm({model:input.model,port:device,erase:input.erase,files:files.map(f=>f.name)})) return 'cancelled';
    transfer(0);
    await command('write-flash',...(input.erase?['--erase-all']:[]),...args);
    progress?.(100);
    return 'done';
  } finally { await fs.rm(temp,{recursive:true,force:true}); }
}
module.exports={plan,flash,serialPath,targets};
