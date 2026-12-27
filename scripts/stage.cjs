const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const sources = require('../package.json').smartrosarySources;
const web = path.join(root, 'web');
const provenance = {};
const required = {
  dashboard: ['index.html','js/main.js','js/webmcp.js','vendor/nosleep.js','design/site.js'],
  installer: ['index.html','version.js','usb-install.json','audio/manifest.json',
    'intentions/intentions-data.json','factory-defaults.json','vendor/esp-web-tools/install-button.js',
    ...['','s3/','s3-amoled-1-8-portrait/','s3-amoled-1-8-landscape/'].map(dir=>'firmware/'+dir+'firmware.bin')],
  'smartrosary-filemanager': ['index.html','THIRD-PARTY.txt']
};

for (const [name, relative] of Object.entries(sources)) {
  const cwd = path.resolve(root, relative);
  const pkg = JSON.parse(fs.readFileSync(path.join(cwd,'package.json')));
  const git = (...args) => execFileSync('git', args, {cwd,encoding:'utf8'}).trim();
  const dirty = Boolean(git('status','--porcelain'));
  provenance[pkg.name] = {commit:git('rev-parse','HEAD'),dirty};
  console.log('Building',pkg.name,provenance[pkg.name]);
  const env = {...process.env};
  if (name === 'installer' && !env.PYTHON) {
    const python = path.join(root,'.venv',process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    if (fs.existsSync(python)) env.PYTHON = python;
  }
  if (name==='mcp') {
    const pin = require('../'+sources.dashboard+'/package.json').devDependencies['smartrosary-mcp'];
    if (!pin.endsWith('/'+provenance[pkg.name].commit)) throw Error('Dashboard and MCP pins differ');
    for (const args of [['test'],['test','--prefix','bridge'],['run','bundle','--prefix','bridge'],['run','test:bundle','--prefix','bridge']])
      execFileSync(process.execPath,[process.env.npm_execpath,...args],{cwd,env,stdio:'inherit'});
    const target=path.join(web,name);
    fs.mkdirSync(target,{recursive:true});
    for (const file of ['dist/smartrosary-codex.zip','skills/smartrosary-webmcp.zip','dist/Smart Rosary/server.mjs'])
      fs.copyFileSync(path.join(cwd,file),path.join(target,path.basename(file)));
    continue;
  }
  // Run each independent project's own pipeline, including its compiler and pin checks.
  execFileSync(process.execPath,[process.env.npm_execpath,'run','build'],{cwd,env,stdio:'inherit'});
  const dir = path.join(cwd,'dist');
  let ota;
  if (name === 'installer') {
    const {version} = JSON.parse(fs.readFileSync(path.join(dir,'usb-install.json')));
    ota = 'SmartRosary-'+version+'-OTA.zip';
    required.installer.push('firmware/'+ota);
  }
  for (const file of required[name]) {
    if (!fs.statSync(path.join(dir,file), {throwIfNoEntry:false})?.size)
      throw Error('Incomplete build of ' + pkg.name + ' (' + file + ')');
  }
  const target = path.join(web,name);
  fs.rmSync(target,{recursive:true,force:true});
  fs.cpSync(dir,target,{recursive:true,filter(file) {
    if (fs.lstatSync(file).isSymbolicLink()) throw Error('Unexpected symlink in ' + name);
    const leaf = path.basename(file);
    if (ota && /^SmartRosary-v.*-OTA\.zip$/.test(leaf)) return leaf === ota;
    return !leaf.startsWith('.');
  }});
}
fs.writeFileSync(path.join(web,'sources.json'), JSON.stringify(provenance,null,2)+'\n');
