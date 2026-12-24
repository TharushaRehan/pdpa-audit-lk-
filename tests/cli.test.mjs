import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { describeLawCheck } from '../bin/cli.js';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const CLI = path.join(REPO, 'bin/cli.js');
const CLAUDE = '.claude/skills/pdpa-audit-lk';
const CODEX = '.agents/skills/pdpa-audit-lk';
// npm passes its own options to scripts, so "npm publish --dry-run" would stop "npm pack" from writing a file.
const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^npm_/i.test(name)));
const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'pdpa-cli-')));
after(() => rmSync(root, { recursive: true, force: true }));

const createFolder = (name) => {
  const folder = path.join(root, name);
  mkdirSync(folder);
  return folder;
};
const run = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, HOME: cwd, USERPROFILE: cwd } });
const list = (folder) => readdirSync(folder, { recursive: true }).filter((name) => !name.endsWith('.DS_Store')).sort();

test('installs a complete copy and nothing else', () => {
  const folder = createFolder('install');
  const result = run(folder, 'init');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^Installed: /);
  assert.match(result.stdout, /Law checked on \d{4}-\d{2}-\d{2}\./);
  assert.deepEqual(readdirSync(folder), ['.claude']);
  assert.deepEqual(readdirSync(path.join(folder, '.claude/skills')), ['pdpa-audit-lk']);
  assert.deepEqual(list(path.join(folder, CLAUDE)), list(path.join(REPO, 'skills/pdpa-audit-lk')));
  assert.match(run(folder, 'init').stdout, /Already up to date/);
});

test('installs for each agent and in the home folder', () => {
  const folder = createFolder('agents');
  assert.equal(run(folder, 'init', '--agent', 'codex').status, 0);
  assert.deepEqual(readdirSync(folder), ['.agents']);
  assert.equal(run(folder, 'init', '--global', '--agent', 'all').status, 0);
  assert.ok(existsSync(path.join(folder, CLAUDE, 'SKILL.md')) && existsSync(path.join(folder, CODEX, 'SKILL.md')));
});

test('replaces a changed copy only with --force', () => {
  const folder = createFolder('force');
  run(folder, 'init');
  const file = path.join(folder, CLAUDE, 'SKILL.md');
  writeFileSync(file, `${readFileSync(file, 'utf8')}edited`);
  writeFileSync(path.join(folder, CLAUDE, 'old.md'), 'from an old version');
  const refused = run(folder, 'init', '--agent', 'all');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /--force/);
  assert.match(readFileSync(file, 'utf8'), /edited$/);
  assert.equal(existsSync(path.join(folder, CODEX)), false);
  assert.match(run(folder, 'init', '--force').stdout, /Replaced/);
  assert.doesNotMatch(readFileSync(file, 'utf8'), /edited$/);
  assert.equal(existsSync(path.join(folder, CLAUDE, 'old.md')), false);
  assert.deepEqual(readdirSync(path.join(folder, '.claude/skills')), ['pdpa-audit-lk']);
});

test('never replaces something that is not this skill', () => {
  const folder = createFolder('other');
  const target = path.join(folder, CLAUDE);
  mkdirSync(target, { recursive: true });
  writeFileSync(path.join(target, 'notes.txt'), 'mine');
  assert.equal(run(folder, 'init', '--force').status, 1);
  assert.equal(readFileSync(path.join(target, 'notes.txt'), 'utf8'), 'mine');

  const linked = createFolder('linked');
  mkdirSync(path.join(linked, '.claude/skills'), { recursive: true });
  symlinkSync(path.join(REPO, 'skills/pdpa-audit-lk'), path.join(linked, CLAUDE));
  assert.equal(run(linked, 'init', '--force').status, 1);
});

test('explains wrong use and changes nothing', () => {
  const folder = createFolder('usage');
  assert.match(run(folder).stdout, /Usage/);
  assert.match(run(folder, '--help').stdout, /--agent/);
  assert.equal(run(folder, '--version').stdout.trim(), JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8')).version);
  for (const args of [['remove'], ['init', 'here'], ['init', '--agent', 'toString'], ['init', '--nope']]) {
    const result = run(folder, ...args);
    assert.equal(result.status, 1, args.join(' '));
    assert.doesNotMatch(result.stderr, /\n {4}at /);
  }
  assert.deepEqual(readdirSync(folder), []);
});

test('warns when the law check is old', () => {
  const text = '# Legal status\n\nLaw checked on: 2026-12-23\n';
  assert.equal(describeLawCheck(text, new Date('2027-01-20')).length, 1);
  assert.match(describeLawCheck(text, new Date('2027-03-01')).join('\n'), /Warning: that is 68 days ago/);
  assert.throws(() => describeLawCheck('no date'));
});

test('the packed package installs and runs in a clean folder', () => {
  const npm = (cwd, ...args) => {
    const result = spawnSync('npm', ['--offline', '--no-audit', '--no-fund', '--cache', path.join(root, 'npm-cache'), ...args], { cwd, encoding: 'utf8', env: CLEAN_ENV, shell: process.platform === 'win32' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const tarballs = createFolder('tarball');
  const [{ filename, files }] = JSON.parse(npm(REPO, 'pack', '--json', '--pack-destination', tarballs));
  const names = files.map(({ path: name }) => name);
  for (const name of names) assert.match(name, /^(bin\/cli\.js|skills\/pdpa-audit-lk\/.+|package\.json|README\.md|LICENSE)$/);
  for (const name of ['bin/cli.js', 'LICENSE', 'README.md']) assert.ok(names.includes(name), name);

  const folder = createFolder('clean');
  writeFileSync(path.join(folder, 'package.json'), '{"private":true}');
  npm(folder, 'install', path.join(tarballs, filename));
  assert.deepEqual(readdirSync(path.join(folder, 'node_modules')).filter((name) => !name.startsWith('.')), ['pdpa-audit-lk']);
  assert.match(npm(folder, 'exec', '--', 'pdpa-audit-lk', 'init'), /Installed/);

  const scan = spawnSync(process.execPath, [path.join(folder, CLAUDE, 'scripts/scan.mjs'), folder], { encoding: 'utf8' });
  assert.equal(scan.status, 0, scan.stderr);
  assert.doesNotMatch(JSON.stringify(JSON.parse(scan.stdout).projects), /\.claude/);
});
