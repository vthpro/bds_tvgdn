import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivePassword = promisify(scrypt);
const sessionLifetime = 8 * 60 * 60;

function createLocalAuth(directory) {
 const accountPath = join(directory, 'admin-account.json');
 const account = existsSync(accountPath) ? JSON.parse(readFileSync(accountPath, 'utf8')) : null;
 if (account && (typeof account.username !== 'string' ||
     !/^[a-f0-9]{32}$/.test(account.salt) || !/^[a-f0-9]{128}$/.test(account.hash))) {
  throw new Error('Invalid local admin account configuration.');
 }
 const sessions = new Map();
 let attempts = 0;
 let retryAfter = 0;
 let checking = false;

 return {
  async login(username, password) {
   if (!account) return { status: 503 };
   const now = Date.now();
   if (checking || now < retryAfter) return { status: 429 };
   if (retryAfter) { attempts = 0; retryAfter = 0; }
   checking = true;
   try {
    const expected = Buffer.from(account.hash, 'hex');
    const actual = await derivePassword(password, account.salt, expected.length);
    if (!timingSafeEqual(actual, expected) || username !== account.username) {
     if (++attempts >= 5) retryAfter = Date.now() + 60_000;
     return { status: 401 };
    }
    attempts = 0;
    for (const [token, expiry] of sessions) if (expiry <= now) sessions.delete(token);
    const token = randomBytes(32).toString('hex');
    sessions.set(token, now + sessionLifetime * 1000);
    return { status: 200, token, maxAge: sessionLifetime };
   } finally {
    checking = false;
   }
  },
  authorized(token) {
   const expiry = sessions.get(token);
   if (expiry && expiry > Date.now()) return true;
   sessions.delete(token);
   return false;
  },
  logout(token) { sessions.delete(token); },
 };
}
export function createLocalEnv(directory='.local'){
 mkdirSync(directory,{recursive:true});mkdirSync(join(directory,'media'),{recursive:true});
 const db=new DatabaseSync(join(directory,'database.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY)');
 if(existsSync('drizzle'))for(const file of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort()){if(!db.prepare('SELECT name FROM _local_migrations WHERE name=?').get(file)){db.exec(readFileSync(join('drizzle',file),'utf8'));db.prepare('INSERT INTO _local_migrations(name) VALUES(?)').run(file);}}
 function statement(sql,args=[]){return {bind(...values){return statement(sql,values);},async first(column){const row=db.prepare(sql).get(...args);return row?(column?row[column]:row):null;},async all(){return {results:db.prepare(sql).all(...args),success:true,meta:{}};},async run(){const result=db.prepare(sql).run(...args);return {success:true,meta:{changes:Number(result.changes)}};},sql,args};}
 const env={DB:{prepare:statement,async batch(statements){db.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());db.exec('COMMIT');return out;}catch(err){db.exec('ROLLBACK');throw err;}}},BUCKET:{async put(key,bytes){writeFileSync(join(directory,'media',key),new Uint8Array(bytes));},async get(key){const path=join(directory,'media',key);return existsSync(path)?{body:readFileSync(path)}:null;}},LOCAL_DEV:'1',LOCAL_AUTH:createLocalAuth(directory)};
 return {env,close:()=>db.close()};
}
