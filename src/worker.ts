import { verifyAccessToken } from './security';
import { defaultSettings, type Listing, type Settings } from './types';
// Replaced at build time; no client-side secrets are embedded.
declare const APP_HTML: string;
declare const APP_JS: string;
declare const APP_CSS: string;
interface Env {
 DB: D1Database; BUCKET: R2Bucket; AUTH_MODE?: string; ACCESS_TEAM_DOMAIN?: string; ACCESS_AUD?: string;
 ADMIN_EMAILS?: string; LOCAL_DEV?: string;
 LOCAL_AUTH?: {
  login(username: string, password: string): Promise<{status: number; token?: string; maxAge?: number}>;
  authorized(token: string): boolean;
  logout(token: string): void;
 };
}
const json = (data: unknown, status=200, headers: HeadersInit={}) => new Response(JSON.stringify(data), {status, headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}});
export const escapeHtml = (s: unknown) => String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const fail = (message: string, status=400): never => {throw Object.assign(new Error(message),{status});};
const statuses = new Set(['published','draft','hidden','sold']);
export function googleUrl(value: unknown, embed=false): string {
 const raw=String(value||'').trim(); if(!raw) return '';
 const extracted=raw.startsWith('<iframe') ? raw.match(/src=["']([^"']+)/i)?.[1] : raw;
 try {const u=new URL(extracted||''); if(u.protocol!=='https:') return ''; const host=u.hostname;
 const allowed=host==='www.google.com'||host==='maps.google.com'||host==='google.com'||(!embed&&(host==='maps.app.goo.gl'||host==='goo.gl'));
 if(!allowed || (embed&&!u.pathname.startsWith('/maps'))) return ''; return u.href;}catch{return '';}
}
const textValue=(v:unknown,max:number)=>String(v??'').trim().slice(0,max);
const safeImage=(v:unknown)=>/^\/media\/[a-f0-9-]+\.webp$/.test(String(v))?String(v):'';
export function validatePost(input:any, previous?:Listing): Listing {
 const title=textValue(input.title,160); if(title.length<8) fail('Tiêu đề cần ít nhất 8 ký tự.');
 const area=Number(input.area),price=Number(input.price);
 if(!Number.isFinite(area)||area<=0||area>1e8) fail('Diện tích phải lớn hơn 0.');
 if(!Number.isFinite(price)||price<0||price>1e15) fail('Giá bán không hợp lệ.');
 const address=textValue(input.address,300),region=textValue(input.region,100); if(!address||!region) fail('Vui lòng nhập địa chỉ và khu vực.');
 const images=(Array.isArray(input.images)?input.images:[]).map(safeImage).filter(Boolean).slice(0,20);
 const legalImages=(Array.isArray(input.legalImages)?input.legalImages:[]).map(safeImage).filter(Boolean).slice(0,10);
 const status=statuses.has(input.status)?input.status:'draft'; if((status==='published'||status==='sold')&&!images.length) fail('Bài hiển thị cần ít nhất một ảnh bất động sản.');
 const id=previous?.id||crypto.randomUUID(); const now=new Date().toISOString();
 const phone=textValue(input.phone,20).replace(/[^+\d]/g,''); if(phone&&!/^\+?\d{9,15}$/.test(phone)) fail('Số điện thoại không hợp lệ.');
 return {id,slug:previous?.slug||title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+id.slice(0,8),
 title,type:['Nhà phố','Căn hộ','Đất nền','Biệt thự'].includes(input.type)?input.type:'Nhà phố',price,area,address,region,
 content:textValue(input.content,30000),images,legalImages,mapUrl:googleUrl(input.mapUrl),mapEmbed:googleUrl(input.mapEmbed,true),
 phone,zalo:textValue(input.zalo,20).replace(/[^\d]/g,''),status,featured:!!input.featured,views:previous?.views||0,created:previous?.created||now,updated:now};
}
export function validateSettings(input:any): Settings {
 return {brand:textValue(input.brand,50)||defaultSettings.brand,tagline:textValue(input.tagline,180),intro:textValue(input.intro,2000),
 phone:textValue(input.phone,20).replace(/[^+\d]/g,''),zalo:textValue(input.zalo,20).replace(/\D/g,''),logo:safeImage(input.logo),banner:safeImage(input.banner),analyticsToken:/^[a-f0-9]{32}$/.test(input.analyticsToken)?input.analyticsToken:''};
}
async function getSettings(env:Env):Promise<Settings> {const r:any=await env.DB.prepare('SELECT data FROM settings WHERE id = ?').bind('main').first(); return r?{...defaultSettings,...JSON.parse(r.data)}:defaultSettings;}
function fromRow(r:any):Listing{return {...JSON.parse(r.data),views:r.views};}
async function getPosts(env:Env,admin=false):Promise<Listing[]> {const r=await env.DB.prepare(admin?'SELECT * FROM posts ORDER BY created DESC':"SELECT * FROM posts WHERE status IN ('published','sold') ORDER BY created DESC").all(); return r.results.map(fromRow);}
async function getPost(env:Env,key:string,admin=false):Promise<Listing|undefined>{const r:any=await env.DB.prepare('SELECT * FROM posts WHERE id = ? OR slug = ?').bind(key,key).first();if(!r||(!admin&&!['published','sold'].includes(r.status)))return;return fromRow(r);}
async function savePost(env:Env,p:Listing){await env.DB.prepare('INSERT INTO posts (id,slug,data,status,views,created,updated) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET slug=excluded.slug,data=excluded.data,status=excluded.status,updated=excluded.updated').bind(p.id,p.slug,JSON.stringify(p),p.status,p.views,p.created,p.updated).run();}
const localAuthFor = (req: Request, env: Env) =>
 env.LOCAL_DEV === '1' && ['localhost','127.0.0.1'].includes(new URL(req.url).hostname) ? env.LOCAL_AUTH : undefined;
const localSessionToken = (req: Request) =>
 req.headers.get('cookie')?.match(/(?:^|;\s*)local_admin=([a-f0-9]{64})(?=;|$)/)?.[1] ?? '';

async function adminAuthorized(req:Request,env:Env):Promise<boolean>{
 const localAuth = localAuthFor(req, env);
 if (localAuth) return localAuth.authorized(localSessionToken(req));
 const domain=env.ACCESS_TEAM_DOMAIN||'',aud=env.ACCESS_AUD||''; if(!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain)||!aud)return false;
 const token=req.headers.get('Cf-Access-Jwt-Assertion');if(!token)return false;
 try{const payload=await verifyAccessToken(token,domain,aud);
 const emails=(env.ADMIN_EMAILS||'').split(',').map(e=>e.trim().toLowerCase()).filter(Boolean);
 return emails.length>0&&typeof payload.email==='string'&&emails.includes(payload.email.toLowerCase());}catch{return false;}
}
async function readLimited(req:Request,max:number):Promise<Uint8Array>{
 if(Number(req.headers.get('content-length'))>max)fail('Dữ liệu quá lớn.',413);
 const reader=req.body?.getReader();if(!reader)return new Uint8Array();const chunks:Uint8Array[]=[];let length=0;
 for(;;){const result=await reader.read();if(result.done)break;length+=result.value.length;if(length>max){await reader.cancel();fail('Dữ liệu quá lớn.',413);}chunks.push(result.value);}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;
}
async function body(req:Request,max=200000):Promise<any>{const s=new TextDecoder().decode(await readLimited(req,max));try{return JSON.parse(s);}catch{fail('Dữ liệu JSON không hợp lệ.');}}
function checkOrigin(req:Request){const origin=req.headers.get('origin');if(!origin||origin!==new URL(req.url).origin)fail('Yêu cầu khác nguồn bị từ chối.',403);}
async function track(req:Request,env:Env,kind:string,postId=''){
 const now=new Date(),day=now.toISOString().slice(0,10),hour=now.toISOString().slice(0,13);
 const ip=req.headers.get('CF-Connecting-IP')||'local',agent=req.headers.get('User-Agent')||'';
 if(/bot|crawl|spider|preview|facebookexternalhit/i.test(agent))return;
 // Salt changes hourly; no raw IP or user-agent stored. One event/type/post/hour per browser network.
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${hour}|${ip}|${agent}|${new URL(req.url).hostname}`));
 const visitor=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
 const id=`${hour}:${kind}:${postId}:${visitor}`;
 const result=await env.DB.prepare('INSERT OR IGNORE INTO events (id,day,kind,post_id,visitor,created) VALUES (?,?,?,?,?,?)').bind(id,day,kind,postId,visitor,now.toISOString()).run();
 if(kind==='view'&&result.meta.changes)await env.DB.prepare('UPDATE posts SET views=views+1 WHERE id=?').bind(postId).run();
}
async function stats(env:Env){
 const [p,e,d]=await Promise.all([env.DB.prepare('SELECT status,COUNT(*) AS total,SUM(views) AS views FROM posts GROUP BY status').all(),env.DB.prepare('SELECT kind,COUNT(*) AS total FROM events GROUP BY kind').all(),env.DB.prepare("SELECT day,COUNT(*) AS total FROM events WHERE kind='visit' AND day>=date('now','-29 days') GROUP BY day ORDER BY day").all()]);
 const rows=p.results as any[],events=e.results as any[];
 return {total:rows.reduce((a,r)=>a+r.total,0),published:rows.find(r=>r.status==='published')?.total||0,sold:rows.find(r=>r.status==='sold')?.total||0,views:rows.reduce((a,r)=>a+(r.views||0),0),visits:events.find(r=>r.kind==='visit')?.total||0,calls:events.find(r=>r.kind==='call')?.total||0,zalo:events.find(r=>r.kind==='zalo')?.total||0,shares:events.find(r=>r.kind==='share')?.total||0,daily:d.results};
}
async function upload(req:Request,env:Env){
 if(Number(req.headers.get('content-length'))>1600000)fail('Ảnh tối đa 1,5 MB sau tối ưu.',413);
 if(req.headers.get('content-type')!=='image/webp')fail('Chỉ chấp nhận ảnh WebP đã tối ưu.');
 const bytes=await readLimited(req,1500000);if(bytes.length<30)fail('Dung lượng ảnh không hợp lệ.');
 const ascii=(a:number,b:number)=>new TextDecoder().decode(bytes.slice(a,b));
 if(ascii(0,4)!=='RIFF'||ascii(8,12)!=='WEBP')fail('Tệp ảnh WebP không hợp lệ.');
 // Inspect RIFF chunks instead of trusting filename/MIME. Public photos must not contain EXIF/XMP.
 let imageChunk=false;
 for(let off=12;off+8<=bytes.length;){const tag=ascii(off,off+4);const length=new DataView(bytes.buffer,bytes.byteOffset+off+4,4).getUint32(0,true);if(off+8+length>bytes.length)fail('Ảnh bị lỗi.');if(['EXIF','XMP ','ICCP'].includes(tag))fail('Ảnh còn metadata. Vui lòng tải lại qua trình soạn thảo.');if(tag==='VP8 '||tag==='VP8L')imageChunk=true;off+=8+length+(length%2);}
 if(!imageChunk)fail('Ảnh WebP không được hỗ trợ.');
 const key=crypto.randomUUID()+'.webp';await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:'image/webp',cacheControl:'public,max-age=31536000,immutable'}});await env.DB.prepare('INSERT INTO uploads (key,created) VALUES (?,?)').bind(key,new Date().toISOString()).run();return json({url:'/media/'+key},201);
}
async function route(req:Request,env:Env):Promise<Response>{
 const url=new URL(req.url),path=url.pathname;
 if(path==='/assets/app.js')return new Response(APP_JS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'public,max-age=3600'}});
 if(path==='/assets/app.css')return new Response(APP_CSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'public,max-age=3600'}});
 if(path.startsWith('/media/')){const key=path.slice(7);if(!/^[a-f0-9-]+\.webp$/.test(key))return json({error:'Không tìm thấy ảnh.'},404);const obj=await env.BUCKET.get(key);if(!obj)return json({error:'Không tìm thấy ảnh.'},404);return new Response(obj.body,{headers:{'Content-Type':'image/webp','Cache-Control':'public,max-age=31536000,immutable','X-Content-Type-Options':'nosniff'}});}
 if(path==='/api/session' && req.method==='GET'){
  return json({admin:await adminAuthorized(req,env),local:!!localAuthFor(req,env)});
 }
 if((path==='/api/session/login'||path==='/api/session/logout') && req.method==='POST'){
  const auth = localAuthFor(req,env);
  if (!auth) return json({error:'Không tìm thấy API.'},404);
  checkOrigin(req);
  const cookie = 'HttpOnly; SameSite=Strict; Path=/' + (url.protocol==='https:' ? '; Secure' : '');
  if (path.endsWith('/logout')) {
   auth.logout(localSessionToken(req));
   return json({ok:true},200,{'Set-Cookie':`local_admin=; Max-Age=0; ${cookie}`});
  }
  const data = await body(req, 2048);
  if(typeof data?.username!=='string'||typeof data?.password!=='string'||
     !data.username.trim()||!data.password||data.username.length>100||data.password.length>256)
   return json({error:'Vui lòng nhập tài khoản và mật khẩu hợp lệ.'},400);
  const result = await auth.login(data.username.trim(), data.password);
  if(result.status!==200) {
   const error = result.status===429 ? 'Vui lòng đợi một phút rồi thử lại.' :
    result.status===503 ? 'Tài khoản quản trị local chưa được thiết lập.' : 'Tài khoản hoặc mật khẩu không đúng.';
   return json({error},result.status);
  }
  auth.logout(localSessionToken(req));
  return json({ok:true},200,{'Set-Cookie':`local_admin=${result.token}; Max-Age=${result.maxAge}; ${cookie}`});
 }
 if(path.startsWith('/api/admin/')){
 if(!await adminAuthorized(req,env))return json({error:'Vui lòng đăng nhập để truy cập quản trị.'},401);
 if(req.method!=='GET')checkOrigin(req);
 if(path==='/api/admin/posts'&&req.method==='GET')return json(await getPosts(env,true));
 if(path==='/api/admin/posts'&&req.method==='POST'){const p=validatePost(await body(req));await savePost(env,p);return json(p,201);}
 const match=path.match(/^\/api\/admin\/posts\/([^/]+)$/);
 if(match){const prev=await getPost(env,decodeURIComponent(match[1]),true);if(!prev)return json({error:'Không tìm thấy bài đăng.'},404);
 if(req.method==='PUT'){const p=validatePost(await body(req),prev);await savePost(env,p);return json(p);}
 if(req.method==='DELETE'){await env.DB.prepare('DELETE FROM posts WHERE id=?').bind(prev.id).run();return json({ok:true});}}
 if(path==='/api/admin/stats')return json(await stats(env));
 if(path==='/api/admin/settings'&&req.method==='PUT'){const s=validateSettings(await body(req));await env.DB.prepare('INSERT INTO settings (id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').bind('main',JSON.stringify(s)).run();return json(s);}
 if(path==='/api/admin/upload'&&req.method==='POST')return upload(req,env);
 if(path==='/api/admin/backup'){
 const [p,s,e,u]=await Promise.all([getPosts(env,true),getSettings(env),env.DB.prepare('SELECT * FROM events').all(),env.DB.prepare('SELECT * FROM uploads').all()]);
 return json({version:1,exported:new Date().toISOString(),posts:p,settings:s,events:e.results,uploads:u.results});}
 if(path==='/api/admin/restore'&&req.method==='POST'){
 const b=await body(req,8000000);if(b.version!==1||!Array.isArray(b.posts)||b.posts.length>1000||!Array.isArray(b.events)||b.events.length>10000)fail('Bản sao lưu không hợp lệ hoặc quá lớn.');
 const ps=b.posts.map((p:any)=>{if(!/^[a-f0-9-]{36}$/.test(p.id))fail('Mã bài không hợp lệ.');const v=validatePost(p,{...p,views:Math.max(0,Math.floor(Number(p.views)||0))});if(!/^\d{4}-\d{2}-\d{2}T/.test(v.created)||!/^\d{4}-\d{2}-\d{2}T/.test(v.updated))fail('Ngày đăng không hợp lệ.');return v;});
 const s=validateSettings(b.settings||{});const commands=[env.DB.prepare('DELETE FROM posts'),env.DB.prepare('DELETE FROM settings'),env.DB.prepare('DELETE FROM events')];
 for(const p of ps)commands.push(env.DB.prepare('INSERT INTO posts (id,slug,data,status,views,created,updated) VALUES (?,?,?,?,?,?,?)').bind(p.id,p.slug,JSON.stringify(p),p.status,p.views,p.created,p.updated));
 commands.push(env.DB.prepare('INSERT INTO settings (id,data) VALUES (?,?)').bind('main',JSON.stringify(s)));
 for(const e of b.events){if(!e.id||!/^\d{4}-\d{2}-\d{2}$/.test(e.day)||!['visit','view','call','zalo','share'].includes(e.kind))fail('Thống kê sao lưu không hợp lệ.');commands.push(env.DB.prepare('INSERT INTO events (id,day,kind,post_id,visitor,created) VALUES (?,?,?,?,?,?)').bind(String(e.id),e.day,e.kind,String(e.post_id||''),String(e.visitor||''),String(e.created||'')));}
 await env.DB.batch(commands);return json({ok:true,count:ps.length});}
 return json({error:'Đường dẫn không hợp lệ.'},404);
 }
 if(path==='/api/public'){const [posts,settings,row]=await Promise.all([getPosts(env),getSettings(env),env.DB.prepare("SELECT COUNT(*) AS total FROM events WHERE kind='visit'").first<any>()]);return json({posts,settings,visits:row?.total||0});}
 if(path==='/api/track'&&req.method==='POST'){checkOrigin(req);const data=await body(req,500);if(!['visit','view','call','zalo','share'].includes(data.kind))fail('Loại sự kiện không hợp lệ.');let id='';if(data.kind!=='visit'){const p=await getPost(env,String(data.postId||''));if(!p)return json({ok:false},404);id=p.id;}await track(req,env,data.kind,id);return json({ok:true});}
 if(path.startsWith('/api/'))return json({error:'Không tìm thấy API.'},404);
 if(path==='/robots.txt')return new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /*?demo=1\nSitemap: ${url.origin}/sitemap.xml`,{headers:{'Content-Type':'text/plain'}});
 if(path==='/sitemap.xml'){const ps=await getPosts(env);return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escapeHtml(url.origin)}</loc></url>${ps.map(p=>`<url><loc>${escapeHtml(url.origin+'/bds/'+p.slug)}</loc><lastmod>${escapeHtml(p.updated)}</lastmod></url>`).join('')}</urlset>`,{headers:{'Content-Type':'application/xml'}});}
 if(path!=='/'&&!path.startsWith('/admin')&&!path.startsWith('/bds/'))return new Response('Không tìm thấy trang.',{status:404});
 const settings=await getSettings(env);let title=settings.brand+' · '+settings.tagline,description=settings.intro,ogImage=settings.banner,status=200,listing:Listing|undefined;
 if(path.startsWith('/bds/')){listing=await getPost(env,decodeURIComponent(path.slice(5)));if(listing){title=listing.title+' | '+settings.brand;description=listing.content.slice(0,180);ogImage=listing.images[0];}else if(url.searchParams.get('demo')!=='1')status=404;}
 const canonical=url.origin+url.pathname;
 const metadata=`<meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${escapeHtml(canonical)}"><meta property="og:type" content="website"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}">${ogImage?`<meta property="og:image" content="${escapeHtml(url.origin+ogImage)}">`:''}<meta name="twitter:card" content="summary_large_image">${path.startsWith('/admin')||url.searchParams.get('demo')==='1'?'<meta name="robots" content="noindex,nofollow">':''}`;
 const analytics=settings.analyticsToken?`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${settings.analyticsToken}"}'></script>`:'';
 const html=APP_HTML.replace('__TITLE__',escapeHtml(title)).replace('__META__',metadata).replace('__ANALYTICS__',analytics).replace('__SEO_CONTENT__',listing?`<article><h1>${escapeHtml(listing.title)}</h1><p>${escapeHtml(listing.address)}</p><p>${escapeHtml(listing.content)}</p></article>`:`<h1>${escapeHtml(settings.brand)} · Bất động sản</h1><p>${escapeHtml(settings.intro)}</p>`);
 return new Response(html,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
export default {async fetch(req:Request,env:Env):Promise<Response>{let response:Response;try{response=await route(req,env);}catch(e:any){response=json({error:e.status?e.message:'Dịch vụ tạm thời chưa sẵn sàng. Vui lòng thử lại.'},e.status||500);console.error('Request failed',e.status||500,e.status?'validation':'backend');}
 const headers=new Headers(response.headers);headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','strict-origin-when-cross-origin');headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data: https://images.unsplash.com; connect-src 'self' https://cloudflareinsights.com; frame-src https://www.google.com https://maps.google.com https://google.com; object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://chatgpt.com");
 return new Response(response.body,{status:response.status,headers});}};
