import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readSettingNames, scan, toRepositorySlug } from '../skills/pdpa-audit-lk/scripts/scan.mjs';

const SCRIPT = fileURLToPath(new URL('../skills/pdpa-audit-lk/scripts/scan.mjs', import.meta.url));

function createProduct(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), 'pdpa-scan-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }
  return root;
}

const byPath = (result) => Object.fromEntries(result.projects.map((project) => [project.path, project]));
const gitConfig = (url) => `[core]\n\tbare = false\n[remote "origin"]\n\turl = ${url}\n\tfetch = x\n`;

test('finds separate repos and apps inside a monorepo', (t) => {
  const projects = byPath(scan(createProduct(t, {
    'mobile/.git/config': gitConfig('git@github.com:acme/mobile.git'),
    'mobile/package.json': { name: 'mobile', dependencies: { expo: '1', 'react-native': '1' } },
    'platform/package.json': { name: 'platform', workspaces: ['apps/*'], devDependencies: { vite: '1' } },
    'platform/apps/web/package.json': { name: 'web', dependencies: { next: '1' } },
    'platform/apps/api/package.json': { name: 'api', dependencies: { express: '1' } },
    'platform/packages/ui/package.json': { name: 'ui', peerDependencies: { next: '1' }, devDependencies: { next: '1' } },
    'db/supabase/config.toml': 'project_id = "x"',
    'legacy/build.gradle': "plugins { id 'org.springframework.boot' version '3' }",
    'admin/requirements.txt': 'Django==5.0\n',
  })));
  assert.deepEqual(Object.fromEntries(Object.entries(projects).map(([key, value]) => [key, [value.kind, value.type]])), {
    admin: ['app', 'web app or API'],
    'db/supabase': ['app', 'backend'],
    legacy: ['app', 'API'],
    mobile: ['app', 'mobile app'],
    platform: ['workspace', 'workspace root'],
    'platform/apps/api': ['app', 'API'],
    'platform/apps/web': ['app', 'web app'],
    'platform/packages/ui': ['library', 'library or script'],
  });
  assert.equal(projects.mobile.repository, 'mobile');
});

test('merges native folders into a cross-platform app but keeps a nested web project', (t) => {
  const projects = byPath(scan(createProduct(t, {
    'app/package.json': { name: 'app', dependencies: { expo: '1' } },
    'app/android/settings.gradle': '',
    'app/android/app/build.gradle': "apply plugin: 'com.android.application'\nimplementation 'com.onesignal:OneSignal:5'",
    'app/ios/Podfile': "pod 'Sentry'",
    'app/web/package.json': { name: 'site', dependencies: { astro: '1' } },
  })));
  assert.deepEqual(Object.keys(projects), ['app', 'app/web']);
  assert.deepEqual(projects.app.services.map((service) => service.name), ['OneSignal', 'Sentry']);
});

test('lists source with an unknown stack instead of dropping it', (t) => {
  const projects = byPath(scan(createProduct(t, {
    'deploy.sh': 'echo hi',
    'package.json': { workspaces: ['apps/*'] },
    'portal/index.php': '<?php $email = 1;',
    'nested/.git/config': gitConfig('git@github.com:acme/nested.git'),
    'nested/src/main.ex': 'x',
    'apps/api/package.json': { dependencies: { koa: '1' } },
    'apps/api/index.js': '',
  })));
  assert.equal(projects.portal.kind, 'unclassified');
  assert.equal(projects.portal.personalData.status, 'likely');
  assert.equal(projects.nested.kind, 'unclassified');
  assert.equal(projects['apps/api'].kind, 'app');
  assert.equal(projects['.'].kind, 'workspace');
});

test('reports references to code that is not in the folder', (t) => {
  const { missing } = scan(createProduct(t, {
    'web/.git/config': gitConfig('https://github.com/acme/web.git'),
    'web/package.json': {
      name: 'web',
      dependencies: { next: '1', '@acme/gone': 'workspace:*', shared: 'file:../shared', here: 'file:../here', kit: 'github:acme/kit', self: 'acme/web' },
    },
    'here/package.json': { name: 'here' },
    'web/.gitmodules': '[submodule "core"]\n\tpath = core\n\turl = x\n',
    'web/docker-compose.yml': 'services:\n  api:\n    build: ../api\n  web:\n    build:\n      context: .\n',
    'web/.github/workflows/e2e.yml': 'steps:\n  - with:\n      repository: acme/worker\n  - with:\n      repository: acme/web\n',
  }));
  assert.deepEqual(missing.map(({ type, reference }) => `${type}: ${reference}`).sort(), [
    'Docker build folder: ../api',
    'git dependency: acme/kit',
    'git submodule: core',
    'local package: shared',
    'repository used in CI: acme/worker',
    'workspace package: @acme/gone',
  ]);
});

test('finds personal data in run-together, numbered and local field names', (t) => {
  const terms = (line) => scan(createProduct(t, { 'api/package.json': { dependencies: { express: '1' } }, 'api/a.ts': line }))
    .projects[0].personalData.hints.map((hint) => hint.term);
  const found = {
    firstname: 'name', nameWithInitials: 'name', emails: 'email address', phone1: 'phone number', phonenumber: 'phone number',
    contactNumber: 'phone number', contact_no: 'phone number', telNo: 'phone number', addressLine1: 'postal address', address2: 'postal address',
    permanentAddress: 'postal address', nicnumber: 'national identity number', dateofbirth: 'date of birth or age', accountNo: 'financial data',
    nationality: 'nationality', maritalStatus: 'marital status', latLng: 'location',
    latLong: 'location', lat_long: 'location', address_2: 'postal address', NIC_NO: 'national identity number', accountNoOld: 'financial data',
  };
  for (const [field, term] of Object.entries(found)) assert.deepEqual(terms(`type A = { ${field}: string };`), [term], field);
  for (const line of ['const filename = hostname;', '// This account no longer exists', '// contact no one', 'const macAddress = sha256(base64);', '// avoid a race condition',
    'const nic0 = attach(nic1, nic_2);', '// address 2 issues', '// account no access', '// contact no-reply senders', 'const macAddress1 = memoryAddress2;']) {
    assert.deepEqual(terms(line), [], line);
  }
  // A column type or label may follow the name.
  assert.deepEqual(terms('account_no varchar(20),'), ['financial data']);
  assert.deepEqual(terms('mobileno varchar(20), address2 text,'), ['phone number', 'postal address']);
  assert.deepEqual(terms('<label>Contact No</label>'), ['phone number']);
});

test('separates known services from unrecognised hosts', (t) => {
  const { web } = byPath(scan(createProduct(t, {
    'web/package.json': { dependencies: { next: '1', '@supabase/supabase-js': '2' } },
    'web/a.ts': [
      'fetch("https://api.acme.lk/v1/users?token=abc")',
      'fetch("https://o1.ingest.sentry.io/1")',
      'fetch("http://localhost:3000")',
      '// https://example.com/docs',
      'const base = process.env.BILLING_API_URL; const key = process.env.SECRET_KEY',
    ].join('\n'),
    'web/a.test.ts': 'fetch("https://only-in-tests.lk")',
  })));
  assert.deepEqual(web.services.map((service) => service.name), ['Sentry', 'Supabase']);
  assert.deepEqual(web.unrecognisedHosts, [{ host: 'api.acme.lk', count: 1, evidence: [{ file: 'web/a.ts', line: 1 }] }]);
  assert.deepEqual(web.endpointSettings.map((setting) => setting.name), ['BILLING_API_URL']);
  assert.deepEqual(web.otherSettings, ['SECRET_KEY']);
});

test('hints at personal data and never claims there is none', (t) => {
  const projects = byPath(scan(createProduct(t, {
    'api/package.json': { dependencies: { express: '1' } },
    'api/schema.sql': 'create table p (\n  date_of_birth date,\n  bloodGroup text,\n  guardianPhone text\n);',
    'empty/package.json': { dependencies: { express: '1' } },
    'empty/a.js': 'const children = props.children; const emailish = 1;',
  })));
  assert.deepEqual(projects.api.personalData.hints.map((hint) => hint.term), ['data about children', 'date of birth or age', 'health data', 'phone number']);
  assert.equal(projects.empty.personalData.status, 'unknown');
});

test('never prints values, credentials or source lines', (t) => {
  const root = createProduct(t, {
    'api/.git/config': gitConfig('https://user:CANARY1@github.com/acme/api.git'),
    'api/package.json': { dependencies: { express: '1', kit: 'git+https://CANARY2@github.com/acme/kit.git' } },
    'api/.env': 'API_KEY=CANARY3\nBASE_URL=https://CANARY4.lk\nPEM="-----BEGIN\nCANARY5=\n-----END"\nLAST=1\n',
    'api/db.ts': [
      'const url = "postgres://admin:CANARY6@db.acme.lk:5432/x"',
      'const odd = "postgres://CANARY7:pa/ss@db.acme.lk"',
      'const email = "CANARY8@mail.lk"',
      'fetch("https://hooks.slack.com/services/CANARY9")',
    ].join('\n'),
  });
  const output = execFileSync(process.execPath, [SCRIPT, root], { encoding: 'utf8' });
  assert.doesNotMatch(output, /canary/i);
  assert.match(output, /db\.acme\.lk/);
  assert.match(output, /"LAST"/);
});

test('changes nothing and does not leave the folder', (t) => {
  const outside = createProduct(t, { 'package.json': { name: 'outside', dependencies: { express: '1' } } });
  const root = createProduct(t, {
    'app/package.json': { name: 'app', dependencies: { next: '1' } },
    'app/node_modules/x/package.json': { name: 'x' },
    'vendor/package.json': { name: 'vendor-portal' },
    'broken/package.json': '{ nope',
  });
  symlinkSync(outside, path.join(root, 'linked'));
  const snapshot = () => readdirSync(root, { recursive: true }).sort().map((name) => {
    try { return `${name}:${statSync(path.join(root, name)).mtimeMs}`; } catch { return name; }
  });
  const before = snapshot();
  const result = scan(root);
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(result.projects.map((project) => project.path), ['app', 'broken']);
  assert.deepEqual(result.skipped.map(({ path: skippedPath }) => skippedPath), ['broken/package.json', 'linked', 'vendor']);
});

test('fails clearly on a missing folder', () => {
  const result = spawnSync(process.execPath, [SCRIPT, '/no/such/folder'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Could not scan/);
});

test('helpers', () => {
  assert.deepEqual(readSettingNames('export A_B = 1\n# C=2\nD=').map(({ name }) => name), ['A_B', 'D']);
  assert.equal(toRepositorySlug('git@github.com:Acme/App.git'), 'acme/app');
  assert.equal(toRepositorySlug('https://x:y@github.com/acme/app'), 'acme/app');
});

test('prefers written source over generated code and seeds as evidence', (t) => {
  const [api] = scan(createProduct(t, {
    'package.json': { name: 'api', dependencies: { express: '1' } },
    'generated/client.ts': '// https://pris.ly/d/client\nexport type User = { email: string; gender: string };\n',
    'prisma/seed-demo.ts': 'create({ email: null, phone: null });\n',
    'src/user.ts': 'export const user = { email: null };\n',
  })).projects;
  const evidence = Object.fromEntries(api.personalData.hints.map((hint) => [hint.term, hint.evidence.map((entry) => entry.file)]));
  assert.deepEqual(evidence['email address'], ['src/user.ts']);
  assert.deepEqual(evidence.gender, ['generated/client.ts']);
  assert.deepEqual(evidence['phone number'], ['prisma/seed-demo.ts']);
  assert.deepEqual(api.unrecognisedHosts, []);
});

test('finds AI services from their SDK, LangChain or AI SDK package', (t) => {
  const { api, worker } = byPath(scan(createProduct(t, {
    'api/package.json': {
      dependencies: {
        '@nestjs/core': '1', '@mistralai/mistralai': '1', 'groq-sdk': '1', '@langchain/openai': '1', '@langchain/core': '1',
        '@ai-sdk/google': '1', '@ai-sdk/google-vertex': '1', '@langfuse/tracing': '1',
      },
    },
    'api/a.ts': 'fetch("https://api.cohere.com/v2/chat"); fetch("https://eu.cloud.langfuse.com/api")',
    'worker/requirements.txt': 'celery==5\nlangchain-anthropic==1.0\nmistralai>=1\nlangsmith\n',
  })));
  const names = (project) => project.services.map((service) => service.name);
  assert.deepEqual(names(api), ['Cohere', 'Google Cloud', 'Google Gemini', 'Groq', 'Langfuse', 'Mistral AI', 'OpenAI']);
  assert.deepEqual(names(worker), ['Anthropic', 'LangSmith', 'Mistral AI']);
  assert.deepEqual(api.unrecognisedHosts, []);

  // On npm, groq is the query language of the Sanity CMS.
  const { site } = byPath(scan(createProduct(t, { 'site/package.json': { dependencies: { next: '1', groq: '3' } } })));
  assert.deepEqual(site.services, []);
});

test('finds AI SDK providers and Python packages, and tells npm and Python names apart', (t) => {
  const { api, worker, site } = byPath(scan(createProduct(t, {
    'api/package.json': {
      dependencies: { express: '1', '@ai-sdk/togetherai': '1', '@ai-sdk/replicate': '1', '@ai-sdk/elevenlabs': '1', '@ai-sdk/huggingface': '1', 'cohere-ai': '1' },
    },
    'worker/requirements.txt': 'celery==5\nlangchain_openai==1.0\nhuggingface_hub>=1\ncohere\ngroq\ntogether\n',
    'site/package.json': { dependencies: { next: '1', cohere: '1', groq: '3', together: '1' } },
  })));
  const names = (project) => project.services.map((service) => service.name);
  assert.deepEqual(names(api), ['Cohere', 'ElevenLabs', 'Hugging Face', 'Replicate', 'Together AI']);
  assert.deepEqual(names(worker), ['Cohere', 'Groq', 'Hugging Face', 'OpenAI', 'Together AI']);
  assert.deepEqual(names(site), []);
});

test('finds both NIC formats without printing the number', (t) => {
  const scanLine = (line) => scan(createProduct(t, { 'api/package.json': { dependencies: { express: '1' } }, 'api/a.ts': line }));
  const terms = (line) => scanLine(line).projects[0].personalData.hints.map((hint) => hint.term);
  const found = [
    String.raw`const rule = /^\d{9}[VvXx]$/;`,
    String.raw`const rule = /^([0-9]{9}[x|X|v|V]|[0-9]{12})$/;`,
    String.raw`Pattern.compile("^\\d{9}(?:v|x)$")`,
    String.raw`idNumber: z.string().regex(/^\d{12}$/)`,
    String.raw`const idCard = /^(19|20)\d{10}$/;`,
    "const user = { ref: '000010000V' };",
    "const user = { ref: '005010000x' };",
    "const user = { idNumber: '190000100000' };",
  ];
  for (const line of found) assert.deepEqual(terms(line), ['national identity number'], line);

  const ignored = [
    "const createdAt = '202612301200';", String.raw`const reference = /^\d{12}$/;`, String.raw`const phone9 = /^\d{9}$/;`,
    "const code = '004000000V';", "const code = '123456789';", "const idNumber = '209900000000';", "const hash = 'a000010000Vb';",
  ];
  for (const line of ignored) assert.ok(!terms(line).includes('national identity number'), line);
  assert.doesNotMatch(JSON.stringify(scanLine(found[5])), /000010000V/);
});
