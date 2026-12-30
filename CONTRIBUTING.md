# Contributing

Ideas, bug reports and pull requests are welcome. For a large change, open an [issue](https://github.com/TharushaRehan/pdpa-audit-lk-/issues) first, so that the approach can be agreed before you do the work.

## Keep private data out

Issues and pull requests are public. An audit report lists security weaknesses, so never post one from a real product, or any part of its findings, code, secrets or personal data. Describe the problem in general terms, or reproduce it with the [sample product](tests/sample-audit/README.md).

If you find a security problem in this tool, do not post the details. Open an issue that asks for a private way to report it.

## Ways to help

- Run an audit and report anything that was wrong, missing or hard to follow.
- Test on Windows or Linux, or with Codex. So far it has been tested on macOS with Claude Code.
- Add a guide for another technology, like the ones for [Expo](skills/pdpa-audit-lk/references/stack-expo.md) and [Supabase](skills/pdpa-audit-lk/references/stack-supabase.md).
- Check the [duties](skills/pdpa-audit-lk/references/duties.md) against the Act. No lawyer has reviewed them yet, and [review/README.md](review/README.md) explains how a review works.

In a bug report, include the skill version, your operating system, your Node.js version, the agent you used, what you expected and what happened.

## Set up

You need Node.js 22 or later. There is nothing to install and no build step. Fork the repo, then:

```sh
git clone https://github.com/<your-username>/pdpa-audit-lk-.git
cd pdpa-audit-lk-
npm test
```

| Path | Content |
| --- | --- |
| `bin/` | The installer |
| `skills/pdpa-audit-lk/SKILL.md` | The steps the agent follows |
| `skills/pdpa-audit-lk/references/` | The duties, legal status and technology guides |
| `skills/pdpa-audit-lk/assets/` | The questionnaire, file formats and web report styles |
| `skills/pdpa-audit-lk/scripts/` | The app scanner and the document builders |
| `tests/` | Tests, and a made-up product with planted gaps |
| `review/` | The form for a legal review |

Only `bin/` and `skills/` are published to npm, with the README, licence and `package.json`.

## Rules for changes

**All changes**

- Do not add dependencies, telemetry or install scripts. The scripts must not use the network.
- An audit must stay read-only. It writes only to `pdpa-audit/`, and adds that folder to `.gitignore` only after the user says yes.
- Record the names of secrets, never their values.
- Do not edit the files in `scripts/vendor/`.
- Write plain, short documentation, without emoji or marketing language.

**Changes to the law**

- Cite the section, Gazette or directive for every change, and link to the official source. News articles and law firm summaries are not enough.
- Use the Act as amended by Act No. 22 of 2025.
- Keep what the law requires apart from suggested checks.
- If the text is unclear, add a question for a lawyer instead of choosing a reading.
- Never state or suggest that the tool certifies compliance.

**Changes to technology guides**

- Base them on the official documentation, and link to the page.
- Link a new guide from the list in `SKILL.md`, so that the agent reads it.
- Test its search commands against the sample product. They must not print secret values.

## Test your change

Run `npm test`, and add a test for any change in how the code behaves.

The tests do not run an agent. If you change `SKILL.md`, the questionnaire or a reference file in a way that could alter an audit, also run the [sample audit](tests/sample-audit/README.md) and give the result in your pull request. If you cannot run it, say so.

## Open a pull request

1. Create a branch in your fork.
2. Keep to one topic, and leave the version number as it is. If you think the change needs a minor or major version, say so.
3. Say what changed, why, and how you tested it.
4. Open the pull request against `main`. The owner reviews and approves every change, and decides when to release.

## Versions

The owner sets the version when a release is prepared. It has three parts, `major.minor.patch`. Use the highest row that applies to any change since the last release.

| Part | Raise it when | Examples |
| --- | --- | --- |
| Major | Users must change how they install or run it, or a duty ID is removed or given a new meaning | A renamed command or option, a newer minimum Node.js version |
| Minor | The audit gains something new, the duties change, or saved findings from the last version might not pass the checks | A new report or question, a new required field, a corrected duty, a new guide for a technology |
| Patch | Everything else | A bug fix, better detection in the scanner, clearer wording, a new "law checked on" date with no change to the duties |

A patch must not change the findings format. The report builders accept findings from any version with the same first two numbers, so a report made with 1.1.0 can be rebuilt with 1.1.1, but not with 1.2.0.

Changes to tests, the README or this guide do not need a release of their own.

## Release

For the owner:

1. On a new branch, set the version in `package.json`, `skills/pdpa-audit-lk/SKILL.md`, `skills/pdpa-audit-lk/scripts/lib/duties.mjs` and `tests/sample-audit/README.md`. The tests check that they agree.
2. If the audit steps, questions or duties changed, run the [sample audit](tests/sample-audit/README.md).
3. Open a pull request and merge it.
4. On an updated `main`, run `npm publish`. It runs the tests first. A published version number can never be used again.
5. Check it with `npx pdpa-audit-lk@latest --version`.
6. Create a GitHub release with the tag `v` and the version, such as `v1.1.1`. Say what changed and whether saved findings can still be used.

## Licence

Contributions are published under the [MIT licence](LICENSE).
