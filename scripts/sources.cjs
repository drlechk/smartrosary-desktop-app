const {execFileSync} = require('node:child_process');
const modules = Object.values(require('../package.json').smartrosarySources);
const git = (...args) => execFileSync('git',args,{stdio:'inherit'});
if (process.argv.includes('--update')) {
  for (const dir of modules) {
    if (execFileSync('git',['-C',dir,'status','--porcelain']).length)
      throw Error('Review local changes first in ' + dir);
  }
  git('submodule','update','--init','--remote','--checkout','--',...modules);
  // Respect the installer's own reviewed language, intentions and audio pins.
  git('-C','sources/smartrosary-web-installer','submodule','update','--init','--recursive');
}
for (const cwd of modules)
  execFileSync(process.execPath,[process.env.npm_execpath,'ci','--no-fund','--no-audit'],{cwd:cwd.endsWith('smartrosary-mcp') ? cwd+'/bridge' : cwd,stdio:'inherit'});
