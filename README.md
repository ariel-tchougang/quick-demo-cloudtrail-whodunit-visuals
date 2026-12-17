# Who deleted the bucket? An investigation with AWS CloudTrail

🇫🇷 [Version française](README.fr.md)

**Online:** <https://ariel-tchougang.github.io/quick-demo-cloudtrail-whodunit-visuals/> (GitHub Pages, the same page; it still works offline from a copy).

**Budget:** 5 to 8 minutes (10 with the expert level). **The point:** *every API call leaves a
trace: who, when, from where, what. CloudTrail names the credentials, not the person at the
keyboard.*

A production bucket disappeared overnight. The class reads realistic CloudTrail records in a
page that behaves like the console's Event history (one lookup attribute at a time), follows the
clues, avoids two red herrings and names the culprit: who, with which access key, from which IP.
Then the reveal shows how it became possible: a key pushed to a public repository, a quarantine
that AWS applied 10 seconds later, and an administrator who lifted it in good faith to unblock a
colleague.

No AWS account, no network, no install: a static page that opens by double-click, offline.

> [!WARNING]
> This is an animation, not a client for AWS. The records are written by hand from the
> CloudTrail documentation, with AWS's example values (account `111122223333`, key
> `AKIAIOSFODNN7EXAMPLE`, documentation IP ranges). Nothing is read from or sent to AWS.

| The case | Event history |
|---|---|
| ![The case](docs/01-case.png) | ![Event history, filter EventName = DeleteBucket](docs/02-history.png) |
| **Accusation** | **Reveal** |
| ![Accusation, solved](docs/03-accuse.png) | ![Reveal of the night](docs/04-reveal.png) |

**Audience:**
- **Beginners** (Cloud Practitioner, Technical Essentials, Security Essentials): the hints lead
  the way, the room only reads fields and compares.
- **Technical** (Security Engineering, CloudOps, SysOps): add the expert level (IAM calls are
  in us-east-1, where the quarantine and its removal are, S3 data events only exist with a trail,
  the key fingerprint).

## Run it

Double-click `index.html` (Chrome, Edge or Firefox). Or serve the folder from any static host
(GitHub Pages works as is).

| Address | Opens |
|---|---|
| `index.html#case` | 1. The case: the story and the suspects |
| `index.html#history` | 2. Event history: the investigation |
| `index.html#accuse` | 3. Accusation: who, which key, which IP |
| `index.html#reveal` | 4. Reveal: from the leak to the theft, step by step |
| `index.html#lessons` | 5. Lessons: what would have changed the story |
| `?lang=fr` or `?lang=en` | Forces the language (otherwise remembered, then the browser's) |
| `?theme=dark` or `?theme=light` | Forces the theme (otherwise remembered, then the system's) |
| `?auto=1` | Plays the reveal on its own, in a loop (a waiting screen before the session) |
| `?run=1` | Every page in its "solved" state (used for the screenshots) |

Keyboard: `←` `→` pages, `1`-`5` jump (AZERTY works without Shift), `R` resets the current page,
`H` shows the next hint on the Event history page, `Home` goes back to the case.

## Pre-flight (the day before)

1. Open the page on the projecting machine, choose the language and the theme (day mode for a
   bright room), check the zoom (the layout holds at 1280 px and at 110-125 %).
2. Press `R` on each page, or open `#case` and press `R` there: it clears the pins and every page.
3. Copy the folder to a USB stick, with `fallback/` (screenshots of every page, EN and FR).
4. Decide the level: beginners (hints 1 to 4) or expert (hints 5 and 6, data events, fingerprint).

## The pages

| # | Page | Min | Click path from defaults | What to say |
|---|---|---|---|---|
| 1 | The case | 1 | Read the story; introduce the four suspects | "CloudTrail is on in every account. Each record answers four questions." |
| 2 | Event history ⭐ | 3-4 | Value = `DeleteBucket` → open the 3 rows → click `AKIAIOSFODNN7EXAMPLE` in the record | "One attribute at a time, like the console. Which deletion is ours? Who is `john`, really?" |
| 3 | Accusation | 1 | Pick who, key, IP → Accuse | "An incident report always says: which identity, which credentials, from where." |
| 4 | Reveal ⭐ | 2-3 | Next step ×18, or Play | Act 1: "The leak, AWS's quarantine in 10 seconds, a well-meant unblock." Act 2: "Whoami, recon, escalation denied, safety net checked, delete." |
| 5 | Lessons | 1-2 | Read one or two of the 11 cards | "`AWS Internal` means AWS acted. Keep the quarantine, kill the key. Roles, rotation, no secrets in code, MFA Delete, or a bucket policy that demands MFA or a known network for deletes." |

What the class sees on the Event history page:

| On screen | In AWS |
|---|---|
| The table, one lookup attribute + a time range | CloudTrail Event history, or `aws cloudtrail lookup-events` (one attribute per call, 90 days, management events) |
| The Region selector | Event history is per Region; IAM calls appear in us-east-1 |
| The JSON panel; underlined values | The full record; those values are lookup attributes, click one to filter on it |
| "More columns" | Extra columns: access key, source IP, error code |
| "S3 data events (needs a trail)" | Object-level calls, logged only by a trail or CloudTrail Lake that selects S3 data events |
| The key fingerprint (filter on Access key ID) | What an investigator builds by hand: every IP and tool a key was used from |
| 📌 Pin | The evidence, listed on the Accusation page |

## The story, and the solution

All times are UTC, the console's default display.

- **Monday 16 November, office hours.** John and Maria sign in to the console with MFA from the
  office (`198.51.100.0/24`). John also uses the AWS CLI on Windows with his long-term access key
  `AKIAIOSFODNN7EXAMPLE`. At 14:06 the CI role deletes the `staging-assets` stack, and
  CloudFormation deletes `examplecorp-staging-assets` (**red herring 1**: `invokedBy:
  cloudformation.amazonaws.com`, another bucket, a planned change). At 17:41 Maria calls
  `DeleteBucket` on `examplecorp-old-logs`: `BucketNotEmpty` (**red herring 2**: wrong bucket,
  and it failed). She then sets a lifecycle rule to empty it.
- **Monday evening, the leak.**
  - **18:02:05**, outside CloudTrail: John pushes his `invoice-export` script to a public
    repository, with his key and `region = eu-west-1` in `config.ini`.
  - **18:02:15**: `AttachUserPolicy` puts `AWSCompromisedKeyQuarantineV3` on `john`, in us-east-1.
    The record names `john`, but `invokedBy`, `sourceIPAddress` and `userAgent` all say
    `AWS Internal`: AWS made the call. The AWS Health alert, the email and the support case leave
    no record.
  - **18:06**: John's key calls `GetCallerIdentity` from `203.0.113.77`, with Kali Linux; its
    `ListBuckets` is denied by the quarantine.
  - **18:07**: in the same minute, at the office, John's script is denied too.
  - **18:30**: John calls Maria. She lists his policies, finds one she does not know and removes it
    (`DetachUserPolicy`, console, MFA) to unblock him, not to harm. The quarantine policy denies
    `iam:DetachUserPolicy`, so John could not have removed it himself.
  - Nobody deactivates or replaces the key. At 18:33 John's script works again.
- **All night.** A read-only inventory role calls `Describe*` every two hours: night activity alone
  proves nothing.
- **Tuesday 17 November, 03:07 to 03:14.** John's long-term key, back from `203.0.113.77`, with
  `aws-cli ... md/distrib#kali.2024`: `GetCallerIdentity`, `ListBuckets`,
  `ListAttachedUserPolicies` (us-east-1), `CreateUser` and `CreateAccessKey` denied (us-east-1),
  `GetBucketVersioning`, then `aws s3 rb --force`: `ListObjects`, two `DeleteObjects` (1,248
  objects, data events) and `DeleteBucket`.
- **Tuesday morning.** Maria discovers the loss; John signs in from the office, with MFA, as usual.

**Solution:** someone else, with John's access key `AKIAIOSFODNN7EXAMPLE`, from `203.0.113.77`.
The record says `userName: john` because CloudTrail logs the **credentials**. What points away from
John:
- the key was public from 18:02, and AWS said so 10 seconds later;
- the IP that deleted the bucket first tested the key four minutes after the leak, in the minute
  when John, at the office, was being denied with the same key;
- another operating system, no MFA, 3 am, and first calls that ask "whose key is this?".

The answer "John" counts as **close**: he leaked the key, so he is responsible, but he was not at
the keyboard. Maria is not guilty either, but her inattention opened the door: she removed a policy
that `AWS Internal` had put there, without replacing the key.

## Suggested paths

| Slot | Path |
|---|---|
| 5 min, beginners | 1 → 2 (hints 1 to 3, the presenter drives) → 4 (Show all) |
| 8 min, beginners | 1 → 2 (the room calls the filters, hints only if stuck) → 3 → 4 (Play) → 5 (one card) |
| 10 min, technical | Same, plus hints 5 and 6 (us-east-1: the quarantine and who removed it), the data events switch, and the key fingerprint |
| Waiting screen | `index.html?auto=1` before the session starts |

Minute by minute, 8-minute slot:

1. **0:00 The case.** Read the headline. Introduce the suspects in one sentence each. Show the four
   questions.
2. **1:00 Event history.** Ask the room: "Where do we start?" Set Event name = `DeleteBucket`:
   three rows.
3. **2:00 Red herrings.** Open Maria's row: `errorCode: BucketNotEmpty`, another bucket. Open the
   CI row: `invokedBy: cloudformation.amazonaws.com`, `sourceIPAddress` is a service name, another
   bucket.
4. **3:00 The real deletion.** Open the 03:14 row. "It says `john`. Case closed?" Point at
   `accessKeyId`, `sourceIPAddress`, `userAgent`.
5. **4:00 Pivot.** Click the access key in the record: the fingerprint shows two places for one
   key. The office, on Windows. `203.0.113.77`, on Kali Linux, from **Monday 18:06** to Tuesday
   3 am. "What happened on Monday at 18:06?"
6. **5:00 Accusation.** The room votes. Choose "Someone else, with John's access key", the key, the
   IP. Accuse.
7. **6:00 Reveal.** Act 1: stop on `AttachUserPolicy` ("it says `john`; now read
   `sourceIPAddress`") and on Maria's `DetachUserPolicy` ("to unblock him, not to harm"). Act 2:
   stop on `CreateUser` denied ("least privilege saved us there") and on the data events ("you
   only see these with a trail").
8. **7:30 Lessons.** One card: "`AWS Internal`" or "Keep the quarantine, kill the key", then the
   point.

Cut order when time runs short: lessons (say the point aloud), then the accusation (go straight to
the reveal), then the red herrings (open only the 03:14 row).

## Fallback

The `fallback/en/` and `fallback/fr/` folders hold a screenshot of every page in its solved state.
To regenerate them (headless Chrome, Chromium or Edge):

```bash
./make-fallback.sh                    # Linux, macOS, Git Bash
./make-fallback.sh --theme dark --width 1920
```

```powershell
powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1
```

## How faithful is it?

| In the animation | In reality |
|---|---|
| 38 management events in eu-west-1, 6 in us-east-1, 3 data event rows | Thousands of events per day in a real account; same fields, same lookup rules |
| Field names and record structure | Checked against the CloudTrail record contents and userIdentity references (`eventVersion` 1.11 is current; S3 records here use 1.10) |
| One lookup attribute at a time, 90 days, management events only, UTC by default | As documented for Event history and `LookupEvents` |
| A value list for the lookup attribute | The console asks you to type the value |
| "More columns" adds access key, source IP and error code | The console lets you choose the columns to display: check which ones in rehearsal |
| IAM calls in us-east-1 | IAM is a global service; its events are logged in US East (N. Virginia) |
| `ConsoleLogin` shown in eu-west-1 | The Region of a sign-in event depends on the sign-in endpoint used |
| One `DeleteObjects` row with "×1000" | The documentation says a multi-object delete is logged as one `DeleteObjects` event plus one `DeleteObject` event per object |
| `BucketNotEmpty` for a non-empty bucket | The S3 error code for that case; its exact message was not confirmed from the documentation |
| The `AccessDenied` messages (`Access Denied` for S3) and the S3 console user agent | Written in the usual format; not quoted from the documentation |
| The quarantine record (`AttachUserPolicy`, `AWS Internal`, temporary key, no MFA, no `tlsDetails`), 10 s after the push | Copied from the record Unit 42 published after a real test (10 s, then AWS Health at +12 s, email, support case at +54 s, none of them in CloudTrail). The CloudTrail docs say AWS-originated calls *usually* show `AWS Internal/#`, with a number |
| The policy denies `s3:DeleteBucket`, `s3:ListAllMyBuckets`, `iam:DetachUserPolicy`, not `sts:GetCallerIdentity` | As listed in the `AWSCompromisedKeyQuarantineV3` managed policy (checked 2026-12-16). AWS updates it: check again before class |
| Maria's IAM console calls show a browser user agent | The user agent of console calls varies by service: illustrative |
| No GitHub validity check in the trail | When GitHub's validity checks are on, GitHub also calls `GetCallerIdentity` with the key, from its own IPs, user agent `...GHAS-AWS_KEYID-validation...`; left out to keep the trail readable, mentioned in a lesson |
| A user agent that says Kali Linux | Set by the client: an attacker can change it. The IP, the time and the missing MFA still differ |

Deliberately not shown: CloudTrail Lake and Athena queries, log file integrity validation,
organization trails, sign-in failures, the `addendum` and `edgeDeviceDetails` fields. See the
links below.

## Questions you'll get

- **"So it wasn't John?"** CloudTrail can't tell who was at the keyboard: it records the
  credentials. Here the key was public from 18:02, and the IP of the deletion tested it while John
  was denied at the office. John is responsible for the leak, not for the deletion. In a real case
  you would also ask John and check his laptop.
- **"Does AWS really catch a leaked key in 10 seconds?"** For a key pushed to a public GitHub
  repository, that is what Unit 42 measured: GitHub is a secret scanning partner of AWS. Keys
  leaked elsewhere may not be caught, and the quarantine only denies some actions: the key stays
  active.
- **"Why did Maria remove it, and not John?"** The quarantine policy denies
  `iam:DetachUserPolicy` to the user it is attached to: only an administrator could. Its
  description says "Do NOT remove this policy".
- **"Why can't I see the deleted objects in Event history?"** Object-level calls are data events.
  Event history never shows them; only a trail or an event data store that selects them does, and
  they cost extra.
- **"Couldn't the attacker turn CloudTrail off?"** `StopLogging` and `DeleteTrail` are themselves
  logged, and John's key had no CloudTrail rights. In production: an organization trail, an SCP that
  denies those actions, log files in another account.
- **"How far back can I look?"** 90 days in Event history. Longer with a trail delivering to S3, or
  CloudTrail Lake.
- **"Why are the IAM calls in another Region?"** IAM is global; its events are logged in
  us-east-1. An investigation always checks every Region, us-east-1 included.
- **"Is 03:07 really 3 am?"** It's UTC, the console's default display: 04:07 in Paris in November.

## Going further

- Real demos that pair with it: [quick-demo-kms-kill-switch](https://github.com/ariel-tchougang/quick-demo-kms-kill-switch)
  (the denied `Decrypt` shows up in CloudTrail) and
  [quick-demo-flow-logs-knock-knock](https://github.com/ariel-tchougang/quick-demo-flow-logs-knock-knock)
  (network traces instead of API traces).
- [Viewing CloudTrail events with Event history](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html)
- [CloudTrail record contents](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html)
  and [the userIdentity element](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-user-identity.html)
- [Logging Amazon S3 API calls with CloudTrail](https://docs.aws.amazon.com/AmazonS3/latest/userguide/cloudtrail-logging-s3-info.html)
  (management and data events)
- [GuardDuty IAM finding types](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-iam.html)
  (`PenTest:IAMUser/KaliLinux`)
- [Managing access keys for IAM users](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html)
- [AWSCompromisedKeyQuarantineV3](https://docs.aws.amazon.com/aws-managed-policy/latest/reference/AWSCompromisedKeyQuarantineV3.html)
  (what the quarantine denies) and Unit 42's test,
  [From Exposure to Lockdown](https://unit42.paloaltonetworks.com/detecting-exposed-aws-iam-credentials/)
- [Configuring MFA delete](https://docs.aws.amazon.com/AmazonS3/latest/userguide/MultiFactorAuthenticationDelete.html)
  and the AWS Config rule [access-keys-rotated](https://docs.aws.amazon.com/config/latest/developerguide/access-keys-rotated.html)
- [aws:MultiFactorAuthPresent](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html#condition-keys-multifactorauthpresent)
  (why a Deny needs `BoolIfExists`: the key is absent with long-term access keys) and
  [denying access based on the source IP](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_aws_deny-ip.html)

## Under the hood

```
index.html             the page; applies the theme before first paint
assets/events.js       the case file: every CloudTrail record, built from a few identities (no DOM)
assets/engine.js       the rules: lookup, key fingerprint, verdict, reveal timeline (no DOM)
assets/i18n.js         every text in English and French, and the text helpers
assets/app.js          rendering, navigation, language, theme, keyboard
assets/styles.css      day and night themes
tests/                 node --test: records, lookup rules, verdicts, translations
make-fallback.sh/.ps1  screenshots of every page into fallback/<lang>/
docs/                  README screenshots (docs/fr/ for the French README)
```

Run the tests (Node 18 or later, nothing to install):

```bash
node --test
```

Classic `<script>` tags, no modules, no `fetch`, no dependency: the page works from `file://`.
The record IDs come from a seeded generator, so every load and every test sees the same records.

## License

[MIT](LICENSE)
