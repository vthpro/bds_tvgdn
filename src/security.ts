const accessKeyCache=new Map<string,{expires:number,keys:(JsonWebKey&{kid?:string})[]}>();
const decodeBase64Url=(str:string)=>Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(str.length/4)*4,'=')),c=>c.charCodeAt(0));
export async function verifyAccessToken(token:string,domain:string,audience:string):Promise<Record<string,any>>{
 if(token.length>16000)throw new Error('Invalid token');
 const parts=token.split('.');if(parts.length!==3)throw new Error('Invalid JWT');
 const header=JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0]))),payload=JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
 if(header.alg!=='RS256'||typeof header.kid!=='string'||header.crit)throw new Error('Unsupported JWT header');
 const now=Math.floor(Date.now()/1000),aud=Array.isArray(payload.aud)?payload.aud:[payload.aud];
 if(payload.iss!==`https://${domain}`||!aud.includes(audience)||typeof payload.exp!=='number'||payload.exp<=now||typeof payload.iat!=='number'||payload.iat>now+30||(payload.nbf!==undefined&&(typeof payload.nbf!=='number'||payload.nbf>now+30)))throw new Error('Invalid claims');
 let cached=accessKeyCache.get(domain);
 if(!cached||cached.expires<Date.now()||!cached.keys.some(k=>k.kid===header.kid)){
 const response=await fetch(`https://${domain}/cdn-cgi/access/certs`,{signal:AbortSignal.timeout(5000)});if(!response.ok)throw new Error('Cannot load JWKS');const result:any=await response.json();if(!Array.isArray(result.keys))throw new Error('Invalid JWKS');cached={expires:Date.now()+300000,keys:result.keys};accessKeyCache.set(domain,cached);}
 const jwk=cached.keys.find(k=>k.kid===header.kid&&k.kty==='RSA');if(!jwk)throw new Error('Unknown signing key');
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 const valid=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decodeBase64Url(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));if(!valid)throw new Error('Invalid signature');return payload;
}
