// Uchala servisni bitta terminalda ishga tushiradi: Node core, Python gateway, React frontend.
// Ctrl+C hammasini to'xtatadi.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const venvPython = path.join(root, 'gateway', '.venv', win ? 'Scripts/python.exe' : 'bin/python');

if (!fs.existsSync(venvPython) || !fs.existsSync(path.join(root, 'frontend', 'node_modules'))) {
  console.error("Avval o'rnating: npm run setup");
  process.exit(1);
}

const services = [
  { name: 'node   ', color: 32, cwd: 'service', cmd: 'node', args: ['--disable-warning=ExperimentalWarning', '--watch', 'src/server.js'] },
  { name: 'gateway', color: 33, cwd: 'gateway', cmd: venvPython, args: ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000', '--reload'] },
  { name: 'web    ', color: 36, cwd: 'frontend', cmd: 'npx', args: ['vite'], shell: win },
];

const children = services.map((s) => {
  const child = spawn(s.cmd, s.args, { cwd: path.join(root, s.cwd), shell: s.shell ?? false, env: process.env });
  const prefix = `\x1b[${s.color}m[${s.name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = '';
    stream.on('data', (chunk) => {
      buf += chunk;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const line of lines) if (line.trim()) out.write(prefix + line + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => console.log(`${prefix}to'xtadi (kod ${code})`));
  return child;
});

console.log('\nSayt:    http://localhost:5180');
console.log('Swagger: http://127.0.0.1:8000/docs\n');

const stop = () => {
  for (const c of children) {
    if (c.exitCode !== null) continue;
    if (win) spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
    else c.kill('SIGTERM');
  }
  setTimeout(() => process.exit(0), 500);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
