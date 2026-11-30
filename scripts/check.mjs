import { execFileSync } from 'node:child_process';
for(const file of ['dist/server/index.js','.local/client.mjs','scripts/dev.mjs','scripts/local-runtime.mjs'])execFileSync(process.execPath,['--check',file],{stdio:'inherit',windowsHide:true});
console.log('Server, browser bundle and local runtime syntax verified.');
