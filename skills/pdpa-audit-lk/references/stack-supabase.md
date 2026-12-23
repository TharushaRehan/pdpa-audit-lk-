# Supabase checks

Use in steps 5 and 6 for any app that uses Supabase. Product facts were checked against the Supabase documentation on 2026-12-23. They describe the tools, not the law. Cite [duties.md](duties.md) for the duty.

`<supabase>` is the `supabase` folder and `<product>` is the product folder. These commands print matched keywords and names, file paths and line numbers only. Do not widen them to print whole lines: policies can name real people, and scheduled jobs often contain access tokens. They need bash or zsh.

## Before you start

- Migrations show what was written, not what is live. Tables, policies, buckets and settings can be changed in the dashboard. If there are no migrations, database findings are Can't verify unless the user provides a schema.
- Do not connect to the project, run the Supabase CLI against it, or ask for a key. The user can run a check and share the result.
- Read migrations in file name order. A later one can undo an earlier one.
- Never display the contents of `seed.sql`. It may hold real data. Use the seed command in step 1 of the skill to see its tables and columns. If it fills personal data, ask whether the records are real.

## Location (D26, D11.1)

- A hosted project has one primary region, fixed when it is created. The list of regions checked on 2026-12-23 has none in Sri Lanka. A hosted project therefore stores its data overseas, and [transfers.md](transfers.md) applies.
- The region is not in the repo. Ask for it. "APAC", "Europe" and "Americas" are general groupings, so ask for the exact region.
- Supabase says backups, logs, Edge Functions and sub-processors can affect where data goes. By default, an Edge Function runs in the region closest to the person making the request. Read replicas can be in other regions.
- A self-hosted instance is wherever the owner runs it. A `supabase.co` address indicates a hosted project. A custom domain does not rule one out.
- Supabase offers a data processing agreement written for the GDPR. Test it against each condition in transfers.md. Do not assume that it qualifies.

## Table access (D10)

Two controls apply. Grants decide whether a role can use a table. Row Level Security (RLS) policies decide which rows. A table in an exposed schema without RLS can be read and changed by any role with a grant. On existing projects, new tables in `public` receive grants for `anon` and `authenticated` automatically. Supabase is changing this default for new objects, so do not assume either state.

List tables created in migrations with no statement enabling RLS:

```sh
comm -23 \
  <(grep -rhoiE 'create +table +(if +not +exists +)?[a-z0-9_."]+' "<supabase>/migrations" | sed -E 's/.*[[:space:]]//; s/"//g; s/^public\.//' | sort -u) \
  <(grep -rhoiE 'alter +table +(if +exists +)?(only +)?[a-z0-9_."]+ +enable +row +level +security' "<supabase>/migrations" | sed -E 's/ +[eE][nN][aA][bB][lL][eE] .*//; s/.*[[:space:]]//; s/"//g; s/^public\.//' | sort -u)
```

The list is a starting point. It misses statements split across lines, tables since dropped or renamed, and RLS enabled by a loop or trigger. Check each result in the files. A table in a schema that is not exposed is a lower risk.

List policies and other statements to read:

```sh
grep -rnioE 'create +policy +("[^"]*"|[a-z0-9_]+)|using *\( *true *\)|with +check *\( *true *\)|disable +row +level|security +definer|security_invoker|create +(or +replace +)?(materialized +)?view +[a-z0-9_."]+|user_metadata|grant +[a-z, ]+ +on +[a-z0-9_." ]+ +to +[a-z_, ]+' "<supabase>/migrations"
```

| Look for | Meaning |
| --- | --- |
| Personal data in an exposed table without RLS | Gap, if grants are in place or cannot be ruled out. State which |
| RLS on with no policy | Clients get no rows. Usually safe |
| `using (true)` for `anon` | Anyone can read every row the grants allow. Suitable only for public data |
| `using (true)` for `authenticated`, or a check only that the user is signed in | Any account can read everyone's rows. Anonymous sign-ins also use this role |
| Update policy that lets a user change the owner column | One user can reassign a row to another |
| A view over personal data without `security_invoker` | Views bypass RLS by default |
| A `security definer` function in an exposed schema | Runs with its owner's rights, and new functions can be called by every role by default. Read what it returns and whether it checks the caller |
| A policy that relies on `user_metadata` | Users can edit it themselves. `app_metadata` is the safe one |
| Policies that select by role, clinic or team | Read the condition closely. Check that a member of one cannot read another |

## Keys (D10)

A secret key or legacy `service_role` key bypasses every policy. It must stay on servers. A publishable or legacy `anon` key is meant to be public.

```sh
grep -rlE 'sb_secret_|service_role|SUPABASE_(SECRET|SERVICE)' "<product>" --exclude-dir=node_modules --exclude-dir=.claude --exclude-dir=.agents --exclude-dir=.git
```

For each file, decide whether the code runs in a browser or app. A match in a client, or a value rather than a setting name in a tracked file, is a Gap. Legacy keys are long tokens that do not show their role, so check which setting each client uses.

Where server code uses such a key, RLS gives no protection. Check that the code itself confirms who is asking and limits the rows.

## Edge Functions (D10, D21.1, D26)

- `verify_jwt` is on by default. Look for `verify_jwt = false` in `config.toml`, and check that the function has its own check, such as a webhook signature.
- List the outside services each function calls, such as email, SMS, payments and AI. Each is a recipient.
- Look for personal data written to logs. Request bodies and whole user objects are common.

```sh
grep -rnE 'verify_jwt *= *false' "<supabase>/config.toml"
grep -rnoE 'console\.(log|error|info|warn|debug)' "<supabase>/functions" --include='*.ts' --include='*.js'
```

## Storage (D10, D16)

- Anyone with the address of a file in a public bucket can download it, with no policy check. Look for `public = true` in `config.toml`, `public: true` in `createBucket`, and inserts into `storage.buckets`.
- Public buckets holding identity documents, medical files or photos of children are a Gap.
- A select policy covering a whole bucket lets clients list every file.
- Signed links work for anyone who has them until they expire. Check how long they last.

## Sign-in data (D7, D9, D11.1)

- `auth.users` holds email, phone, `raw_user_meta_data` and details from outside sign-in providers. Include it in the data map. It does not appear in migrations.
- `auth.sessions` holds an IP address. Auth audit logs can also hold one, and can be kept in the database in `auth.audit_log_entries`.
- The built-in email service is for testing. If a custom mail provider is set, it is a recipient.

## Retention (D9)

Look for scheduled deletion, such as `cron.schedule`, and for `deleted_at` columns that nothing purges.

```sh
grep -rnioE 'cron\.schedule|deleted_at|is_deleted|expires_at' "<supabase>"
```

Daily backups are kept for 7 days on Pro, 14 on Team and up to 30 on Enterprise. API and database logs are kept for 7, 28 and 90 days. Point-in-time recovery replaces daily backups and has its own period. Ask for the plan and settings, because deleted data stays in backups for that time.

## Erasure (D16, D14.1)

Find what account deletion calls, then follow it through every table and app.

```sh
grep -rnoE 'deleteUser|shouldSoftDelete|on +delete +(cascade|set +null|restrict|no +action)|storage\.from\([^)]*\)\.remove' "<product>" --include='*.ts' --include='*.tsx' --include='*.js' --include='*.sql' --exclude-dir=node_modules --exclude-dir=.claude --exclude-dir=.agents
```

| Look for | Meaning |
| --- | --- |
| Only an app table is marked deleted | The sign-in record remains and still works |
| `auth.admin.deleteUser` with soft delete | The row is not removed. Ask what remains |
| Tables with a user ID but no foreign key, or `on delete set null` | Rows stay. Check whether they still identify the person |
| Files in Storage | Not removed by a table cascade. A user who owns files cannot be deleted until they are removed or reassigned, so check that the error is handled |
| Files deleted with SQL | Leaves the file in place. They must be deleted through the Storage API |
| Buckets with object versioning | Deleting keeps earlier versions |
| Copies in other apps, analytics, email tools and exports | Each needs its own deletion |

An access token already issued keeps working until it expires after the user is deleted.

## Ask the user

Use B5, B6, B10, B14 and B19. Also ask these, and cite the ID as for the questionnaire:

| ID | Question |
| --- | --- |
| S1 | What are the exact project region and plan? Are point-in-time recovery or read replicas on? |
| S2 | Does the live database match the migrations? Does the Security Advisor show any warning? |
| S3 | Which mail provider is set? Are anonymous sign-ins allowed? |
| S4 | Who has access to the Supabase organisation? |
| S5 | Does the seed file hold any real records? |

## Sources

- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/api/securing-your-api
- https://supabase.com/docs/guides/getting-started/api-keys
- https://supabase.com/docs/guides/database/functions
- https://supabase.com/docs/guides/functions/auth
- https://supabase.com/docs/guides/functions/regional-invocation
- https://supabase.com/docs/guides/storage/buckets/fundamentals
- https://supabase.com/docs/guides/storage/management/delete-objects
- https://supabase.com/docs/guides/auth/managing-user-data
- https://supabase.com/docs/guides/auth/audit-logs
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/platform/regions
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/read-replicas
- https://supabase.com/docs/guides/telemetry/logs
- https://supabase.com/docs/guides/security/gdpr-compliance
