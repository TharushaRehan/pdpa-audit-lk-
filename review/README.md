# Legal review

The duty list needs review by a lawyer qualified in Sri Lanka. Version 1.0.0 was prepared before that review. Until it is done, the README must say that no lawyer has reviewed the list.

## Prepare the form

```sh
npm run review
```

This writes `review/legal-review.docx`, a Word form built from `duties.md`, `transfers.md`, `legal-status.md` and [questions.md](questions.md). Git ignores it. The cover shows the version and a fingerprint of the text, so answers can be matched to what was reviewed. Build it again if any of those files change.

Send the form with:

- both Acts, in English and Sinhala
- Gazette 2498/16 and Directives No. 1 of 2026, from the Authority's site
- a report from the sample product, to show how the duties are used. Do not send a real product's report without its owner's permission

## Apply the answers

1. Check that the fingerprint on the returned form matches the text being changed.
2. Correct the reference files. Remove a question once it is answered, and state the answer where the duty is described.
3. If a duty is added, removed or renamed, update `duties.mjs`, the schema and the questionnaire too. The tests check that they agree.
4. Run `npm test`. If a result could change, run the [sample audit](../tests/sample-audit/README.md) again.
5. Replace "Not yet reviewed by a lawyer" in `duties.md` and the README with the date and version reviewed. Name the lawyer only with their written permission, and do not suggest that they approved any audit.
6. Keep the returned form outside the repo.

Review the list again when the law check finds a new Act, Order, directive or set of rules.
