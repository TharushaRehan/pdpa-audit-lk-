import { cpSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SAMPLE = fileURLToPath(new URL('../sample-product/', import.meta.url));

// Made-up values. They are written here because .env files are not committed.
export const GENERATED_FILES = {
  'patient-app/.env': [
    'EXPO_PUBLIC_SUPABASE_URL=https://suwasample.supabase.co',
    'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sample-publishable-CANARY-1',
    'EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY=sample-service-CANARY-2',
    'EXPO_PUBLIC_MIXPANEL_TOKEN=sample-mixpanel-CANARY-3',
    '',
  ].join('\n'),
};

export function prepare(target) {
  if (existsSync(target) && readdirSync(target).length > 0) throw new Error(`Folder is not empty: ${target}`);
  cpSync(SAMPLE, target, { recursive: true });
  for (const [name, content] of Object.entries(GENERATED_FILES)) writeFileSync(path.join(target, name), content);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) {
    console.error('Usage: node prepare.mjs <empty folder outside this repo>');
    process.exit(2);
  }
  try {
    prepare(path.resolve(process.argv[2]));
    console.log(`Sample product written to ${path.resolve(process.argv[2])}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}