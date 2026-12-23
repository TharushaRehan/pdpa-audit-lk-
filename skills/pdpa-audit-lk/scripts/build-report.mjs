#!/usr/bin/env node
// Checks pdpa-audit/<date>/findings.json and renders report.pdf beside it.
// Writes no other file and does not use the network.
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { renderReport } from './lib/report.mjs';
import { validate } from './lib/validate.mjs';

const USAGE = `Usage: node build-report.mjs <product-folder>/pdpa-audit/<date>/findings.json [--check]
Checks the findings and writes report.pdf beside them. --check only checks.
`;
const SCHEMA = JSON.parse(readFileSync(new URL('../assets/findings.schema.json', import.meta.url), 'utf8'));
const FOLDER_NAME = /^\d{4}-\d{2}-\d{2}(-\d+)?$/;

function locate(input) {
  const file = realpathSync(input);
  const folder = path.dirname(file);
  const auditRoot = path.dirname(folder);
  if (path.basename(file) !== 'findings.json' || path.basename(auditRoot) !== 'pdpa-audit' || !FOLDER_NAME.test(path.basename(folder))) {
    throw new Error('the file must be pdpa-audit/<YYYY-MM-DD>/findings.json in the product folder');
  }
  return { file, output: path.join(folder, 'report.pdf'), productRoot: path.dirname(auditRoot) };
}

function assertWritable(output) {
  const existing = lstatSync(output, { throwIfNoEntry: false });
  if (existing && !existing.isFile()) throw new Error('report.pdf exists and is not a regular file');
}

async function main(args) {
  const checkOnly = args.includes('--check');
  const inputs = args.filter((argument) => argument !== '--check');
  if (inputs.length !== 1 || inputs[0].startsWith('-')) {
    process.stdout.write(USAGE);
    return ['-h', '--help'].includes(inputs[0]) ? 0 : 1;
  }
  const { file, output, productRoot } = locate(inputs[0]);
  const { errors, warnings } = validate(JSON.parse(readFileSync(file, 'utf8')), SCHEMA, productRoot);
  for (const warning of warnings) process.stderr.write(`Warning: ${warning}\n`);
  if (errors.length > 0) {
    process.stderr.write(`findings.json has ${errors.length} problem(s). No report was written.\n${errors.map((error) => `- ${error}\n`).join('')}`);
    return 1;
  }
  if (checkOnly) {
    process.stdout.write('findings.json is valid.\n');
    return 0;
  }
  assertWritable(output);
  writeFileSync(output, await renderReport(JSON.parse(readFileSync(file, 'utf8'))));
  process.stdout.write(`Wrote ${output}\n`);
  return 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  // JSON parse errors quote the input, which could hold something private.
  const message = error instanceof SyntaxError ? 'findings.json is not valid JSON' : error.message;
  process.stderr.write(`Could not build the report: ${message}\n`);
  process.exitCode = 1;
}
