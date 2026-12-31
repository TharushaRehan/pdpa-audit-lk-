# pdpa-audit-lk

An agent skill that checks a software product against Sri Lanka's Personal Data Protection Act, No. 9 of 2022, as amended by Act No. 22 of 2025.

It produces a gap assessment. It does not certify compliance and is not legal advice. The duty list has not yet been [reviewed by a lawyer](review/README.md).

Law checked on: 2026-12-23. See [legal-status.md](skills/pdpa-audit-lk/references/legal-status.md) for which parts of the Act are in force.

## Status

The version number does not mean that the duties have had legal review: no lawyer has checked them yet, and they may change when one does. Tested on a made-up product and on one real product that is still in development, on macOS only. Expo and Supabase have their own guides. For other technologies, the agent works from their official documentation during the audit.

## Install

Run this in the folder that holds all the apps and repos of one product:

```sh
npx pdpa-audit-lk init
```

| Option | Effect |
| --- | --- |
| none | Installs for Claude Code, in `.claude/skills/` |
| `--agent codex` | Installs for Codex, in `.agents/skills/` |
| `--agent all` | Installs for both |
| `--global` | Installs in your home folder, for every project |
| `--force` | Replaces a different version or an edited copy |

The installer copies the skill and changes nothing else. Then start a new agent session in that folder and ask: "Run a PDPA audit of this product."

The agent reads the product's source code, so use it only where you are allowed to share that code with your agent's provider.

To update, run this. It replaces the installed copy, including any edits you made to it:

```sh
npx pdpa-audit-lk@latest init --force
```

To remove the skill, delete its `pdpa-audit-lk` folder.

## How it works

1. Finds every app and repo in the product folder.
2. Stops and asks you to confirm the list is complete. It does not continue without an explicit answer.
3. Checks the Data Protection Authority's site for changes to the law.
4. Establishes whether the Act applies and whether the product owner is a controller, a processor or both.
5. Maps personal data from collection to deletion, including transfers out of Sri Lanka.
6. Compares how the code uses each technology with its official documentation, and writes technical questions from what it finds. The questions about the law are the same for every product.
7. Tests each duty against code, documents and your answers.
8. Writes a report, as a web page that opens in any browser and as a PDF, in which every finding cites a section and its evidence, with a readiness score and a list of the questions you have not yet settled.
9. Writes a fix plan, `fix-plan.md`, with the steps, risks and checks for each fix. You edit it and tick the tasks you approve. The audit itself never changes your product.
10. If the product has no written documentation, offers to create a product document from your answers and the code. It is a draft for you to check, as a PDF and an editable Markdown file. Anything you have not decided is marked "To be completed".
11. Asks whether to add the audit folder to `.gitignore`, if git does not ignore it already.

The audit is read-only, except for a `pdpa-audit/` folder it creates in the product folder. The report lists security weaknesses, so the audit ends by offering to add that folder to `.gitignore`. It changes that file only if you say yes.

## Readiness score

The score is out of 100. Of the duties that apply, one that is met counts in full and one that is partly met counts as half. A gap counts as nothing, and so does a duty that could not be verified, so missing evidence never raises the score.

Use it to follow progress between audits of the same apps. Every duty counts the same, however serious. It is not a legal test, and a high score does not mean that the product complies with the Act.

## Requirements

Node.js 22 or later, for the scripts. They have no dependencies to install and do not use the network. The app scanner only reads files. The report, fix plan and document builders write only in the audit folder.

## Scope

Only the Personal Data Protection Act is covered. GDPR and app store privacy rules are out of scope.

## Contributing

Ideas, bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/TharushaRehan/pdpa-audit-lk-/blob/main/CONTRIBUTING.md). Never post a real product's report in a public issue.

## Contributors

- [SadishaDilmin](https://github.com/SadishaDilmin): detection of AI services and of personal data field names

## Licence

MIT. The package includes pdf-lib and the Inter, Source Serif 4 and JetBrains Mono fonts. Their licences are in [LICENSES.txt](skills/pdpa-audit-lk/scripts/vendor/LICENSES.txt).
