import { appendFileSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { compare, markdown } from './contrast.mjs';

function readJson(root, path, label) {
  if (!path || extname(path).toLowerCase() !== '.json') throw new Error('Expected a JSON file input: ' + label);
  const real = realpathSync(resolve(root, path));
  const part = relative(root, real);
  if (!part || isAbsolute(part) || part === '..' || part.startsWith('..' + sep)) {
    throw new Error('Inputs must stay inside the workspace: ' + label);
  }
  const stat = statSync(real);
  if (!stat.isFile() || stat.size > 1_048_576) throw new Error('Expected a regular JSON file no larger than 1 MiB: ' + label);
  try { return JSON.parse(readFileSync(real, 'utf8').replace(/^\uFEFF/u, '')); }
  catch { throw new Error('Could not read valid JSON for ' + label); }
}

try {
  const input = key => (process.env['INPUT_' + key] || '').trim();
  const argv = process.argv.slice(2);
  if (argv.length !== 0 && argv.length !== 3) throw new Error('Usage: node index.mjs BEFORE.json AFTER.json CHECKS.json');
  const [before, after, checks] = argv.length ? argv : [input('BEFORE'), input('AFTER'), input('CHECKS')];
  const mode = input('FAIL-ON') || 'none';
  if (!['none', 'regressions'].includes(mode)) throw new Error('fail-on must be none or regressions');
  const root = realpathSync(process.env.GITHUB_WORKSPACE || process.cwd());
  const rows = compare(readJson(root, before, 'before'), readJson(root, after, 'after'), readJson(root, checks, 'checks'));
  const result = markdown(rows);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, result);
  else process.stdout.write(result);
  if (mode === 'regressions' && rows.some(row => row.regressed)) process.exitCode = 1;
} catch (error) {
  console.error('Contrast diff failed:', String(error.message).replace(/[\r\n]+/gu, ' '));
  process.exitCode = 1;
}
