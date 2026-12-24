#!/usr/bin/env node
// Checks pdpa-audit/<date>/findings.json and renders report.pdf beside it.
// Writes no other file and does not use the network.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { isPresent, locate, readAsset, readJson, reportProblems } from './lib/audit-folder.mjs';
import { renderReport } from './lib/report.mjs';
import { validate } from './lib/validate.mjs';

const USAGE = `Usage: node build-report.mjs <product-folder>/pdpa-audit/<date>/findings.json [--check]
Checks the findings and writes report.pdf beside them. --check only checks.
`;

async function main(args) {
  const checkOnly = args.includes('--check');
  const inputs = args.filter((argument) => argument !== '--check');
  if (inputs.length !== 1 || inputs[0].startsWith('-')) {
    process.stdout.write(USAGE);
    return ['-h', '--help'].includes(inputs[0]) ? 0 : 1;
  }
  const { file, folder, productRoot } = locate(inputs[0], 'findings.json');
  const findings = readJson(file);
  if (reportProblems('findings.json', validate(findings, readAsset('findings.schema.json'), productRoot))) return 1;
  if (checkOnly) {
    process.stdout.write('findings.json is valid.\n');
    return 0;
  }
  const output = path.join(folder, 'report.pdf');
  isPresent(output);
  writeFileSync(output, await renderReport(findings));
  process.stdout.write(`Wrote ${output}\n`);
  return 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`Could not build the report: ${error.message}\n`);
  process.exitCode = 1;
}
