import { readFileSync, writeFileSync } from 'node:fs';
const worker=await import('../dist/server/index.js');
import { createLocalEnv } from './local-runtime.mjs';
const runtime=createLocalEnv();
const response=await worker.default.fetch(new Request('http://localhost:8787/?demo=1'),runtime.env);
let html=await response.text();
const css=await (await worker.default.fetch(new Request('http://localhost:8787/assets/app.css'),runtime.env)).text();
let js=(await (await worker.default.fetch(new Request('http://localhost:8787/assets/app.js'),runtime.env)).text()).replace("const demo=new URLSearchParams(location.search).get('demo')==='1';","const demo=true;");
// A portable, disposable showroom; same UI, no network API and no durable writes.
js+=`\nfunction portableNavigate(path){const u=new URL(path,'http://preview.local');if(u.pathname.startsWith('/bds/')){const p=posts.find(p=>p.slug===decodeURIComponent(u.pathname.slice(5)));if(p)renderDetail(p);}else{renderHome();if(u.hash)setTimeout(()=>document.querySelector(u.hash)?.scrollIntoView(),0);}window.scrollTo(0,0);}\ndocument.addEventListener('click',ev=>{const anchor=ev.target.closest('a');if(!anchor)return;const href=anchor.getAttribute('href');if(href?.startsWith('/')||href?.startsWith('#')){ev.preventDefault();ev.stopPropagation();if(href==='/')portableNavigate('/?demo=1');else if(href.startsWith('#'))document.querySelector(href)?.scrollIntoView();else portableNavigate(href);}},true);\n`;
html=html.replace('<link rel="stylesheet" href="/assets/app.css">',`<style>${css}</style>`).replace('<script type="module" src="/assets/app.js"></script>',`<script type="module">${js.replace(/<\/script/gi,'<\\/script')}</script>`);
writeFileSync('PREVIEW.html',html);runtime.close();console.log('Created PREVIEW.html — standalone showroom, open in a browser.');
