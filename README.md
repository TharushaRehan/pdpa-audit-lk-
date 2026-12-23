# pdpa-audit-lk

An agent skill that checks a software product against Sri Lanka's Personal Data Protection Act, No. 9 of 2022, as amended by Act No. 22 of 2025.

It produces a gap assessment. It does not certify compliance and is not legal advice. The duty list has not yet been reviewed by a lawyer.

Law checked on: 2026-12-23. See [legal-status.md](skills/pdpa-audit-lk/references/legal-status.md) for which parts of the Act are in force.

## Status

In development and not yet published. The workflow, legal references, app scanner, PDF report, and checks for Expo and Supabase are written. The installer is not. Apps on other stacks are audited with the general checks only.

## How it works

1. Finds every app and repo in the product folder.
2. Stops and asks you to confirm the list is complete. It does not continue without an explicit answer.
3. Checks the Data Protection Authority's site for changes to the law.
4. Establishes whether the Act applies and whether the product owner is a controller, a processor or both.
5. Maps personal data from collection to deletion, including transfers out of Sri Lanka.
6. Tests each duty against code, documents and your answers.
7. Writes a report in which every finding cites a section and its evidence.

The audit is read-only, except for a `pdpa-audit/` folder it creates in the product folder. Add that folder to `.gitignore`, because the report lists security weaknesses.

## Requirements

Node.js 22 or later, for the app scanner and report builder. There is nothing to install, and neither script uses the network. The scanner only reads files. The report builder writes only `report.pdf` in the audit folder.

## Scope

Only the Personal Data Protection Act is covered. GDPR and app store privacy rules are out of scope.

## Licence

MIT. The package includes pdf-lib, whose licences are in [LICENSES.txt](skills/pdpa-audit-lk/scripts/vendor/LICENSES.txt).
