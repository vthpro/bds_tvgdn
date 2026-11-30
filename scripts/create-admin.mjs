import { randomBytes, scryptSync } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

const username = 'admin';
const password = randomBytes(18).toString('base64url');
const salt = randomBytes(16).toString('hex');
const hash = scryptSync(password, salt, 64).toString('hex');

mkdirSync('.local', { recursive: true });
try {
  writeFileSync('.local/admin-account.json', JSON.stringify({ username, salt, hash }), {
    flag: 'wx',
    mode: 0o600,
  });
  console.log(`Tài khoản: ${username}\nMật khẩu: ${password}`);
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error('Tài khoản quản trị local đã được thiết lập.');
  process.exitCode = 1;
}
