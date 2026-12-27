const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {crc32} = require('node:zlib');
const {plan,flash,targets,serialPath} = require('../src/flash.cjs');
const root=path.resolve('web/installer');
const builds=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))).builds;
const read=file=>fs.readFileSync(path.join(root,file));
function setup(model) {
  const prefix='firmware/'+targets[model];
  const build=builds.find(b=>b.parts.some(p=>p.path===prefix+'firmware.bin'));
  const parts=build.parts.map(p=>({offset:p.offset,bytes:read(p.path)}));
  if (targets[model]) parts.push({offset:0xd3f000,bytes:read('audio/chatterbox/de-florian/audio-rosary.bin')});
  const table=read(prefix+'partitions.bin'), ota=read(prefix+'boot_app0.bin');
  const input={model,parts,partial:false,erase:true};
  const calls=[];
  const opts={root,input,port:{valid:()=>true,name:process.platform==='win32'?'COM12':
    process.platform==='darwin'?'cu.usbmodem12':'ttyACM0'},confirm:async()=>true,
    async run(tool,args,temp) {
      assert.equal(tool,undefined);
      assert.equal(args[1],targets[model]?'esp32s3':'esp32c3');
      calls.push(args);
      if (args.includes('read-flash')) {
        const address=Number(args.at(-3));
        const source = address===0x8000 ? table : address===0xe000 ? ota :
          read('intentions/'+model+'/nvs-intentions-duchowa-adopcja-de.bin');
        fs.writeFileSync(args.at(-1),source);
      }
      assert.ok(fs.existsSync(temp));
    }};
  const partial=()=>Object.assign(input,{erase:false,partial:true,parts:parts.filter(f=>f.offset===0x10000)});
  return {opts,partial,table,ota,calls,input};
}

for (const model of Object.keys(targets)) {
  test(model+' factory initialization needs consent and scopes erase to one invocation',async()=>{
    const {opts,calls}=setup(model);
    opts.confirm=async({erase,files})=>{
      assert.ok(erase && files.includes('nvsprefs'));
      return false;
    };
    assert.equal(await flash(opts),'cancelled');
    assert.equal(calls.length,1);
    opts.confirm=async()=>true;
    assert.equal(await flash(opts),'done');
    assert.ok(calls.at(-1).includes('--erase-all'));
    assert.ok(!fs.existsSync(calls.at(-1).at(-1)));
  });
  test(model+' validates the active slot and keeps boot and preference partitions intact',async()=>{
    const {opts,calls,ota,partial,input}=setup(model);
    partial();
    for (const slot of [0,1]) {
      if (slot) {
        ota.writeUInt32LE(2,4096);
        ota.writeUInt32LE(crc32(ota.subarray(4096,4100),0xffffffff),4096+28);
      }
      assert.equal(await flash(opts),'done');
      const write=calls.at(-1);
      assert.equal(write.at(-3),'write-flash');
      assert.equal(write.at(-2),slot ? (targets[model]?'0x400000':'0x180000'):'0x10000');
      assert.ok(!write.includes('--erase-all'));
    }
    input.parts[0].bytes[99]^=1;
    await assert.rejects(plan(root,input));
  });
}
test('non-erasing intentions update uses the pinned catalog merge',async()=>{
  const {opts,input,calls}=setup('esp32-c3-01');
  Object.assign(input,{partial:true,erase:false,parts:[{offset:0x2f0000,bytes:read('intentions/esp32-c3-01/nvs-intentions-duchowa-adopcja-de.bin')}]});
  assert.equal(await flash(opts),'done');
  assert.equal(calls.at(-1).at(-2),'0x2f0000');
});
test('unknown layouts, invalid offsets, dropped ports and read errors stop before writes',async()=>{
  const {opts,input,partial,table,calls}=setup('esp32-c3-01');
  partial();
  opts.confirm=async()=>{opts.port.valid=()=>false;return true;};
  await assert.rejects(flash(opts),/port/);
  opts.port.valid=()=>true;
  table.fill(255);
  await assert.rejects(flash(opts),/layout/);
  assert.ok(calls.every(call=>!call.includes('write-flash')));
  await assert.rejects(flash({...opts,run:async()=>{throw Error('wrong chip');}}),/wrong chip/);
  await assert.rejects(plan(root,{...input,erase:true}));
  await assert.rejects(plan(root,{...input,model:'other'}));
  await assert.rejects(plan(root,{...input,parts:[...input.parts,...input.parts]}));
  for (const offset of [0,0x2fa000,0x2ff000,-1]) {
    await assert.rejects(plan(root,{...input,parts:[{offset,bytes:Buffer.alloc(0x5000)}]}));
  }
});
test('only platform serial names can reach esptool',()=>{
  assert.equal(serialPath('COM33','win32'),'COM33');
  assert.equal(serialPath('/dev/cu.usbmodem44','darwin'),'/dev/cu.usbmodem44');
  assert.equal(serialPath('ttyUSB1','linux'),'/dev/ttyUSB1');
  for(const name of ['--erase-all','/etc/passwd','../ttyUSB0','/dev/ttyUSB1/../../sda',''])
    assert.throws(()=>serialPath(name,'linux'));
});

test('USB progress ignores preparation and reserves completion for the successful write',async()=>{
  for (const fail of [true,false]){
    const {opts}=setup('esp32-s3-touch-amoled-1-8-portrait');
    const events=[];
    const run=opts.run;
    opts.progress=n=>events.push(n);
    opts.run=async(tool,args,temp,progress)=>{
      await run(tool,args,temp);
      if(args.includes('read-flash')){
        progress(100);
        assert.deepEqual(events,[]);
        return;
      }
      for(let i=args.indexOf('write-flash')+2;i<args.length;i+=2){
        progress(25);progress(75);progress(100);
      }
      assert.equal(events.at(-1),99);
      if(fail)throw Error('device');
    };
    if(fail)await assert.rejects(flash(opts),/device/);
    else await flash(opts);
    assert.equal(events.at(-1),fail?99:100);
    assert.ok(events.every((n,i)=>i===0||n>events[i-1]));
  }
});
