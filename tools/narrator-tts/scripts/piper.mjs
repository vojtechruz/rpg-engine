// Sets Piper up next to the tool: `install` creates .venv with piper-tts,
// `voices <name...>` downloads voice models into .piper. Both locations can be
// overridden at generation time with PIPER_PYTHON and PIPER_DATA_DIR.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const venv = join(root, '.venv');
const dataDir = process.env['PIPER_DATA_DIR'] ?? join(root, '.piper');
const venvPython = join(venv, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const python = process.env['PIPER_PYTHON'] ?? venvPython;

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const [command, ...rest] = process.argv.slice(2);
switch (command) {
  case 'install': {
    if (!existsSync(venvPython)) run(process.env['PYTHON'] ?? 'python', ['-m', 'venv', venv]);
    run(venvPython, ['-m', 'pip', 'install', '--disable-pip-version-check', '--upgrade', 'piper-tts']);
    break;
  }
  case 'voices': {
    if (rest.length === 0) {
      console.error('usage: npm run piper:voices -- cs_CZ-jirka-medium en_US-lessac-medium');
      process.exit(2);
    }
    mkdirSync(dataDir, { recursive: true });
    run(python, ['-m', 'piper.download_voices', '--data-dir', dataDir, ...rest]);
    break;
  }
  default:
    console.error('usage: node scripts/piper.mjs install | voices <voice...>');
    process.exit(2);
}
