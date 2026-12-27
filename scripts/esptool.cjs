const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const version='5.7.0';
const targets={
  'mac-arm64':['macos-arm64','91ed98320f1f591ba9c2895bf3b85bdda1a64542447fc314547dbd67cd43623c'],
  'mac-x64':['macos-amd64','a4774eb68d458e8159e3035fd0c4a18542b7fca5bd06482cf258b33f587a77a9'],
  'linux-x64':['linux-amd64','f35ac7ab299b1fcdcf2a583ef447705dcc2409c48ecf34178bb30587253b042b'],
  'win-x64':['windows-amd64','c97911246149141eab535b3a6dd5367cd3c16ba17098bce27ac6af780708c9e9']
};
const platform={win32:'win',darwin:'mac',linux:'linux'}[process.platform];
const host=platform+'-'+process.arch;
const requested=process.argv.slice(2);
const cache=path.resolve('native/downloads');
fs.mkdirSync(cache,{recursive:true});
for (const [target,[name,hash]] of Object.entries(targets)) {
  if (requested.length ? !requested.some(os=>os==='all'||target.startsWith(os+'-')) : target!==host) continue;
  const windows=target.startsWith('win-');
  const archive=name+(windows ? '.zip' : '.tar.gz');
  const file=path.join(cache,archive);
  const url='https://github.com/espressif/esptool/releases/download/v'+version+'/esptool-v'+version+'-'+archive;
  if (!fs.existsSync(file)) execFileSync('curl',['--fail','--location','--silent','--show-error','--retry','3','-o',file,url]);
  if (createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==hash) {
    fs.unlinkSync(file);
    throw Error('Invalid esptool archive for '+target);
  }
  const out=path.resolve('native',target);
  fs.mkdirSync(out,{recursive:true});
  const exe=windows?'esptool.exe':'esptool';
  const prefix='esptool-'+name+'/';
  execFileSync('tar',['-xf',file,'-C',out,'--strip-components','1',prefix+exe,prefix+'LICENSE']);
  const tool=path.join(out,exe);
  fs.chmodSync(tool,0o755);
  fs.writeFileSync(path.join(out,'SOURCE.txt'),'Espressif esptool v'+version+'\n'+url+'\nhttps://github.com/espressif/esptool/tree/v'+version+'\n');
  console.log('Verified esptool archive for '+target);
  if (host===target) execFileSync(tool,['version'],{stdio:'inherit'});
}
