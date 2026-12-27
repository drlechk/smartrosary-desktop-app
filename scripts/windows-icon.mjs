import {NtExecutable,NtExecutableResource} from 'pe-library';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const icon = fs.readFileSync('build/icon.ico');
const setup = fs.readdirSync('release').find(name=>name.endsWith('-win-x64.exe'));
assert.ok(setup,'Missing NSIS installer');
for (const name of [setup, 'win-unpacked/Smart Rosary.exe']) {
  const exe = NtExecutable.from(fs.readFileSync('release/'+name), {ignoreCert:true});
  const entries = NtExecutableResource.from(exe).entries.filter(e=>e.type===3);
  for (let i=0;i<icon.readUInt16LE(4);i++) {
    const start = 6+16*i;
    const size = icon.readUInt32LE(start+8);
    const offset = icon.readUInt32LE(start+12);
    assert.ok(entries.some(e=>icon.subarray(offset,offset+size).equals(Buffer.from(e.bin))),
      'Missing Smart Rosary icon size '+(icon[start] || 256)+' in '+name);
  }
  console.log('Verified Smart Rosary icon in '+name);
}
