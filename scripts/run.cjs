const {spawnSync} = require('node:child_process');
const env = {...process.env};
delete env.ELECTRON_RUN_AS_NODE;
const result = spawnSync(require('electron'), ['.', ...process.argv.slice(2)], {stdio:'inherit',env});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
