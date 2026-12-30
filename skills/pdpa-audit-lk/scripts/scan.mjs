#!/usr/bin/env node
// Lists the apps in a product folder and what they refer to. Read-only: prints
// JSON to stdout and never writes a file, runs project code or uses the network.
// It never prints setting values, source lines or full URLs.
import { lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONFIG_EXTENSIONS, IGNORED_HOSTS, PERSONAL_DATA_TERMS, PYTHON_SERVICE_PACKAGES, SERVICE_HOSTS, SERVICE_PACKAGES, SOURCE_EXTENSIONS } from './lib/patterns.mjs';
import { findParser } from './lib/stacks.mjs';

const SCHEMA_VERSION = 1;
const MAX_FILE_BYTES = 1_000_000;
const MAX_LINE_LENGTH = 2_000;
const MAX_EVIDENCE = 3;

const SKIPPED_DIRS = new Set([
  'node_modules', 'bower_components', 'Pods', 'DerivedData', 'vendor', 'dist', 'build', 'out',
  'target', 'coverage', '__pycache__', 'venv', 'site-packages', 'pdpa-audit',
]);
const SCANNED_HIDDEN_DIRS = new Set(['.github', '.circleci']);
const NATIVE_MANIFEST = /(\.gradle(\.kts)?|Podfile|\.xcodeproj)$/;
const NATIVE_DIRS = new Set(['ios', 'android', 'macos', 'windows', 'linux', 'web']);
const CROSS_PLATFORM_STACKS = new Set(['Expo', 'React Native', 'Flutter', 'Dart', 'Capacitor', 'Tauri']);
const KIND_ORDER = ['app', 'workspace', 'infrastructure', 'library'];

const ENV_FILE = /^\.env(\..+)?$|^\.envrc$|.\.env$/;
const TEST_FILE = /(^|\/)(__tests__|__mocks__|tests?|spec|e2e|fixtures)\/|\.(test|spec|stories)\.[^/]+$/;
const GENERATED_FILE = /(^|\/)(__generated__|generated)\/|\.(generated|g|gen)\.[^/]+$/;
const RECORD_FILE = /(^|\/)seeds?\/|(^|[/._-])(seed|seeds|seeder|dump)([._-][^/]*)?\.[^/.]+$/i;
const LOCK_FILE = /(^|[-.])lock(\.|$)|^npm-shrinkwrap\.json$|\.lockb?$/;
const COMPOSE_FILE = /^(docker-)?compose([\w.-]*)\.ya?ml$/;
const CI_FILE = /(^|\/)(\.github\/workflows\/[^/]+|\.circleci\/config|\.gitlab-ci|bitbucket-pipelines|azure-pipelines)\.ya?ml$/;

const URL_PATTERN = /\b(?:https?|wss?|postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?):\/\/(?:[^\s/@"'`<>]*@)?([A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?)(:\d+)?(?=[/?#\s"'`<>),;\\]|$)/g;
const REMOTE_IMPORT = /["'](?:npm:|https:\/\/esm\.sh\/)((?:@[\w.-]+\/)?[\w.-]+)/g;
const ENV_USE = /(?:process\.env|import\.meta\.env)(?:\.|\[["'])([A-Z][A-Z0-9_]*)|(?:Deno\.env\.get|os\.getenv|os\.environ\.get|getenv|Getenv|env)\(\s*["']([A-Z][A-Z0-9_]*)["']|(?:os\.environ|ENV)\[["']([A-Z][A-Z0-9_]*)["']\]/g;
const ENDPOINT_SETTING = /(^|_)(URL|URI|HOST|HOSTNAME|ENDPOINT|DSN|ORIGIN|DOMAIN|WEBHOOK)(_|$)/;
const PRIVATE_HOST = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.(local|localhost|test|internal)$/;

const byKey = (key) => (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);
const isInside = (child, parent) => parent === '.' || child === parent || child.startsWith(`${parent}/`);
const depthOf = (relative) => (relative === '.' ? 0 : relative.split('/').length);
const parentOf = (relative) => path.posix.dirname(relative);
const matchesHost = (host, suffix) => host === suffix || host.endsWith(`.${suffix}`);

function walk(root) {
  const directories = new Map();
  const repositories = [];
  const skipped = [];

  const visit = (relative) => {
    let entries;
    try {
      entries = readdirSync(path.join(root, relative), { withFileTypes: true });
    } catch {
      skipped.push({ path: relative, reason: 'folder could not be read' });
      return;
    }
    const files = new Map();
    const children = new Set();
    directories.set(relative, { files, children });

    for (const entry of entries.sort(byKey('name'))) {
      const child = relative === '.' ? entry.name : `${relative}/${entry.name}`;
      if (entry.name === '.git') {
        repositories.push(relative);
      } else if (entry.isSymbolicLink()) {
        skipped.push({ path: child, reason: 'symbolic link not followed' });
      } else if (entry.isDirectory()) {
        children.add(entry.name);
        if (SKIPPED_DIRS.has(entry.name)) {
          if (containsProject(path.join(root, child))) skipped.push({ path: child, reason: 'skipped folder name, but it contains a project file' });
        } else if (!entry.name.startsWith('.') || SCANNED_HIDDEN_DIRS.has(entry.name)) {
          visit(child);
        }
      } else if (entry.isFile()) {
        files.set(entry.name, child);
      }
    }
  };

  visit('.');
  return { directories, repositories, skipped };
}

function containsProject(directory) {
  if (['node_modules', 'pdpa-audit'].includes(path.basename(directory))) return false;
  try {
    return readdirSync(directory).some((name) => name === '.git' || findParser(name));
  } catch {
    return false;
  }
}

function createReader(root, skipped) {
  return (relative) => {
    const absolute = path.join(root, relative);
    try {
      if (lstatSync(absolute).size > MAX_FILE_BYTES) {
        skipped.push({ path: relative, reason: 'file larger than 1 MB' });
        return null;
      }
      return readFileSync(absolute, 'utf8');
    } catch {
      skipped.push({ path: relative, reason: 'file could not be read' });
      return null;
    }
  };
}

function detectUnit(relative, directory, read, skipped) {
  const { files, children } = directory;
  const parsed = [];
  const manifests = [];

  for (const [name, file] of files) {
    const parse = findParser(name);
    if (!parse) continue;
    const text = read(file);
    if (text === null) continue;
    manifests.push(file);
    try {
      parsed.push(parse(text, files, children));
    } catch {
      skipped.push({ path: file, reason: 'project file could not be parsed' });
    }
  }
  if (path.posix.basename(relative) === 'supabase' && (files.has('config.toml') || children.has('migrations') || children.has('functions'))) {
    manifests.push(files.get('config.toml') ?? `${relative}/`);
    parsed.push({ kind: 'app', type: 'backend', stack: ['Supabase'], dependencies: ['supabase'] });
  }
  if ([...children].some((name) => name.endsWith('.xcodeproj')) && !files.has('Podfile')) {
    manifests.push(...[...children].filter((name) => name.endsWith('.xcodeproj')).map((name) => (relative === '.' ? name : `${relative}/${name}`)));
    parsed.push({ kind: 'app', type: 'mobile or desktop app', stack: ['Xcode'], dependencies: [] });
  }
  if (manifests.length === 0) return null;

  const kind = KIND_ORDER.find((candidate) => parsed.some((result) => result.kind === candidate)) ?? 'unclassified';
  const primary = parsed.filter((result) => result.kind === kind);
  return {
    name: parsed.find((result) => result.name)?.name ?? path.posix.basename(relative),
    path: relative,
    kind,
    type: primary[0]?.type ?? 'unknown',
    stack: [...new Set(primary.flatMap((result) => result.stack))],
    manifests,
    dependencies: new Set(parsed.flatMap((result) => result.dependencies)),
    pythonDependencies: new Set(parsed.flatMap((result) => result.pythonDependencies ?? [])),
    versions: Object.assign({}, ...parsed.map((result) => result.versions ?? {})),
  };
}

function detectUnits(directories, read, skipped) {
  const units = [];
  for (const [relative, directory] of directories) {
    const unit = detectUnit(relative, directory, read, skipped);
    if (!unit) continue;
    // The ios and android folders of a cross-platform app are part of that app.
    const host = units.find((candidate) => candidate.kind === 'app'
      && candidate.stack.some((stack) => CROSS_PLATFORM_STACKS.has(stack))
      && unit.manifests.every((file) => NATIVE_MANIFEST.test(file))
      && relative !== candidate.path && isInside(relative, candidate.path)
      && NATIVE_DIRS.has(path.posix.relative(candidate.path, relative).split('/')[0]));
    if (host) {
      host.manifests.push(...unit.manifests);
      for (const name of unit.dependencies) host.dependencies.add(name);
    } else {
      units.push(unit);
    }
  }
  return units;
}

const closest = (file, items) => items.filter((item) => isInside(file, item.path)).sort((a, b) => depthOf(b.path) - depthOf(a.path))[0];

// A workspace root or loose files do not claim the folders below them, and no
// project claims files in a repository nested inside it.
function findOwner(file, units, repositories) {
  const owner = closest(file, units);
  if (!owner) return null;
  const repository = closest(file, repositories);
  if (repository && depthOf(repository.path) > depthOf(owner.path)) return null;
  const claimsFolders = owner.kind !== 'workspace' && !(owner.kind === 'unclassified' && owner.path === '.');
  return claimsFolders || parentOf(file) === owner.path || file.includes('/.github/') || file.startsWith('.github/') ? owner : null;
}

// Source outside any detected project is listed rather than dropped, so that an
// app with an unknown stack still reaches the confirmation step.
function createUnclassifiedUnit(file, units, repositories) {
  const container = closest(file, [...units, ...repositories])?.path ?? '.';
  const inner = container === '.' ? file : file.slice(container.length + 1);
  const isRepository = repositories.some((repository) => repository.path === container);
  const folder = inner.includes('/') ? inner.split('/')[0] : null;
  const location = !folder || (isRepository && container !== '.' && !units.some((unit) => unit.path === container))
    ? container
    : container === '.' ? folder : `${container}/${folder}`;
  return { name: path.posix.basename(location), path: location, kind: 'unclassified', type: 'unknown', stack: [], manifests: [], dependencies: new Set(), pythonDependencies: new Set(), versions: {} };
}

function addEvidence(map, key, evidence, extra = {}) {
  const entry = map.get(key) ?? { ...extra, count: 0, evidence: [] };
  entry.count += 1;
  if (entry.evidence.length < MAX_EVIDENCE) entry.evidence.push(evidence);
  map.set(key, entry);
}

const splitIdentifiers = (line) => line
  .replace(/(?<=[A-Za-z])(?:[_-]?No(?![a-z])|[_-]no(?![a-z])|_NO(?![A-Z]))/g, ' number')
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
  .replace(/([A-Za-z])[_-]?(\d)/g, '$1 #$2')
  .replace(/[_-]+/g, ' ')
  .toLowerCase();

export function readSettingNames(text) {
  const names = [];
  let openQuote = null;
  text.split(/\r?\n/).forEach((line, index) => {
    if (openQuote) {
      if (line.includes(openQuote)) openQuote = null;
      return;
    }
    const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!match) return;
    names.push({ name: match[1], line: index + 1 });
    const quote = match[2][0];
    if (['"', "'", '`'].includes(quote) && !match[2].slice(1).includes(quote)) openQuote = quote;
  });
  return names;
}

function scanSource(unit, file, text, knownTerms = new Set()) {
  const extension = path.posix.extname(file).toLowerCase();
  const isSource = SOURCE_EXTENSIONS.has(extension);
  const isManifest = Boolean(findParser(path.posix.basename(file)));

  text.split(/\r?\n/).forEach((line, index) => {
    const evidence = { file, line: index + 1 };
    if (!isManifest) {
      for (const [, matched] of line.matchAll(URL_PATTERN)) {
        const host = matched.toLowerCase();
        if (!host.includes('.') || PRIVATE_HOST.test(host) || IGNORED_HOSTS.some((suffix) => matchesHost(host, suffix))) continue;
        const known = SERVICE_HOSTS.find(([suffix]) => matchesHost(host, suffix));
        addEvidence(unit.hosts, host, evidence, { service: known?.[1] ?? null });
      }
    }
    if (!isSource || line.length > MAX_LINE_LENGTH) return;
    for (const [, name] of line.matchAll(REMOTE_IMPORT)) unit.dependencies.add(name.replace(/(.)@.*$/, '$1'));
    for (const match of line.matchAll(ENV_USE)) addEvidence(unit.settings, match[1] ?? match[2] ?? match[3], evidence);
    const words = splitIdentifiers(line);
    for (const [term, category, pattern, matchesLine] of PERSONAL_DATA_TERMS) {
      if (!knownTerms.has(term) && (pattern.test(words) || matchesLine?.(line, words))) addEvidence(unit.personalData, term, evidence, { category });
    }
  });
}

// Reduces any remote form to owner/name, which also drops embedded credentials.
export function toRepositorySlug(reference) {
  const cleaned = String(reference).trim().replace(/#.*$/, '').replace(/\.git\/?$/, '').replace(/\/$/, '');
  const match = cleaned.match(/(?:^|[/:])([\w.-]+)\/([\w.-]+)$/);
  return match ? `${match[1]}/${match[2]}`.toLowerCase() : null;
}

function readRepository(root, relative) {
  const git = path.join(root, relative, '.git');
  let remote = null;
  try {
    if (statSync(git).isDirectory()) {
      const config = readFileSync(path.join(git, 'config'), 'utf8');
      const url = config.match(/\[remote "origin"\][^[]*?\n\s*url\s*=\s*(.+)/)?.[1];
      remote = url ? toRepositorySlug(url) : null;
    }
  } catch {
    remote = null;
  }
  return { path: relative, remote };
}

function findMissing({ units, repositories, directories, read }) {
  const missing = [];
  const packageNames = new Set(units.map((unit) => unit.name));
  const remotes = new Set(repositories.map((repository) => repository.remote).filter(Boolean));
  const isPresent = (target) => {
    if (target.startsWith('..')) return false;
    return directories.has(target) || directories.get(parentOf(target))?.files.has(path.posix.basename(target));
  };
  const add = (type, reference, file, line = null) => missing.push({ type, reference, file, line });
  const addRepository = (type, reference, file, line) => {
    const slug = toRepositorySlug(reference);
    if (slug && !remotes.has(slug)) add(type, slug, file, line);
  };

  for (const unit of units) {
    const manifest = unit.manifests.find((file) => file.endsWith('package.json') && parentOf(file) === unit.path);
    for (const [name, version] of Object.entries(unit.versions)) {
      if (typeof version !== 'string') continue;
      const local = version.match(/^(?:file|link|portal):(.+)$/)?.[1];
      if (local) {
        const target = path.posix.normalize(path.posix.join(unit.path, local));
        if (!isPresent(target)) add('local package', name, manifest);
      } else if (version.startsWith('workspace:')) {
        if (!packageNames.has(name)) add('workspace package', name, manifest);
      } else if (/^(git(\+|:|@)|github:|gitlab:|bitbucket:|https?:.*\.git)|^[\w.-]+\/[\w.-]+(#.*)?$/.test(version)) {
        addRepository('git dependency', version, manifest, null);
      }
    }
  }

  for (const [relative, { files }] of directories) {
    for (const [name, file] of files) {
      const isCi = CI_FILE.test(file);
      const isCompose = COMPOSE_FILE.test(name);
      if (name !== '.gitmodules' && !isCi && !isCompose) continue;
      const lines = (read(file) ?? '').split(/\r?\n/);
      lines.forEach((line, index) => {
        if (name === '.gitmodules') {
          const target = line.match(/^\s*path\s*=\s*(.+?)\s*$/)?.[1];
          if (!target) return;
          const directory = directories.get(path.posix.normalize(path.posix.join(relative, target)));
          if (!directory || directory.files.size + directory.children.size === 0) add('git submodule', target, file, index + 1);
        } else if (isCompose) {
          const target = line.match(/^\s*(?:build|context):\s*["']?([^"'\s#]+)/)?.[1];
          if (!target || /^[a-z+]+:|\$/.test(target)) return;
          if (!isPresent(path.posix.normalize(path.posix.join(relative, target)))) add('Docker build folder', target, file, index + 1);
        } else {
          const repository = line.match(/^\s*repository:\s*["']?([\w.-]+\/[\w.-]+)["']?\s*$/)?.[1];
          if (repository) addRepository('repository used in CI', repository, file, index + 1);
        }
      });
    }
  }
  return missing;
}

const toList = (map, key) => [...map].map(([value, entry]) => ({ [key]: value, ...entry })).sort(byKey(key));

function describeServices(unit) {
  const services = new Map();
  const add = (name, category, source) => {
    const entry = services.get(name) ?? { category, sources: new Set() };
    entry.category ??= category;
    entry.sources.add(source);
    services.set(name, entry);
  };
  const addPackages = (dependencies, patterns) => {
    for (const dependency of dependencies) {
      for (const [pattern, name, category] of patterns) {
        if (pattern.test(dependency)) add(name, category, `package ${dependency}`);
      }
    }
  };
  addPackages(unit.dependencies, SERVICE_PACKAGES);
  addPackages(unit.pythonDependencies, PYTHON_SERVICE_PACKAGES);
  for (const [host, { service }] of unit.hosts) {
    if (service) add(service, null, `host ${host}`);
  }
  return [...services].map(([name, { category, sources }]) => ({ name, category, sources: [...sources].sort() })).sort(byKey('name'));
}

export function scan(target) {
  const root = realpathSync(target);
  const { directories, repositories: repositoryPaths, skipped } = walk(root);
  const read = createReader(root, skipped);
  const repositories = repositoryPaths.map((relative) => readRepository(root, relative));
  const units = detectUnits(directories, read, skipped);
  const prepare = (unit) => Object.assign(unit, { hosts: new Map(), settings: new Map(), personalData: new Map() });
  units.forEach(prepare);
  const detected = [...units];
  const secondary = [];

  for (const [, { files }] of directories) {
    for (const [name, file] of files) {
      const extension = path.posix.extname(name).toLowerCase();
      const isEnv = ENV_FILE.test(name);
      const isScannable = (SOURCE_EXTENSIONS.has(extension) || CONFIG_EXTENSIONS.has(extension)) && !LOCK_FILE.test(name) && !TEST_FILE.test(file);
      if (!isEnv && !isScannable) continue;

      let unit = findOwner(file, units, repositories);
      if (!unit) {
        if (!isEnv && !SOURCE_EXTENSIONS.has(extension)) continue;
        unit = prepare(createUnclassifiedUnit(file, units, repositories));
        units.push(unit);
      }
      const text = read(file);
      if (text === null) continue;
      if (isEnv) readSettingNames(text).forEach(({ name: setting, line }) => addEvidence(unit.settings, setting, { file, line }));
      else if (GENERATED_FILE.test(file) || RECORD_FILE.test(file)) secondary.push({ unit, file, text });
      else scanSource(unit, file, text);
    }
  }

  // Generated code repeats other source, and seed files may hold real records, so both only add what is missing elsewhere.
  const sourceTerms = new Map(units.map((unit) => [unit, new Set(unit.personalData.keys())]));
  for (const { unit, file, text } of secondary) scanSource(unit, file, text, sourceTerms.get(unit));

  const describe = (unit) => {
    const personalData = toList(unit.personalData, 'term');
    const repository = closest(unit.path, repositories);
    return {
      name: unit.name === '.' ? path.basename(root) : unit.name,
      path: unit.path,
      repository: repository?.path ?? null,
      kind: unit.kind,
      type: unit.type,
      stack: unit.stack,
      manifests: unit.manifests,
      personalData: { status: personalData.length > 0 ? 'likely' : 'unknown', hints: personalData },
      services: describeServices(unit),
      unrecognisedHosts: toList(unit.hosts, 'host').filter((entry) => !entry.service).map(({ service, ...entry }) => entry),
      endpointSettings: toList(unit.settings, 'name').filter((entry) => ENDPOINT_SETTING.test(entry.name)),
      otherSettings: toList(unit.settings, 'name').filter((entry) => !ENDPOINT_SETTING.test(entry.name)).map((entry) => entry.name),
    };
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    repositories,
    projects: units.map(describe).sort(byKey('path')),
    missing: findMissing({ units: detected, repositories, directories, read }),
    skipped: [...new Map(skipped.map((entry) => [`${entry.path}:${entry.reason}`, entry])).values()].sort(byKey('path')),
    notes: [
      'Personal data hints come from names in code, and from the two Sri Lankan NIC formats. "unknown" does not mean none.',
      'A national identity number hint may point to a real number written in the code. Do not display that line.',
      'Hosts and personal data are not read from tests or fixtures.',
      'Personal data in generated code, seeds and dumps is listed only if it was not found elsewhere. Do not display lines from seeds or dumps.',
      `Folders with these names are skipped: ${[...SKIPPED_DIRS].join(', ')}. Hidden folders are skipped too, except CI.`,
      'Unrecognised hosts and endpoint settings may point to an app that is not in this folder.',
    ],
  };
}

function main([target = '.', ...rest]) {
  if (['-h', '--help'].includes(target) || rest.length > 0) {
    process.stdout.write('Usage: node scan.mjs [product-folder]\nPrints the apps found as JSON. Writes no files.\n');
    process.exitCode = rest.length > 0 ? 1 : 0;
    return;
  }
  try {
    if (!statSync(target).isDirectory()) throw new Error('not a folder');
    process.stdout.write(`${JSON.stringify(scan(target), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Could not scan ${target}: ${error.message}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) main(process.argv.slice(2));
