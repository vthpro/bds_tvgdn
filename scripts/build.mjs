import { stripTypeScriptTypes } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});mkdirSync('.local',{recursive:true});
// No runtime npm dependencies. Node 24 strips erasable TypeScript directly.
function compile(file){return stripTypeScriptTypes(readFileSync(file,'utf8'),{mode:'strip'}).replace(/^import .* from ['"]\.\/.+['"];?\s*$/gm,'');}
let css=readFileSync('src/styles.css','utf8');
if(existsSync('node_modules/tailwindcss/lib/cli.js')){execFileSync(process.execPath,['node_modules/tailwindcss/lib/cli.js','-i','src/styles.css','-o','.local/app.css','--minify'],{stdio:'inherit',windowsHide:true});css=readFileSync('.local/app.css','utf8');}
else {css=css.replace(/^@tailwind [^;]+;\s*/gm,'');console.log('Using component CSS; Tailwind utility compiler is optional for the current templates.');}
const client=['src/types.ts','src/demo.ts','src/app.ts'].map(compile).join('\n');
const globals=`const APP_HTML=${JSON.stringify(readFileSync('src/index.html','utf8'))};\nconst APP_JS=${JSON.stringify(client)};\nconst APP_CSS=${JSON.stringify(css)};\n`;
const server=globals+['src/types.ts','src/security.ts','src/worker.ts'].map(compile).join('\n');
writeFileSync('dist/server/index.js',server);writeFileSync('.local/client.mjs',client);copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
// Cloudflare Pages advanced mode: same Worker serves HTML, assets and APIs.
mkdirSync('dist/pages',{recursive:true});copyFileSync('dist/server/index.js','dist/pages/_worker.js');writeFileSync('dist/pages/_routes.json',JSON.stringify({version:1,include:['/*'],exclude:[]}));writeFileSync('dist/pages/index.html','<!doctype html><html lang="vi"><title>TVGĐN</title></html>');
console.log('Built Worker ESM and Cloudflare Pages advanced-mode output.');
