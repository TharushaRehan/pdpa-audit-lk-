# Expo and React Native checks

Use in steps 5 and 6 for any app the scanner reports as Expo or React Native. Product facts were checked against the Expo documentation on 2026-12-23. They describe the tools, not the law. Cite [duties.md](duties.md) for the duty.

`<app>` is the app folder. These commands print names, file paths and line numbers only.

## Before you start

- Read `app.json`, or `app.config.js` or `.ts`. The config may be built in code or by plugins, so also read any local plugin.
- If `ios/` and `android/` are in the repo, read `Info.plist` and `AndroidManifest.xml` as well. They may differ from the config.
- Code shows what the app is built to do. It does not show dashboard settings, store listings or which build users have.

## Secrets and settings (D10)

An `EXPO_PUBLIC_` variable is written into the app as plain text wherever bundled code uses it. Values in `extra` in the app config and keys written in client code are also readable. Check that a screen or entry point reaches the code. If none does, say that exposure is not confirmed, and still recommend replacing a secret key.

List the public setting names:

```sh
grep -rhoE 'EXPO_PUBLIC_[A-Z0-9_]+' "<app>" --exclude-dir=node_modules --exclude-dir=.git | sort -u
```

List files that may hold a server key:

```sh
grep -rlE 'sb_secret_|service_role|sk_live_|-----BEGIN [A-Z ]*PRIVATE KEY' "<app>" --exclude-dir=node_modules --exclude-dir=.git
```

| Look for | Meaning |
| --- | --- |
| A public name suggesting a secret, such as `SECRET`, `SERVICE_ROLE` or `PRIVATE` | Likely Gap. Anyone with the app can extract it |
| Supabase publishable or `anon` key, or an analytics key | Expected in a client. For Supabase, access then depends on the database rules. See [stack-supabase.md](stack-supabase.md) |
| Map or AI provider keys in the client | Ask whether the key is restricted, and what personal data goes with each request |

## Storage on the device (D9, D10, D16)

| Store | Fact |
| --- | --- |
| Async Storage | Not encrypted |
| `expo-secure-store` | Encrypted using the Android Keystore or the iOS keychain. On iOS, data can remain after the app is uninstalled |
| `expo-sqlite` | Uses standard SQLite unless `useSQLCipher` is set, which is off by default |
| Android backup | `android.allowBackup` defaults to true, which allows app data to be backed up to the user's Google Drive |

```sh
grep -rnoE 'AsyncStorage\.(setItem|multiSet)|SecureStore\.setItemAsync|openDatabase(Sync|Async)|useSQLCipher|allowBackup' "<app>" --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' --include='*.json' --exclude-dir=node_modules
```

For each write, record what is stored. Then check:

- whether session tokens, identity numbers or special category data sit in an unencrypted store
- whether sign-out and account deletion clear every store, including cached queries, files and secure storage
- whether offline copies and drafts have an end date

An unencrypted store is not a gap in itself. Section 10 asks for appropriate measures, so judge it by the data held.

## Permissions (D6, D7, D11.1)

Libraries can add permissions the app does not need. On Android, the only way to remove one added by a library is `android.blockedPermissions`.

```sh
grep -rnoE 'NS[A-Za-z]+UsageDescription|android\.permission\.[A-Z_]+|request[A-Za-z]*PermissionsAsync|is(Ios|Android)BackgroundLocationEnabled|UIBackgroundModes' "<app>" --exclude-dir=node_modules --exclude-dir=.git
```

| Look for | Check |
| --- | --- |
| Location | Whether approximate location would do, and whether background access is needed. Regular background tracking also bears on D20 and D24 |
| Contacts | Data about people who are not users. D11.2 applies to them |
| Photos and camera | Whether `exif` is requested, since it can include where a photo was taken |
| Microphone, health, motion | Whether special category data results (D5.2) |
| Permission requested with no feature using it | Evidence for a minimisation gap |
| Permission message | Whether the stated reason matches the code and the privacy notice. Plugins supply generic text by default |

A system permission prompt is not enough to show consent under Schedule III. It leaves no record for the controller and does not mention withdrawal.

## Consent and SDK start-up (D5.1, D5.3)

Open the entry point: `App.tsx`, `index.js`, or `app/_layout.tsx` with Expo Router. List what starts before the user has seen a notice or made a choice.

| Look for | Check |
| --- | --- |
| Analytics, crash reporting, attribution or advertising SDK set up at module level or in the root layout | The basis relied on, and whether data is sent before consent where consent is the basis |
| `expo-tracking-transparency` | Covers Apple's tracking permission on iOS. It does not replace consent under the Act, and does not cover Android |
| Consent stored only on the device | Whether the controller can demonstrate it |
| Withdrawal | Whether it stops each SDK, not only hides a setting |

## Data sent to others (D11.1, D21.1, D26)

Treat each SDK as a recipient and record it in the data map.

| Service | Fact or check |
| --- | --- |
| Expo push service | Used when the app calls `getExpoPushTokenAsync`. Message content passes through Expo and then Apple or Google. Expo says it does not store content longer than delivery takes, and that staff may see it while debugging |
| Direct push | `getDevicePushTokenAsync` with a server that sends through Apple and Google leaves Expo out |
| `expo-updates`, `expo-insights`, `expo-observe` | Contact Expo's servers from users' devices. Ask which are enabled |
| Crash reporting | Look for user identifiers, request bodies, screenshots, session replay and options such as `sendDefaultPii` |
| Navigation and analytics events | Names, search terms or health details in event names, properties or screen addresses |

Read the text of push notifications. Health details, names or codes in a message are visible on a locked screen and pass through each service above.

The documentation pages checked do not state where Expo processes this data. Record the country as unknown unless the user has a document that states it.

## Notice and rights in the app (D11.1, D13 to D16)

- Is the notice shown or linked where data is first collected, including guest use and sign-in with another account?
- Can a user find how to make a written request or a complaint?
- What does the delete account button do? Follow it into the backend. Clearing local data or signing out is not erasure.
- Are push tokens removed from the server on sign-out and deletion?

## Children (D5.1, D5.2)

If the app may have users under 16, look for an age question, what happens to the answer, and a parent or guardian consent step. A store age rating is not evidence that children do not use the app.

## Ask the user

Use B14 and B19 for each SDK, and B21 if the app sends promotional push messages. Also ask these, and cite the ID as for the questionnaire:

| ID | Question |
| --- | --- |
| E1 | Which Expo services are enabled in the dashboard? |
| E2 | Do push requests need an access token? |

## Sources

- https://docs.expo.dev/guides/environment-variables/
- https://docs.expo.dev/guides/permissions/
- https://docs.expo.dev/versions/latest/config/app/
- https://docs.expo.dev/versions/latest/sdk/securestore/
- https://docs.expo.dev/versions/latest/sdk/async-storage/
- https://docs.expo.dev/versions/latest/sdk/sqlite/
- https://docs.expo.dev/versions/latest/sdk/location/
- https://docs.expo.dev/versions/latest/sdk/imagepicker/
- https://docs.expo.dev/versions/latest/sdk/tracking-transparency/
- https://docs.expo.dev/push-notifications/faq/
- https://docs.expo.dev/push-notifications/sending-notifications/
