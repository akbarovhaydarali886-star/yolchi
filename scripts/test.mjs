// Node va Python testlarini ketma-ket ishga tushiradi.
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const py = path.join(root, 'gateway', '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
execSync('npm test', { cwd: path.join(root, 'service'), stdio: 'inherit' });
execSync(`"${py}" -m pytest -q`, { cwd: path.join(root, 'gateway'), stdio: 'inherit' });
