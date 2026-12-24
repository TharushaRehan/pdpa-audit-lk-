#!/usr/bin/env node
// Checks pdpa-audit/<date>/product.json and writes product-document.pdf and
// product-document.md beside it. Does not use the network.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { isPresent, locate, readAsset, readJson, reportProblems } from './lib/audit-folder.mjs';
import { renderDocument, renderMarkdown, validateDocument } from './lib/document.mjs';
import { validate } from './lib/validate.mjs';

const USAGE = `Usage: node build-document.mjs <product-folder>/pdpa-audit/<date>/product.json [--check] [--replace]
Checks the answers and writes product-document.pdf and product-document.md beside them.
--check    only checks
--replace  replaces documents that already exist, including any edits to them
`;
const OPTIONS = ['--check', '--replace'];

async function main(args) {
  const inputs = args.filter((argument) => !OPTIONS.includes(argument));
  if (inputs.length !== 1 || inputs[0].startsWith('-')) {
    process.stdout.write(USAGE);
    return ['-h', '--help'].includes(inputs[0]) ? 0 : 1;
  }
  const { file, folder, productRoot } = locate(inputs[0], 'product.json');
  const document = readJson(file);
  const findings = readJson(path.join(folder, 'findings.json'));
  if (validate(findings, readAsset('findings.schema.json'), productRoot).errors.length > 0) throw new Error('findings.json has problems. Run build-report.mjs first');
  if (reportProblems('product.json', validateDocument(document, readAsset('product.schema.json'), findings))) return 1;
  if (args.includes('--check')) {
    process.stdout.write('product.json is valid.\n');
    return 0;
  }
  const outputs = ['product-document.pdf', 'product-document.md'].map((name) => path.join(folder, name));
  if (outputs.filter(isPresent).length > 0 && !args.includes('--replace')) {
    throw new Error('a product document already exists and may have been edited. Use --replace to replace it');
  }
  const contents = [await renderDocument(document, findings), renderMarkdown(document, findings)];
  outputs.forEach((output, index) => writeFileSync(output, contents[index]));
  process.stdout.write(outputs.map((output) => `Wrote ${output}\n`).join(''));
  return 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`Could not build the document: ${error.message}\n`);
  process.exitCode = 1;
}
