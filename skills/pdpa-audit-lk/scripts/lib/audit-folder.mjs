import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

const FOLDER_NAME = /^\d{4}-\d{2}-\d{2}(-\d+)?$/;

export const readAsset = (name) => JSON.parse(readFileSync(new URL(`../../assets/${name}`, import.meta.url), 'utf8'));

// Accepts only pdpa-audit/<date>/<name>, so that nothing is written anywhere else.
export function locate(input, name) {
  const file = realpathSync(input);
  const folder = path.dirname(file);
  const auditRoot = path.dirname(folder);
  if (path.basename(file) !== name || path.basename(auditRoot) !== 'pdpa-audit' || !FOLDER_NAME.test(path.basename(folder))) {
    throw new Error(`the file must be pdpa-audit/<YYYY-MM-DD>/${name} in the product folder`);
  }
  return { file, folder, productRoot: path.dirname(auditRoot) };
}

export function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    // JSON parse errors quote the input, which could hold something private.
    throw error instanceof SyntaxError ? new Error(`${path.basename(file)} is not valid JSON`) : error;
  }
}

export function isPresent(output) {
  const existing = lstatSync(output, { throwIfNoEntry: false });
  if (existing && !existing.isFile()) throw new Error(`${path.basename(output)} exists and is not a regular file`);
  return Boolean(existing);
}

export function reportProblems(name, { errors, warnings }) {
  for (const warning of warnings) process.stderr.write(`Warning: ${warning}\n`);
  if (errors.length > 0) process.stderr.write(`${name} has ${errors.length} problem(s). Nothing was written.\n${errors.map((error) => `- ${error}\n`).join('')}`);
  return errors.length > 0;
}
