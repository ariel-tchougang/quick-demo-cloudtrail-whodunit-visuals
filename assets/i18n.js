/* Every text of the page (EN/FR) and the small helpers the other files use.
   CloudTrail records stay in English: that is what the console shows. */
(function (global) {
  'use strict';

  const L = { lang: 'en' };

  // A string, or { en, fr }. Placeholders: {name}.
  function tr(x, params) {
    let s = (x && typeof x === 'object') ? (x[L.lang] !== undefined ? x[L.lang] : x.en) : x;
    if (s === undefined || s === null) return '';
    s = String(s);
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
    return s;
  }

  const esc = s => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Minimal inline markdown: `code`, **bold**, *italic*. Escapes everything else.
  const md = s => String(s).split(/(`[^`]+`)/).map(part => (
    part.length > 1 && part[0] === '`' && part[part.length - 1] === '`'
      ? `<code>${esc(part.slice(1, -1))}</code>`
      : esc(part)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>')
  )).join('');

  const plain = s => String(s).replace(/`/g, '').replace(/\*\*/g, '').replace(/\*/g, '');

  // 2026-11-17T03:14:58Z -> "Nov 17, 03:14:58" / "17 nov., 03:14:58" (UTC, like the console default).
  function when(t, withDay) {
    const d = new Date(t);
    const time = t.slice(11, 19);
    if (withDay === false) return time;
    const day = d.toLocaleDateString(L.lang === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    return `${day}, ${time}`;
  }

  const num = n => Number(n).toLocaleString(L.lang === 'fr' ? 'fr-FR' : 'en-US');

  // --- Interface -----------------------------------------------------------------

  const UI = {
    title: { en: 'Who deleted the bucket?', fr: 'Qui a supprimé le bucket ?' },
    subtitle: { en: 'An investigation with AWS CloudTrail', fr: 'Une enquête avec AWS CloudTrail' },
    language: { en: 'Language', fr: 'Langue' },
    themeToDark: { en: 'Night mode', fr: 'Mode nuit' },
    themeToLight: { en: 'Day mode', fr: 'Mode jour' },
    disclaimer: { en: 'Teaching animation, no AWS call. Example account 111122223333, example keys and documentation IP ranges.', fr: 'Animation pédagogique, aucun appel AWS. Compte 111122223333, clés et plages IP d\'exemple de la documentation.' },
    keys: { en: '← → pages · 1-5 jump · R reset · H hint', fr: '← → pages · 1-5 aller à · R réinitialiser · H indice' },
    min: 'min',
    reset: { en: 'Reset', fr: 'Réinitialiser' },
    pages: {
      case: { en: 'The case', fr: 'L\'affaire' },
      history: { en: 'Event history', fr: 'Event history' },
      accuse: { en: 'Accusation', fr: 'Accusation' },
      reveal: { en: 'Reveal', fr: 'Révélation' },
      lessons: { en: 'Lessons', fr: 'Leçons' },
    },
  };

  // --- Page 1: the case -------------------------------------------------------------

  const CASE_TEXT = {
    kicker: { en: 'Tuesday 17 November, 08:49 UTC · ExampleCorp · eu-west-1', fr: 'Mardi 17 novembre, 08:49 UTC · ExampleCorp · eu-west-1' },
    headline: { en: '`examplecorp-prod-invoices` is gone.', fr: '`examplecorp-prod-invoices` a disparu.' },
    story: {
      en: 'Maria opens the S3 console: the production bucket with every invoice of the year has vanished, objects included. Nobody admits anything. CloudTrail was on, as it is in every account: **every API call leaves a record**. Your job: find **who**, **with which credentials** and **from where**.',
      fr: 'Maria ouvre la console S3 : le bucket de production avec toutes les factures de l\'année a disparu, objets compris. Personne n\'avoue rien. CloudTrail était actif, comme dans tout compte : **chaque appel d\'API laisse une trace**. Votre mission : trouver **qui**, **avec quels identifiants** et **d\'où**.',
    },
    suspectsTitle: { en: 'The suspects', fr: 'Les suspects' },
    questionsTitle: { en: 'Every CloudTrail record answers four questions', fr: 'Chaque enregistrement CloudTrail répond à quatre questions' },
    questions: [
      { k: 'userIdentity', en: '**Who?** The identity and the credentials used', fr: '**Qui ?** L\'identité et les identifiants utilisés' },
      { k: 'eventTime', en: '**When?** In UTC', fr: '**Quand ?** En UTC' },
      { k: 'sourceIPAddress · userAgent', en: '**From where?** The IP address and the tool', fr: '**D\'où ?** L\'adresse IP et l\'outil' },
      { k: 'eventName · requestParameters', en: '**What?** The API call and on what', fr: '**Quoi ?** L\'appel d\'API et sur quoi' },
    ],
    start: { en: 'Open the Event history →', fr: 'Ouvrir l\'Event history →' },
    point: { en: 'Every API call leaves a trace: who, when, from where, what.', fr: 'Chaque appel d\'API laisse une trace : qui, quand, d\'où, quoi.' },
  };

  const SUSPECTS = {
    maria: { icon: '👩‍💼', name: 'Maria', role: { en: 'Cloud administrator', fr: 'Administratrice cloud' }, alibi: { en: '"I was cleaning up old log buckets yesterday, that\'s all."', fr: '« Hier, je nettoyais de vieux buckets de logs, c\'est tout. »' } },
    john: { icon: '👨‍💻', name: 'John', role: { en: 'Developer', fr: 'Développeur' }, alibi: { en: '"I was asleep at 3 am! I only tagged that bucket yesterday."', fr: '« À 3 h du matin, je dormais ! J\'ai juste tagué ce bucket hier. »' } },
    ci: { icon: '🤖', name: 'ci-deploy', role: { en: 'CI/CD role (CodeBuild)', fr: 'Rôle CI/CD (CodeBuild)' }, alibi: { en: 'Yesterday\'s pipeline removed the staging stack.', fr: 'Le pipeline d\'hier a supprimé la pile de staging.' } },
    monitor: { icon: '📡', name: 'monitoring-readonly', role: { en: 'Inventory role (Lambda)', fr: 'Rôle d\'inventaire (Lambda)' }, alibi: { en: 'Awake all night, every two hours.', fr: 'Éveillé toute la nuit, toutes les deux heures.' } },
    stolen: { icon: '🕵️', name: { en: 'Someone else, with John\'s access key', fr: 'Quelqu\'un d\'autre, avec la clé d\'accès de John' }, role: { en: 'Unknown', fr: 'Inconnu' } },
  };

  // --- Page 2: Event history -----------------------------------------------------------

  const HISTORY = {
    title: { en: 'CloudTrail › Event history', fr: 'CloudTrail › Event history' },
    lead: {
      en: 'Like the console: **one** lookup attribute at a time, plus a time range. Times in UTC (the console default). Click a row to open the record.',
      fr: 'Comme la console : **un seul** attribut de recherche à la fois, plus une plage de temps. Heures en UTC (le réglage par défaut de la console). Cliquez sur une ligne pour ouvrir l\'enregistrement.',
    },
    region: { en: 'Region', fr: 'Région' },
    attribute: { en: 'Lookup attribute', fr: 'Attribut de recherche' },
    value: { en: 'Value', fr: 'Valeur' },
    any: { en: '(any)', fr: '(toutes)' },
    range: { en: 'Time range', fr: 'Plage de temps' },
    ranges: {
      all: { en: 'Mon 16 – Tue 17 (all)', fr: 'lun. 16 – mar. 17 (tout)' },
      monday: { en: 'Monday, office hours', fr: 'Lundi, heures de bureau' },
      night: { en: 'The night (20:00 – 07:00)', fr: 'La nuit (20 h – 7 h)' },
      tuesday: { en: 'Tuesday morning', fr: 'Mardi matin' },
    },
    columns: { en: 'More columns (key, source IP, error)', fr: 'Plus de colonnes (clé, IP source, erreur)' },
    dataEvents: { en: 'S3 data events (needs a trail)', fr: 'Événements de données S3 (trail requis)' },
    dataNote: {
      en: 'Event history never shows data events. These rows exist only if a **trail** (or CloudTrail Lake) logs S3 data events, which is off by default.',
      fr: 'Event history n\'affiche jamais les événements de données. Ces lignes n\'existent que si un **trail** (ou CloudTrail Lake) journalise les événements de données S3, désactivés par défaut.',
    },
    clear: { en: 'Clear filter', fr: 'Effacer le filtre' },
    count: { en: '{n} events', fr: '{n} événements' },
    none: { en: 'No event matches. Check the Region and the time range.', fr: 'Aucun événement. Vérifiez la Région et la plage de temps.' },
    cols: {
      time: { en: 'Event time (UTC)', fr: 'Heure (UTC)' },
      user: { en: 'User name', fr: 'User name' },
      name: { en: 'Event name', fr: 'Event name' },
      resource: { en: 'Resource name', fr: 'Resource name' },
      source: { en: 'Event source', fr: 'Event source' },
      key: { en: 'AWS access key', fr: 'AWS access key' },
      ip: { en: 'Source IP', fr: 'IP source' },
      error: { en: 'Error code', fr: 'Error code' },
    },
    data: { en: 'data', fr: 'données' },
    times: { en: '×{n}', fr: '×{n}' },
    recordTitle: { en: 'Event record', fr: 'Enregistrement' },
    recordEmpty: { en: 'Select an event to read its record. Underlined values are lookup attributes: click one to filter on it.', fr: 'Sélectionnez un événement pour lire son enregistrement. Les valeurs soulignées sont des attributs de recherche : cliquez pour filtrer dessus.' },
    pin: { en: '📌 Pin as evidence', fr: '📌 Épingler comme preuve' },
    unpin: { en: '📌 Unpin', fr: '📌 Retirer' },
    pinned: { en: 'Evidence: {n}', fr: 'Preuves : {n}' },
    multi: { en: 'This record stands for {n} similar records (one DeleteObject per deleted object).', fr: 'Cet enregistrement en représente {n} semblables (un DeleteObject par objet supprimé).' },
    fpTitle: { en: 'Where was this key used? (all Regions, all events)', fr: 'Où cette clé a-t-elle servi ? (toutes Régions, tous événements)' },
    fpCalls: { en: '{n} calls', fr: '{n} appels' },
    fpNight: { en: '{n} at night', fr: '{n} la nuit' },
    fpErrors: { en: '{n} denied', fr: '{n} refusés' },
    hint: { en: '💡 Hint', fr: '💡 Indice' },
    hintOf: { en: 'Hint {i}/{n}', fr: 'Indice {i}/{n}' },
  };

  const UA = {
    'cli-windows': { en: 'aws-cli · Windows', fr: 'aws-cli · Windows' },
    'cli-kali': { en: 'aws-cli · Kali Linux', fr: 'aws-cli · Kali Linux' },
    'cli-codebuild': { en: 'aws-cli · CodeBuild', fr: 'aws-cli · CodeBuild' },
    'cli-linux': { en: 'aws-cli · Linux', fr: 'aws-cli · Linux' },
    's3-console': { en: 'S3 console', fr: 'Console S3' },
    browser: { en: 'Web browser', fr: 'Navigateur' },
    cloudformation: { en: 'CloudFormation', fr: 'CloudFormation' },
    'boto3-lambda': { en: 'Boto3 · Lambda', fr: 'Boto3 · Lambda' },
    boto3: { en: 'Boto3', fr: 'Boto3' },
    other: { en: 'other', fr: 'autre' },
    unknown: { en: 'unknown', fr: 'inconnu' },
  };

  const HINTS = [
    { en: 'Start from the crime: set **Event name** = `DeleteBucket`. How many deletions do you see, and on which buckets?', fr: 'Partez du crime : **Event name** = `DeleteBucket`. Combien de suppressions, et sur quels buckets ?' },
    { en: 'Open each `DeleteBucket` record. Look at `errorCode`, `invokedBy` and the bucket name. Two of them are innocent: why?', fr: 'Ouvrez chaque `DeleteBucket`. Regardez `errorCode`, `invokedBy` et le nom du bucket. Deux sont innocents : pourquoi ?' },
    { en: 'The production deletion says `john`. Is it John? Click its `accessKeyId` to filter on **that key**.', fr: 'La suppression de production dit `john`. Est-ce John ? Cliquez sur son `accessKeyId` pour filtrer sur **cette clé**.' },
    { en: 'Compare the calls of that key: `sourceIPAddress`, `userAgent`, time of day. Same person? Same computer?', fr: 'Comparez les appels de cette clé : `sourceIPAddress`, `userAgent`, heure. Même personne ? Même ordinateur ?' },
    { en: 'Expert: switch the Region to **us-east-1** (IAM is logged there). What else did the night visitor try?', fr: 'Expert : passez en Région **us-east-1** (IAM y est journalisé). Qu\'a tenté d\'autre le visiteur nocturne ?' },
  ];

  // --- Page 3: accusation -----------------------------------------------------------------

  const ACCUSE = {
    title: { en: 'Name the culprit', fr: 'Désignez le coupable' },
    lead: { en: 'Three answers, like a real incident report: who, with which credentials, from where.', fr: 'Trois réponses, comme dans un vrai rapport d\'incident : qui, avec quels identifiants, d\'où.' },
    who: { en: 'Who deleted `examplecorp-prod-invoices`?', fr: 'Qui a supprimé `examplecorp-prod-invoices` ?' },
    key: { en: 'With which access key?', fr: 'Avec quelle clé d\'accès ?' },
    ip: { en: 'From which source IP address?', fr: 'Depuis quelle adresse IP source ?' },
    choose: { en: 'Choose…', fr: 'Choisir…' },
    submit: { en: '⚖️ Accuse', fr: '⚖️ Accuser' },
    evidence: { en: 'Your evidence', fr: 'Vos preuves' },
    noEvidence: { en: 'No evidence pinned yet. Pin records in the Event history (📌).', fr: 'Aucune preuve épinglée. Épinglez des enregistrements dans l\'Event history (📌).' },
    verdicts: {
      solved: { en: 'Case solved. John\'s long-term access key was used by someone else, at night, from Kali Linux.', fr: 'Affaire résolue. La clé d\'accès longue durée de John a été utilisée par quelqu\'un d\'autre, la nuit, depuis Kali Linux.' },
      close: { en: 'Close. One more look at the records.', fr: 'Presque. Encore un coup d\'œil aux enregistrements.' },
      wrong: { en: 'Not convincing. Back to the Event history.', fr: 'Pas convaincant. Retour à l\'Event history.' },
    },
    toReveal: { en: 'See the reveal →', fr: 'Voir la révélation →' },
  };

  const VERDICT = {
    'who.stolen': { en: 'Yes. The record says `userName: john`, but CloudTrail names the **credentials**, not the person at the keyboard.', fr: 'Oui. L\'enregistrement dit `userName: john`, mais CloudTrail nomme les **identifiants**, pas la personne au clavier.' },
    'who.john': { en: 'It is John\'s key, yes. But John always works from `198.51.100.31` with aws-cli on Windows, and signs in with MFA. At 03:07 the same key came from another IP, with Kali Linux. Someone else had it.', fr: 'C\'est bien la clé de John. Mais John travaille toujours depuis `198.51.100.31`, aws-cli sous Windows, et se connecte avec MFA. À 3 h 07, la même clé arrive d\'une autre IP, sous Kali Linux. Quelqu\'un d\'autre l\'avait.' },
    'who.maria': { en: 'Maria\'s `DeleteBucket` targeted `examplecorp-old-logs` and failed with `BucketNotEmpty`. She then added a lifecycle rule to empty it: a legitimate clean-up.', fr: 'Le `DeleteBucket` de Maria visait `examplecorp-old-logs` et a échoué avec `BucketNotEmpty`. Elle a ensuite posé une règle de cycle de vie pour le vider : un nettoyage légitime.' },
    'who.ci': { en: 'The CI role deleted `examplecorp-staging-assets` through CloudFormation (`invokedBy: cloudformation.amazonaws.com`) after a `DeleteStack`, at 14:06: a planned change, on another bucket.', fr: 'Le rôle CI a supprimé `examplecorp-staging-assets` via CloudFormation (`invokedBy: cloudformation.amazonaws.com`) après un `DeleteStack`, à 14 h 06 : un changement prévu, sur un autre bucket.' },
    'who.monitor': { en: 'Awake all night, but only `Describe*` calls with `readOnly: true`. Night activity alone proves nothing.', fr: 'Éveillé toute la nuit, mais seulement des `Describe*` avec `readOnly: true`. L\'activité nocturne seule ne prouve rien.' },
    'who.missing': { en: 'Choose a suspect.', fr: 'Choisissez un suspect.' },
    'key.ok': { en: '`AKIA…`: a long-term access key. It never expires and asks for no MFA: whoever holds the two strings is John, for AWS.', fr: '`AKIA…` : une clé d\'accès longue durée. Elle n\'expire jamais et ne demande pas de MFA : qui détient les deux chaînes est John, pour AWS.' },
    'key.temporary': { en: '`ASIA…` keys are temporary credentials: a console session or an assumed role. Look at the `accessKeyId` of the deletion itself.', fr: 'Les clés `ASIA…` sont des identifiants temporaires : une session console ou un rôle assumé. Regardez l\'`accessKeyId` de la suppression elle-même.' },
    'key.other': { en: 'Not the key of the deletion. Open the `DeleteBucket` record of the production bucket.', fr: 'Ce n\'est pas la clé de la suppression. Ouvrez l\'enregistrement `DeleteBucket` du bucket de production.' },
    'key.missing': { en: 'Choose an access key.', fr: 'Choisissez une clé d\'accès.' },
    'ip.ok': { en: '`203.0.113.77`: never seen before that night, while every office call comes from `198.51.100.0/24`.', fr: '`203.0.113.77` : jamais vue avant cette nuit, alors que tous les appels du bureau viennent de `198.51.100.0/24`.' },
    'ip.office': { en: 'That is the office network. The deletion came from somewhere else: check `sourceIPAddress`.', fr: 'C\'est le réseau du bureau. La suppression vient d\'ailleurs : regardez `sourceIPAddress`.' },
    'ip.service': { en: 'A service name instead of an IP means an AWS service made the call on someone\'s behalf (here CloudFormation). Not our case.', fr: 'Un nom de service au lieu d\'une IP signifie qu\'un service AWS a fait l\'appel pour quelqu\'un (ici CloudFormation). Pas notre affaire.' },
    'ip.other': { en: 'Not the IP of the deletion. Check `sourceIPAddress` in its record.', fr: 'Ce n\'est pas l\'IP de la suppression. Regardez `sourceIPAddress` dans son enregistrement.' },
    'ip.missing': { en: 'Choose an IP address.', fr: 'Choisissez une adresse IP.' },
  };

  // --- Page 4: reveal -----------------------------------------------------------------------

  const REVEAL = {
    title: { en: 'The night of 16 to 17 November', fr: 'La nuit du 16 au 17 novembre' },
    lead: { en: 'Everything John\'s key did after midnight, all Regions, data events included.', fr: 'Tout ce qu\'a fait la clé de John après minuit, toutes Régions, événements de données compris.' },
    next: { en: 'Next step ▶', fr: 'Étape suivante ▶' },
    play: { en: '▶ Play', fr: '▶ Lecture' },
    pause: { en: '⏸ Pause', fr: '⏸ Pause' },
    all: { en: 'Show all', fr: 'Tout afficher' },
    onlyTrail: { en: 'data event: only with a trail', fr: 'événement de données : seulement avec un trail' },
    compareTitle: { en: 'Same key, two fingerprints', fr: 'Même clé, deux empreintes' },
    day: { en: 'Monday, John at work', fr: 'Lundi, John au travail' },
    night: { en: 'Tuesday 03:07, the visitor', fr: 'Mardi 3 h 07, le visiteur' },
    rows: {
      ip: { en: 'Source IP', fr: 'IP source' },
      ua: { en: 'Tool', fr: 'Outil' },
      hours: { en: 'Hours (UTC)', fr: 'Heures (UTC)' },
      regions: { en: 'Regions', fr: 'Régions' },
      mfa: { en: 'Console with MFA the same day', fr: 'Console avec MFA le même jour' },
    },
    yes: { en: 'yes, 08:52 and 09:01', fr: 'oui, 8 h 52 et 9 h 01' },
    no: { en: 'no, API only', fr: 'non, API seulement' },
    leak: {
      en: '**Epilogue (outside CloudTrail):** on 10 November, John pushed a `.env` file with his access key and `AWS_DEFAULT_REGION=eu-west-1` to a public repository. That is why the visitor knew the Region.',
      fr: '**Épilogue (hors CloudTrail) :** le 10 novembre, John a poussé un fichier `.env` avec sa clé d\'accès et `AWS_DEFAULT_REGION=eu-west-1` dans un dépôt public. Voilà pourquoi le visiteur connaissait la Région.',
    },
  };

  const STEPS = {
    'night-whoami': { en: '"Whose key is this?" The first call after finding a key.', fr: '« À qui est cette clé ? » Le premier appel après avoir trouvé une clé.' },
    'night-list': { en: 'Reconnaissance: which buckets exist?', fr: 'Reconnaissance : quels buckets existent ?' },
    'night-policies': { en: 'What am I allowed to do? (IAM, logged in us-east-1)', fr: 'Qu\'ai-je le droit de faire ? (IAM, journalisé dans us-east-1)' },
    'night-createuser': { en: 'A backdoor user… denied. Least privilege at work.', fr: 'Un utilisateur porte dérobée… refusé. Le moindre privilège fonctionne.' },
    'night-createkey': { en: 'A key for the admin Maria… denied as well.', fr: 'Une clé pour l\'admin Maria… refusée aussi.' },
    'night-versioning': { en: 'Is there a safety net? Versioning is not enabled.', fr: 'Y a-t-il un filet de sécurité ? Le versioning n\'est pas activé.' },
    'night-listobjects': { en: '`aws s3 rb --force` lists the objects…', fr: '`aws s3 rb --force` liste les objets…' },
    'night-deleteobjects-1': { en: '…deletes them, 1,000 per call…', fr: '…les supprime, 1 000 par appel…' },
    'night-deleteobjects-2': { en: '…the last 248…', fr: '…les 248 derniers…' },
    'night-deletebucket': { en: '…and deletes the empty bucket. 7 minutes 46 seconds in all.', fr: '…puis supprime le bucket vide. 7 minutes 46 secondes en tout.' },
  };

  // --- Page 5: lessons ----------------------------------------------------------------------

  const LESSONS = {
    title: { en: 'What would have changed the story?', fr: 'Qu\'est-ce qui aurait changé l\'histoire ?' },
    cards: [
      {
        icon: '🔑', tag: { en: 'Prevent', fr: 'Prévenir' },
        title: { en: 'No long-term keys', fr: 'Pas de clés longue durée' },
        text: { en: 'Short-lived credentials (IAM Identity Center, roles) expire. A leaked `AKIA…` key works until someone deactivates it. A policy can also require MFA: `aws:MultiFactorAuthPresent` is absent from calls signed with a long-term key.', fr: 'Des identifiants de courte durée (IAM Identity Center, rôles) expirent. Une clé `AKIA…` fuitée fonctionne jusqu\'à ce qu\'on la désactive. Une politique peut aussi exiger la MFA : `aws:MultiFactorAuthPresent` est absente des appels signés avec une clé longue durée.' },
        code: 'aws iam list-access-keys --user-name john\naws iam get-access-key-last-used --access-key-id AKIAIOSFODNN7EXAMPLE',
      },
      {
        icon: '🛡️', tag: { en: 'Prevent', fr: 'Prévenir' },
        title: { en: 'Least privilege worked… partly', fr: 'Le moindre privilège a marché… en partie' },
        text: { en: '`CreateUser` and `CreateAccessKey` were denied: no backdoor. But a developer key could delete a production bucket. Separate accounts for production, and deny `s3:DeleteBucket` there.', fr: '`CreateUser` et `CreateAccessKey` ont été refusés : pas de porte dérobée. Mais une clé de développeur pouvait supprimer un bucket de production. Des comptes séparés pour la production, et un refus de `s3:DeleteBucket` là-bas.' },
        code: '# Search the denied calls of the night (IAM lives in us-east-1)\naws cloudtrail lookup-events --region us-east-1 \\\n  --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=AKIAIOSFODNN7EXAMPLE',
      },
      {
        icon: '🚨', tag: { en: 'Detect', fr: 'Détecter' },
        title: { en: 'Amazon GuardDuty', fr: 'Amazon GuardDuty' },
        text: { en: 'GuardDuty reads CloudTrail management events. Finding type `PenTest:IAMUser/KaliLinux`: "An API was invoked from a Kali Linux machine." An alert at 03:07 instead of a discovery at 08:49.', fr: 'GuardDuty lit les événements de gestion CloudTrail. Type de résultat `PenTest:IAMUser/KaliLinux` : « An API was invoked from a Kali Linux machine. » Une alerte à 3 h 07 au lieu d\'une découverte à 8 h 49.' },
        code: 'aws guardduty list-findings --detector-id <id> \\\n  --finding-criteria \'{"Criterion":{"type":{"Eq":["PenTest:IAMUser/KaliLinux"]}}}\'',
      },
      {
        icon: '📼', tag: { en: 'Investigate', fr: 'Enquêter' },
        title: { en: 'A trail with S3 data events', fr: 'Un trail avec les événements de données S3' },
        text: { en: 'Event history keeps 90 days of management events only. The 1,248 object deletions were visible only because a trail logged S3 data events (they cost extra: pick the buckets that matter).', fr: 'Event history garde 90 jours d\'événements de gestion seulement. Les 1 248 suppressions d\'objets n\'étaient visibles que grâce à un trail qui journalise les événements de données S3 (payants : choisissez les buckets qui comptent).' },
        code: 'aws cloudtrail put-event-selectors --trail-name org-audit \\\n  --advanced-event-selectors file://s3-data-events.json',
      },
      {
        icon: '♻️', tag: { en: 'Recover', fr: 'Récupérer' },
        title: { en: 'Versioning, Object Lock, AWS Backup', fr: 'Versioning, Object Lock, AWS Backup' },
        text: { en: 'The visitor checked versioning first. With versioning, deletes leave recoverable versions; Object Lock or a backup in another account survive even a stolen admin key.', fr: 'Le visiteur a d\'abord vérifié le versioning. Avec le versioning, une suppression laisse des versions récupérables ; Object Lock ou une sauvegarde dans un autre compte résistent même à une clé admin volée.' },
        code: 'aws s3api put-bucket-versioning --bucket examplecorp-prod-invoices \\\n  --versioning-configuration Status=Enabled',
      },
      {
        icon: '🧯', tag: { en: 'Respond', fr: 'Répondre' },
        title: { en: 'First move: kill the key', fr: 'Premier geste : couper la clé' },
        text: { en: 'Deactivate the key (reversible), check what else it did in every Region, then delete it and give John short-lived credentials.', fr: 'Désactiver la clé (réversible), vérifier ce qu\'elle a fait d\'autre dans chaque Région, puis la supprimer et donner à John des identifiants de courte durée.' },
        code: 'aws iam update-access-key --user-name john \\\n  --access-key-id AKIAIOSFODNN7EXAMPLE --status Inactive',
      },
    ],
    point: { en: 'CloudTrail tells you which credentials acted, when, from where, and on what. Who held them is your conclusion.', fr: 'CloudTrail dit quels identifiants ont agi, quand, d\'où et sur quoi. Qui les tenait, c\'est à vous de le conclure.' },
  };

  const I18N = { L, tr, esc, md, plain, when, num, UI, CASE_TEXT, SUSPECTS, HISTORY, UA, HINTS, ACCUSE, VERDICT, REVEAL, STEPS, LESSONS };

  if (typeof module !== 'undefined' && module.exports) module.exports = I18N;
  else global.I18N = I18N;
})(typeof window !== 'undefined' ? window : globalThis);
