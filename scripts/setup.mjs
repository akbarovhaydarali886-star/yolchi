// Barcha qismlar uchun bog'liqliklarni o'rnatadi.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const run = (cmd, cwd) => {
  console.log(`\n> ${cmd}  (${cwd})`);
  execSync(cmd, { cwd: path.join(root, cwd), stdio: 'inherit' });
};

run('npm install --no-audit --no-fund', 'service');
run('npm install --no-audit --no-fund', 'frontend');

const venv = path.join(root, 'gateway', '.venv');
if (!fs.existsSync(venv)) run(`${win ? 'python' : 'python3'} -m venv .venv`, 'gateway');
const py = path.join(venv, win ? 'Scripts/python.exe' : 'bin/python');
run(`"${py}" -m pip install -q -r requirements.txt`, 'gateway');

console.log("\nTayyor. Ishga tushirish: npm run dev");
