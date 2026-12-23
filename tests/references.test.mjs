import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DUTIES } from '../skills/pdpa-audit-lk/scripts/lib/duties.mjs';

const SKILL = fileURLToPath(new URL('../skills/pdpa-audit-lk/', import.meta.url));
const read = (name) => readFileSync(path.join(SKILL, name), 'utf8');
const readCommands = (name) => [...read(name).matchAll(/```sh\n([\s\S]*?)```/g)].map((match) => match[1]);

const FILES = {
  'app/.env': 'EXPO_PUBLIC_API_URL=https://CANARY.lk\nEXPO_PUBLIC_SERVICE_ROLE_KEY=CANARY\n',
  'app/app.json': '{"android":{"allowBackup":true,"permissions":["android.permission.CAMERA"]},"ios":{"infoPlist":{"NSCameraUsageDescription":"CANARY"}}}',
  'app/lib.ts': 'const key = "sb_secret_CANARY";\nAsyncStorage.setItem("token", "CANARY");\nawait Location.requestForegroundPermissionsAsync();',
  'app/node_modules/x/index.js': 'AsyncStorage.setItem("ignored")',
  '.claude/skills/pdpa-audit-lk/scripts/x.js': 'service_role; deleteUser();',
  'supabase/config.toml': '[functions.hook]\nverify_jwt = false\n',
  'supabase/functions/hook/index.ts': 'console.log("CANARY", body);\nawait admin.auth.admin.deleteUser(id);',
  'supabase/migrations/001.sql': [
    'create table public.patients (id uuid);',
    'CREATE TABLE IF NOT EXISTS "visits" (id uuid references auth.users on delete cascade);',
    'create table notes(id uuid, deleted_at timestamptz);',
    'alter table public.patients enable row level security;',
    'ALTER TABLE ONLY "public"."notes" ENABLE ROW LEVEL SECURITY;',
    'create policy "Admin reads" on patients for select to authenticated using (auth.email() = \'CANARY@mail.lk\');',
    'create policy "Open" on notes for select to anon using (true);',
    'create or replace view public.everyone as select \'CANARY\' from patients;',
    'grant select on public.notes to anon;',
    "select cron.schedule('job', '* * * * *', $$ select net.http_post(headers := '{\"Authorization\":\"Bearer CANARY\"}') $$);",
  ].join('\n'),
};

const root = mkdtempSync(path.join(tmpdir(), 'pdpa-refs-'));
after(() => rmSync(root, { recursive: true, force: true }));
for (const [name, content] of Object.entries(FILES)) {
  mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
  writeFileSync(path.join(root, name), content);
}

function runCommands(name) {
  return readCommands(name).map((command) => {
    const filled = command.replaceAll('<app>', `${root}/app`).replaceAll('<supabase>', `${root}/supabase`).replaceAll('<product>', root);
    assert.doesNotMatch(filled, /<[a-z]+>/, 'unknown placeholder');
    const result = spawnSync('bash', ['-c', filled], { encoding: 'utf8' });
    assert.equal(result.stderr, '', command);
    assert.notEqual(result.stdout, '', `no match: ${command}`);
    return result.stdout.replaceAll(root, '');
  });
}

test('Expo commands find the planted lines and print no values', () => {
  const output = runCommands('references/stack-expo.md').join('');
  assert.doesNotMatch(output, /CANARY|node_modules/);
  for (const expected of ['EXPO_PUBLIC_SERVICE_ROLE_KEY', '/app/lib.ts', 'AsyncStorage.setItem', 'allowBackup', 'NSCameraUsageDescription', 'android.permission.CAMERA', 'requestForegroundPermissionsAsync']) {
    assert.ok(output.includes(expected), expected);
  }
});

test('Supabase commands find the planted lines and print no values', () => {
  const outputs = runCommands('references/stack-supabase.md');
  const output = outputs.join('');
  assert.doesNotMatch(output, /CANARY|Bearer|\.claude/);
  assert.equal(outputs[0], 'visits\n');
  for (const expected of ['create policy "Admin reads"', 'using (true)', 'view public.everyone', 'grant select on public.notes to anon', 'verify_jwt = false', 'console.log', 'cron.schedule', 'deleted_at', 'deleteUser', 'on delete cascade', '/app/lib.ts']) {
    assert.ok(output.includes(expected), expected);
  }
});

test('SKILL.md commands print no values or records', () => {
  const run = (pattern, file) => {
    const command = readCommands('SKILL.md').find((text) => text.includes(pattern)).replace(/path\/to\/\S+/, `'${path.join(root, file)}'`);
    return spawnSync('bash', ['-c', command], { encoding: 'utf8' }).stdout;
  };
  writeFileSync(path.join(root, 'values.env'), 'A_KEY=CANARY\nexport B_KEY = "CANARY"\nC_KEY=\nD_KEY=""\n# E_KEY=CANARY\n');
  writeFileSync(path.join(root, 'seed.sql'), "insert into public.people (name, note) values ('CANARY', 'x');\nINSERT INTO logs VALUES ('CANARY');\n");
  assert.equal(run('awk', 'values.env'), '1: A_KEY set\n2: B_KEY set\n3: C_KEY empty\n4: D_KEY empty\n');
  assert.equal(run('insert +into', 'seed.sql'), '1:insert into public.people (name, note)\n2:INSERT INTO logs\n');
});

test('references point to things that exist', () => {
  const files = ['SKILL.md', ...['references', 'assets'].flatMap((folder) => readdirSync(path.join(SKILL, folder)).filter((name) => name.endsWith('.md')).map((name) => `${folder}/${name}`))];
  const duties = new Set(DUTIES.map(({ id }) => id));
  const questions = new Set([...read('assets/questionnaire.md').matchAll(/^\| ([AB]\d+) \|/gm)].map((match) => match[1]));
  for (const file of files) {
    const text = read(file);
    for (const [, link] of text.matchAll(/\]\((?!https?:|#)([^)#]+)/g)) {
      assert.ok(existsSync(path.join(SKILL, path.dirname(file), link)), `${file}: ${link}`);
    }
    if (!file.includes('/stack-')) continue;
    for (const [id] of text.matchAll(/\bD\d+(\.\d)?\b/g)) assert.ok(duties.has(id), `${file}: ${id}`);
    for (const [id] of text.matchAll(/\b[AB]\d+\b/g)) assert.ok(questions.has(id), `${file}: ${id}`);
  }
});
