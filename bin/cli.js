#!/usr/bin/env node
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const SKILL_NAME = 'pdpa-audit-lk';
const SOURCE = fileURLToPath(new URL(`../skills/${SKILL_NAME}/`, import.meta.url));
const MINIMUM_NODE = 22;
const LAW_CHECK_MAX_DAYS = 30;
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const AGENT_FOLDERS = { claude: '.claude/skills', codex: '.agents/skills' };

const USAGE = `Usage: npx ${SKILL_NAME} init [options]

Copies the skill into the current folder, which should be the product folder.
Nothing else is changed, and no network is used.

Options:
  --agent <name>  claude (.claude/skills, the default), codex (.agents/skills) or all
  --global        Install in your home folder, for every project
  --force         Replace a different version that is already installed
  --version       Show the version
  --help          Show this help`;

class UserError extends Error {}

function readVersion() {
  return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
}

export function describeLawCheck(text, now = new Date()) {
  const date = text.match(/^Law checked on: (\d{4}-\d{2}-\d{2})$/m)?.[1];
  if (!date) throw new Error('legal-status.md has no "Law checked on" date');
  const days = Math.floor((now - new Date(date)) / DAY_IN_MS);
  const lines = [`Law checked on ${date}.`];
  if (days > LAW_CHECK_MAX_DAYS) {
    lines.push(`Warning: that is ${days} days ago. Run "npx ${SKILL_NAME}@latest init" to look for a newer version. The audit also checks for changes to the law.`);
  }
  return lines;
}

const listFiles = (root) => readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => !entry.isDirectory() && entry.name !== '.DS_Store')
  .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
  .sort();

function isSameCopy(target) {
  const files = listFiles(SOURCE);
  return files.join('\n') === listFiles(target).join('\n')
    && files.every((file) => readFileSync(path.join(SOURCE, file)).equals(readFileSync(path.join(target, file))));
}

function findExisting(target) {
  const stats = lstatSync(target, { throwIfNoEntry: false });
  if (!stats) return 'none';
  const manifest = path.join(target, 'SKILL.md');
  const isSkill = stats.isDirectory() && existsSync(manifest) && new RegExp(`^name: ${SKILL_NAME}$`, 'm').test(readFileSync(manifest, 'utf8'));
  if (!isSkill) throw new UserError(`${target} exists and is not a copy of this skill, so it was left alone. Move it and try again.`);
  return isSameCopy(target) ? 'same' : 'different';
}

// Copies beside the target first, so that a failed copy never leaves a broken skill.
function install(target) {
  mkdirSync(path.dirname(target), { recursive: true });
  const staging = mkdtempSync(path.join(path.dirname(target), `.${SKILL_NAME}-`));
  try {
    const next = path.join(staging, 'next');
    const previous = path.join(staging, 'previous');
    cpSync(SOURCE, next, { recursive: true });
    if (existsSync(target)) renameSync(target, previous);
    try {
      renameSync(next, target);
    } catch (error) {
      if (existsSync(previous)) renameSync(previous, target);
      throw error;
    }
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

function init({ agent, global: isGlobal, force }) {
  const agents = agent === 'all' ? Object.keys(AGENT_FOLDERS) : [agent];
  if (!agents.every((name) => Object.hasOwn(AGENT_FOLDERS, name))) {
    throw new UserError(`Unknown agent "${agent}". Use ${Object.keys(AGENT_FOLDERS).join(', ')} or all.`);
  }
  const root = isGlobal ? homedir() : process.cwd();
  const targets = agents.map((name) => path.join(root, AGENT_FOLDERS[name], SKILL_NAME));
  // Check every target before changing any of them.
  const states = targets.map(findExisting);
  const blocked = targets.filter((_, index) => states[index] === 'different');
  if (blocked.length > 0 && !force) {
    throw new UserError(`A different version, or an edited copy, is installed at:\n${blocked.map((target) => `  ${target}`).join('\n')}\nUse --force to replace it. Any edits to it will be lost.`);
  }
  targets.forEach((target, index) => {
    if (states[index] !== 'same') install(target);
    console.log(`${{ none: 'Installed', different: 'Replaced', same: 'Already up to date' }[states[index]]}: ${target}`);
  });
  console.log(`\n${describeLawCheck(readFileSync(path.join(SOURCE, 'references/legal-status.md'), 'utf8')).join('\n')}`);
  console.log('\nStart a new agent session in the product folder and ask: "Run a PDPA audit of this product."');
  console.log('The report is a gap assessment. It is not legal advice and does not certify compliance.');
}

function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      agent: { type: 'string', default: 'claude' },
      global: { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
      version: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.version) return console.log(readVersion());
  if (values.help || positionals.length === 0) return console.log(USAGE);
  if (positionals.length > 1 || positionals[0] !== 'init') throw new UserError(`Unknown command "${positionals.join(' ')}".\n\n${USAGE}`);
  if (Number(process.versions.node.split('.')[0]) < MINIMUM_NODE) {
    throw new UserError(`Node.js ${MINIMUM_NODE} or later is needed. This is ${process.versions.node}.`);
  }
  return init(values);
}

// npm runs this file through a link, so compare real paths.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    const isExpected = error instanceof UserError || error.code?.startsWith('ERR_PARSE_ARGS');
    console.error(isExpected ? error.message : `Could not install: ${error.message}`);
    process.exitCode = 1;
  }
}
