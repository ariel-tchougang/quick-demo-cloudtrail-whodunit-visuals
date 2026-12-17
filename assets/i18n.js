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
      en: 'Maria opens the S3 console: the production bucket with every invoice of the year has vanished, objects included. Nobody admits anything. CloudTrail was on, as it is in every account: **every API call leaves a record**. Your job: find **who**, **with which credentials** and **from where**. Then: how was it even possible?',
      fr: 'Maria ouvre la console S3 : le bucket de production avec toutes les factures de l\'année a disparu, objets compris. Personne n\'avoue rien. CloudTrail était actif, comme dans tout compte : **chaque appel d\'API laisse une trace**. Votre mission : trouver **qui**, **avec quels identifiants** et **d\'où**. Puis : comment était-ce seulement possible ?',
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
    maria: { icon: '👩‍💼', name: 'Maria', role: { en: 'Cloud administrator', fr: 'Administratrice cloud' }, alibi: { en: '"Yesterday I cleaned up old log buckets. And in the evening I unblocked John: a strange policy had appeared on his user."', fr: '« Hier, j\'ai nettoyé de vieux buckets de logs. Et le soir, j\'ai débloqué John : une politique bizarre était apparue sur son utilisateur. »' } },
    john: { icon: '👨‍💻', name: 'John', role: { en: 'Developer', fr: 'Développeur' }, alibi: { en: '"I was asleep at 3 am! Yesterday evening my export script suddenly stopped working; Maria sorted it out."', fr: '« À 3 h du matin, je dormais ! Hier soir, mon script d\'export a soudain cessé de marcher ; Maria a réglé ça. »' } },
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
    'aws-internal': { en: 'AWS Internal (AWS itself)', fr: 'AWS Internal (AWS lui-même)' },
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
    { en: 'Compare the calls of that key: `sourceIPAddress`, `userAgent`, time. When did `203.0.113.77` use it **for the first time**? What happened to John that same minute?', fr: 'Comparez les appels de cette clé : `sourceIPAddress`, `userAgent`, heure. Quand `203.0.113.77` l\'a-t-elle utilisée **pour la première fois** ? Qu\'arrive-t-il à John à la même minute ?' },
    { en: 'Switch the Region to **us-east-1** (IAM is logged there) and filter **Username** = `john`. Who attached a policy to John at 18:02? Read `sourceIPAddress` and `invokedBy`.', fr: 'Passez en Région **us-east-1** (IAM y est journalisé) et filtrez **Username** = `john`. Qui a attaché une politique à John à 18 h 02 ? Lisez `sourceIPAddress` et `invokedBy`.' },
    { en: 'Still in us-east-1: **Event name** = `DetachUserPolicy`. Who removed that policy, and why? Read the alibis again.', fr: 'Toujours dans us-east-1 : **Event name** = `DetachUserPolicy`. Qui a retiré cette politique, et pourquoi ? Relisez les alibis.' },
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
      solved: { en: 'Case solved. John\'s key leaked to a public repository at 18:02, AWS quarantined it 10 seconds later, Maria lifted the quarantine to unblock John, and the visitor came back at 03:07.', fr: 'Affaire résolue. La clé de John a fuité dans un dépôt public à 18 h 02, AWS l\'a mise en quarantaine 10 secondes plus tard, Maria a levé la quarantaine pour débloquer John, et le visiteur est revenu à 3 h 07.' },
      close: { en: 'Close. One more look at the records.', fr: 'Presque. Encore un coup d\'œil aux enregistrements.' },
      wrong: { en: 'Not convincing. Back to the Event history.', fr: 'Pas convaincant. Retour à l\'Event history.' },
    },
    toReveal: { en: 'See the reveal →', fr: 'Voir la révélation →' },
  };

  const VERDICT = {
    'who.stolen': { en: 'Yes. The record says `userName: john`, but CloudTrail names the **credentials**, not the person at the keyboard. The key was public from 18:02, and `203.0.113.77` tested it four minutes later, while John was being denied at the office.', fr: 'Oui. L\'enregistrement dit `userName: john`, mais CloudTrail nomme les **identifiants**, pas la personne au clavier. La clé était publique depuis 18 h 02, et `203.0.113.77` l\'a testée quatre minutes plus tard, pendant que John se faisait refuser l\'accès au bureau.' },
    'who.john': { en: 'Close: it is John\'s key, and John leaked it (a public repository, at 18:02). But at 18:06 the key was tested from `203.0.113.77` with Kali Linux, while John, at the office, was being denied with the same key. **Responsible** for the leak, not the one at the keyboard.', fr: 'Presque : c\'est la clé de John, et c\'est John qui l\'a laissée fuir (un dépôt public, à 18 h 02). Mais à 18 h 06, la clé est testée depuis `203.0.113.77` sous Kali Linux, pendant que John, au bureau, se fait refuser l\'accès avec la même clé. **Responsable** de la fuite, pas celui qui était au clavier.' },
    'who.maria': { en: 'Not the culprit: her `DeleteBucket` targeted `examplecorp-old-logs` and failed (`BucketNotEmpty`). But at 18:31 she removed the quarantine AWS had put on John\'s user, to **unblock** him, not to harm. She missed what `AWS Internal` meant, and the key stayed usable all night.', fr: 'Pas coupable : son `DeleteBucket` visait `examplecorp-old-logs` et a échoué (`BucketNotEmpty`). Mais à 18 h 31, elle a retiré la quarantaine posée par AWS sur l\'utilisateur de John, pour le **débloquer**, pas pour nuire. Elle n\'a pas compris ce que signifiait `AWS Internal`, et la clé est restée utilisable toute la nuit.' },
    'who.ci': { en: 'The CI role deleted `examplecorp-staging-assets` through CloudFormation (`invokedBy: cloudformation.amazonaws.com`) after a `DeleteStack`, at 14:06: a planned change, on another bucket.', fr: 'Le rôle CI a supprimé `examplecorp-staging-assets` via CloudFormation (`invokedBy: cloudformation.amazonaws.com`) après un `DeleteStack`, à 14 h 06 : un changement prévu, sur un autre bucket.' },
    'who.monitor': { en: 'Awake all night, but only `Describe*` calls with `readOnly: true`. Night activity alone proves nothing.', fr: 'Éveillé toute la nuit, mais seulement des `Describe*` avec `readOnly: true`. L\'activité nocturne seule ne prouve rien.' },
    'who.missing': { en: 'Choose a suspect.', fr: 'Choisissez un suspect.' },
    'key.ok': { en: '`AKIA…`: a long-term access key. It never expires and asks for no MFA: whoever holds the two strings is John, for AWS.', fr: '`AKIA…` : une clé d\'accès longue durée. Elle n\'expire jamais et ne demande pas de MFA : qui détient les deux chaînes est John, pour AWS.' },
    'key.temporary': { en: '`ASIA…` keys are temporary credentials: a console session, an assumed role, or AWS acting internally. Look at the `accessKeyId` of the deletion itself.', fr: 'Les clés `ASIA…` sont des identifiants temporaires : une session console, un rôle assumé, ou AWS qui agit en interne. Regardez l\'`accessKeyId` de la suppression elle-même.' },
    'key.other': { en: 'Not the key of the deletion. Open the `DeleteBucket` record of the production bucket.', fr: 'Ce n\'est pas la clé de la suppression. Ouvrez l\'enregistrement `DeleteBucket` du bucket de production.' },
    'key.missing': { en: 'Choose an access key.', fr: 'Choisissez une clé d\'accès.' },
    'ip.ok': { en: '`203.0.113.77`: first seen on Monday at 18:06, four minutes after the leak, testing the key. Back at 03:07. Every office call comes from `198.51.100.0/24`.', fr: '`203.0.113.77` : vue pour la première fois lundi à 18 h 06, quatre minutes après la fuite, pour tester la clé. De retour à 3 h 07. Tous les appels du bureau viennent de `198.51.100.0/24`.' },
    'ip.internal': { en: '`AWS Internal` means AWS itself made the call: that is the quarantine at 18:02, not the deletion.', fr: '`AWS Internal` signifie qu\'AWS lui-même a fait l\'appel : c\'est la quarantaine de 18 h 02, pas la suppression.' },
    'ip.office': { en: 'That is the office network. The deletion came from somewhere else: check `sourceIPAddress`.', fr: 'C\'est le réseau du bureau. La suppression vient d\'ailleurs : regardez `sourceIPAddress`.' },
    'ip.service': { en: 'A service name instead of an IP means an AWS service made the call on someone\'s behalf (here CloudFormation). Not our case.', fr: 'Un nom de service au lieu d\'une IP signifie qu\'un service AWS a fait l\'appel pour quelqu\'un (ici CloudFormation). Pas notre affaire.' },
    'ip.other': { en: 'Not the IP of the deletion. Check `sourceIPAddress` in its record.', fr: 'Ce n\'est pas l\'IP de la suppression. Regardez `sourceIPAddress` dans son enregistrement.' },
    'ip.missing': { en: 'Choose an IP address.', fr: 'Choisissez une adresse IP.' },
  };

  // --- Page 4: reveal -----------------------------------------------------------------------

  const REVEAL = {
    title: { en: 'From Monday 18:02 to Tuesday 03:15', fr: 'De lundi 18 h 02 à mardi 3 h 15' },
    lead: { en: 'Everything that happened to John\'s key, all Regions, data events included, plus the one step CloudTrail could not see.', fr: 'Tout ce qui est arrivé à la clé de John, toutes Régions, événements de données compris, plus la seule étape que CloudTrail ne pouvait pas voir.' },
    acts: {
      evening: { en: 'Act 1 · Monday evening: the leak', fr: 'Acte 1 · Lundi soir : la fuite' },
      night: { en: 'Act 2 · The night: the theft', fr: 'Acte 2 · La nuit : le vol' },
    },
    offTrail: { en: 'outside CloudTrail', fr: 'hors CloudTrail' },
    next: { en: 'Next step ▶', fr: 'Étape suivante ▶' },
    play: { en: '▶ Play', fr: '▶ Lecture' },
    pause: { en: '⏸ Pause', fr: '⏸ Pause' },
    all: { en: 'Show all', fr: 'Tout afficher' },
    onlyTrail: { en: 'data event: only with a trail', fr: 'événement de données : seulement avec un trail' },
    compareTitle: { en: 'Same key, two fingerprints', fr: 'Même clé, deux empreintes' },
    day: { en: 'John, at the office', fr: 'John, au bureau' },
    night: { en: 'The visitor', fr: 'Le visiteur' },
    rows: {
      ip: { en: 'Source IP', fr: 'IP source' },
      ua: { en: 'Tool', fr: 'Outil' },
      hours: { en: 'Hours (UTC)', fr: 'Heures (UTC)' },
      regions: { en: 'Regions', fr: 'Régions' },
      mfa: { en: 'Console with MFA the same day', fr: 'Console avec MFA le même jour' },
      minute: { en: 'Monday, 18:06 – 18:07', fr: 'Lundi, 18 h 06 – 18 h 07' },
    },
    minuteDay: { en: '`ListBuckets` denied (quarantine)', fr: '`ListBuckets` refusé (quarantaine)' },
    minuteNight: { en: '`GetCallerIdentity` OK, `ListBuckets` denied', fr: '`GetCallerIdentity` OK, `ListBuckets` refusé' },
    yes: { en: 'yes, 08:52 and 09:01', fr: 'oui, 8 h 52 et 9 h 01' },
    no: { en: 'no, API only', fr: 'non, API seulement' },
    leak: {
      en: '**Outside CloudTrail:** at 18:02:05 John pushed `invoice-export` to a public repository, `config.ini` included: his access key and `region = eu-west-1` (that is how the visitor knew the Region). AWS then sent an AWS Health alert, an email and a support case. None of them is in CloudTrail, and nobody read them that evening.',
      fr: '**Hors CloudTrail :** à 18:02:05, John a poussé `invoice-export` dans un dépôt public, `config.ini` compris : sa clé d\'accès et `region = eu-west-1` (voilà comment le visiteur connaissait la Région). AWS a ensuite envoyé une alerte AWS Health, un e-mail et un dossier de support. Aucun n\'est dans CloudTrail, et personne ne les a lus ce soir-là.',
    },
    maria: {
      en: '**Maria\'s side:** John called her at 18:30, blocked. She found a policy she did not know on his user and removed it to unblock him, without asking where it came from. CloudTrail had the answer: `sourceIPAddress: "AWS Internal"`, AWS itself had put it there. No ill intent, one field not read, and the key stayed valid all night.',
      fr: '**Côté Maria :** John l\'appelle à 18 h 30, bloqué. Elle trouve sur son utilisateur une politique qu\'elle ne connaît pas et la retire pour le débloquer, sans chercher d\'où elle vient. CloudTrail avait la réponse : `sourceIPAddress: "AWS Internal"`, c\'est AWS lui-même qui l\'avait posée. Aucune malveillance, un champ non lu, et la clé est restée valide toute la nuit.',
    },
  };

  const STEPS = {
    'leak-push': { en: 'John pushes his export script to a **public** repository. `config.ini` holds his access key.', fr: 'John pousse son script d\'export dans un dépôt **public**. `config.ini` contient sa clé d\'accès.' },
    'leak-quarantine': { en: '10 seconds later, AWS attaches `AWSCompromisedKeyQuarantineV3` to John. The record says `john`, but `sourceIPAddress` and `invokedBy` say `AWS Internal`.', fr: '10 secondes plus tard, AWS attache `AWSCompromisedKeyQuarantineV3` à John. L\'enregistrement dit `john`, mais `sourceIPAddress` et `invokedBy` disent `AWS Internal`.' },
    'leak-whoami': { en: 'Four minutes after the push, someone tests the key from `203.0.113.77`, with Kali Linux: "whose key is this?"', fr: 'Quatre minutes après le push, quelqu\'un teste la clé depuis `203.0.113.77`, sous Kali Linux : « à qui est cette clé ? »' },
    'leak-list-denied': { en: '…and is denied: the quarantine works.', fr: '…et se fait refuser : la quarantaine fonctionne.' },
    'john-denied': { en: 'The same minute, at the office, John\'s script is denied too. Same key, two places.', fr: 'À la même minute, au bureau, le script de John est refusé lui aussi. Même clé, deux endroits.' },
    'maria-looks': { en: 'John calls Maria. She opens his permissions and finds a policy she does not know.', fr: 'John appelle Maria. Elle ouvre ses permissions et trouve une politique qu\'elle ne connaît pas.' },
    'maria-detach': { en: 'She removes it to **unblock** John. Nobody deactivates or replaces the key.', fr: 'Elle la retire pour **débloquer** John. Personne ne désactive ni ne remplace la clé.' },
    'john-unblocked': { en: 'John\'s script works again. So does the key, for anyone who has it.', fr: 'Le script de John refonctionne. La clé aussi, pour quiconque la détient.' },
    'night-whoami': { en: '03:07: the visitor is back. Does the key still work?', fr: '3 h 07 : le visiteur revient. La clé marche-t-elle encore ?' },
    'night-list': { en: 'It does. Reconnaissance: which buckets exist?', fr: 'Oui. Reconnaissance : quels buckets existent ?' },
    'night-policies': { en: 'What am I allowed to do? The quarantine is gone. (IAM, logged in us-east-1)', fr: 'Qu\'ai-je le droit de faire ? La quarantaine a disparu. (IAM, journalisé dans us-east-1)' },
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
        icon: '🔍', tag: { en: 'Detect', fr: 'Détecter' },
        title: { en: '`AWS Internal`: AWS itself acted', fr: '`AWS Internal` : AWS lui-même a agi' },
        text: { en: 'For events originated by AWS, `sourceIPAddress` says `AWS Internal`, and `invokedBy` appears only when an AWS service made the call. Here `userIdentity` still said `john`: read every field. Alert on the quarantine itself, because the AWS Health alert, the email and the support case leave no CloudTrail record.', fr: 'Pour les événements émis par AWS, `sourceIPAddress` vaut `AWS Internal`, et `invokedBy` n\'apparaît que si un service AWS a fait l\'appel. Ici, `userIdentity` disait pourtant `john` : lisez tous les champs. Alertez sur la quarantaine elle-même, car l\'alerte AWS Health, l\'e-mail et le dossier de support ne laissent aucune trace dans CloudTrail.' },
        code: '# EventBridge rule (IAM events arrive in us-east-1)\naws events put-rule --region us-east-1 --name key-quarantined \\\n  --event-pattern \'{"source":["aws.iam"],\n  "detail-type":["AWS API Call via CloudTrail"],\n  "detail":{"eventName":["AttachUserPolicy"],\n  "requestParameters":{"policyArn":[\n  {"wildcard":"*AWSCompromisedKeyQuarantine*"}]}}}\'',
      },
      {
        icon: '🧯', tag: { en: 'Respond', fr: 'Répondre' },
        title: { en: 'Keep the quarantine, kill the key', fr: 'Garder la quarantaine, couper la clé' },
        text: { en: 'The policy says it: "Do NOT remove this policy", follow the support case. To unblock John the right way, an administrator deactivates the leaked key, gives John new credentials (short-lived ones), checks what the key did in every Region, deletes it, and only then removes the quarantine.', fr: 'La politique le dit : « Do NOT remove this policy », suivez le dossier de support. Pour débloquer John correctement, un administrateur désactive la clé fuitée, donne à John de nouveaux identifiants (de courte durée), vérifie ce que la clé a fait dans chaque Région, la supprime, et seulement ensuite retire la quarantaine.' },
        code: 'aws iam update-access-key --user-name john \\\n  --access-key-id AKIAIOSFODNN7EXAMPLE --status Inactive\naws iam delete-access-key --user-name john \\\n  --access-key-id AKIAIOSFODNN7EXAMPLE\n# Last, once the key is gone:\naws iam detach-user-policy --user-name john \\\n  --policy-arn arn:aws:iam::aws:policy/AWSCompromisedKeyQuarantineV3',
      },
      {
        icon: '🎭', tag: { en: 'Prevent', fr: 'Prévenir' },
        title: { en: 'IAM roles, not keys in a script', fr: 'Des rôles IAM, pas des clés dans un script' },
        text: { en: 'A script that runs on AWS (Lambda, EC2, CodeBuild) takes a role: temporary credentials that expire, nothing to commit. A person signs in with IAM Identity Center. A leaked `AKIA…` key works until someone deactivates it, and `aws:MultiFactorAuthPresent` is absent from every call it signs.', fr: 'Un script qui tourne sur AWS (Lambda, EC2, CodeBuild) prend un rôle : des identifiants temporaires qui expirent, rien à commiter. Une personne se connecte avec IAM Identity Center. Une clé `AKIA…` fuitée fonctionne jusqu\'à ce qu\'on la désactive, et `aws:MultiFactorAuthPresent` est absente de chaque appel qu\'elle signe.' },
        code: '# A developer: short-lived credentials\naws configure sso --profile dev\naws sso login --profile dev\naws s3 ls --profile dev',
      },
      {
        icon: '🔄', tag: { en: 'Prevent', fr: 'Prévenir' },
        title: { en: 'Rotate, and hunt forgotten keys', fr: 'Rotation, et chasse aux clés oubliées' },
        text: { en: 'If a long-term key must exist, rotate it and delete the unused ones. The AWS Config rule `access-keys-rotated` flags keys older than 90 days by default. The credential report gives the age and the last use of every key.', fr: 'Si une clé longue durée doit exister, faites-la tourner et supprimez celles qui ne servent plus. La règle AWS Config `access-keys-rotated` signale les clés de plus de 90 jours par défaut. Le rapport d\'identifiants donne l\'âge et la dernière utilisation de chaque clé.' },
        code: 'aws iam generate-credential-report\naws iam get-credential-report --query Content \\\n  --output text | base64 -d\n# access_key_1_last_rotated, access_key_1_last_used_date',
      },
      {
        icon: '🙈', tag: { en: 'Prevent', fr: 'Prévenir' },
        title: { en: 'No secrets in code', fr: 'Pas de secrets dans le code' },
        text: { en: 'GitHub push protection blocks a push that contains an AWS key; `git-secrets` does the same on the developer\'s machine. Deleting the commit afterwards does not take the key back: assume it was copied. With validity checks on, GitHub tests a found key with `GetCallerIdentity` (user agent `GHAS-AWS_KEYID-validation`).', fr: 'La push protection de GitHub bloque un push qui contient une clé AWS ; `git-secrets` fait de même sur le poste du développeur. Supprimer le commit ensuite ne reprend pas la clé : considérez qu\'elle a été copiée. Avec les validity checks activés, GitHub teste une clé trouvée avec `GetCallerIdentity` (user agent `GHAS-AWS_KEYID-validation`).' },
        code: '# In each repository\ngit secrets --install\ngit secrets --register-aws\ngit secrets --scan',
      },
      {
        icon: '🛡️', tag: { en: 'Prevent', fr: 'Prévenir' },
        title: { en: 'Least privilege worked… partly', fr: 'Le moindre privilège a marché… en partie' },
        text: { en: '`CreateUser` and `CreateAccessKey` were denied: no backdoor. But a developer key could delete a production bucket. Separate accounts for production, and deny `s3:DeleteBucket` there.', fr: '`CreateUser` et `CreateAccessKey` ont été refusés : pas de porte dérobée. Mais une clé de développeur pouvait supprimer un bucket de production. Des comptes séparés pour la production, et un refus de `s3:DeleteBucket` là-bas.' },
        code: '# The denied calls of the night (IAM lives in us-east-1)\naws cloudtrail lookup-events --region us-east-1 \\\n  --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=AKIAIOSFODNN7EXAMPLE',
      },
      {
        icon: '🚨', tag: { en: 'Detect', fr: 'Détecter' },
        title: { en: 'Amazon GuardDuty', fr: 'Amazon GuardDuty' },
        text: { en: 'GuardDuty reads CloudTrail management events. Finding type `PenTest:IAMUser/KaliLinux`: "An API was invoked from a Kali Linux machine." An alert on Monday at 18:06, nine hours before the theft, instead of a discovery on Tuesday at 08:49.', fr: 'GuardDuty lit les événements de gestion CloudTrail. Type de résultat `PenTest:IAMUser/KaliLinux` : « An API was invoked from a Kali Linux machine. » Une alerte lundi à 18 h 06, neuf heures avant le vol, au lieu d\'une découverte mardi à 8 h 49.' },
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
        title: { en: 'Versioning and MFA Delete', fr: 'Versioning et MFA Delete' },
        text: { en: 'The visitor checked versioning first. With versioning, `aws s3 rb --force` only adds delete markers and the bucket deletion fails: not empty. MFA Delete then asks for the root user\'s MFA code to delete a version for good or to change versioning: John\'s key alone could not. Only the root user can enable it, with the CLI or the API (not the console). Object Lock or a backup in another account go further.', fr: 'Le visiteur a d\'abord vérifié le versioning. Avec le versioning, `aws s3 rb --force` ne pose que des marqueurs de suppression et la suppression du bucket échoue : il n\'est pas vide. MFA Delete exige ensuite le code MFA du root pour supprimer définitivement une version ou changer le versioning : la clé de John seule n\'y pouvait rien. Seul le root peut l\'activer, en CLI ou par l\'API (pas dans la console). Object Lock ou une sauvegarde dans un autre compte vont plus loin.' },
        code: '# As the root user, with its MFA device\naws s3api put-bucket-versioning \\\n  --bucket examplecorp-prod-invoices \\\n  --versioning-configuration Status=Enabled,MFADelete=Enabled \\\n  --mfa "arn:aws:iam::111122223333:mfa/root-account-mfa-device 123456"',
      },
      {
        icon: '🔐', tag: { en: 'Prevent', fr: 'Prévenir' },
        title: { en: 'A bucket policy that demands MFA', fr: 'Une bucket policy qui exige la MFA' },
        text: { en: 'No root user needed: deny `s3:DeleteObject` and `s3:DeleteBucket` to any call made without MFA. The night\'s `DeleteObjects` and `DeleteBucket` would have been denied. Write `BoolIfExists`, not `Bool`: a long-term key carries no `aws:MultiFactorAuthPresent` at all, and `Bool` lets it through. Deny lifecycle and policy changes too, or the key just removes the guard. Federated and Identity Center sessions lack the key as well: plan exceptions (`aws:PrincipalArn`) and test first.', fr: 'Sans passer par le root : refuser `s3:DeleteObject` et `s3:DeleteBucket` à tout appel fait sans MFA. Le `DeleteObjects` et le `DeleteBucket` de la nuit auraient été refusés. Écrivez `BoolIfExists`, pas `Bool` : une clé longue durée ne porte aucun `aws:MultiFactorAuthPresent`, et `Bool` la laisse passer. Refusez aussi les changements de cycle de vie et de politique, sinon la clé retire simplement le garde-fou. Les sessions fédérées et IAM Identity Center n\'ont pas cette clé non plus : prévoyez des exceptions (`aws:PrincipalArn`) et testez d\'abord.' },
        code: '{ "Effect": "Deny", "Principal": "*",\n  "Action": ["s3:DeleteObject", "s3:DeleteObjectVersion",\n    "s3:DeleteBucket", "s3:PutLifecycleConfiguration",\n    "s3:PutBucketPolicy", "s3:DeleteBucketPolicy"],\n  "Resource": ["arn:aws:s3:::examplecorp-prod-invoices",\n    "arn:aws:s3:::examplecorp-prod-invoices/*"],\n  "Condition": { "BoolIfExists":\n    { "aws:MultiFactorAuthPresent": "false" } } }',
      },
      {
        icon: '🌐', tag: { en: 'Prevent', fr: 'Prévenir' },
        title: { en: 'A network perimeter: known networks only', fr: 'Un périmètre réseau : seulement les réseaux connus' },
        text: { en: 'Every call John made with his key came from the office, `198.51.100.0/24`. A Deny with `NotIpAddress` on `aws:SourceIp`: in the bucket policy, the night\'s deletions are denied; on the users that have keys, the key is useless anywhere else, from Monday 18:06. Limits: a call through a VPC endpoint carries no `aws:SourceIp` (add `aws:SourceVpce`); a service acting for you keeps the caller\'s IP (CodeBuild\'s for the CI); remote work changes the ranges; an attacker inside the office gets through.', fr: 'Tous les appels de John avec sa clé venaient du bureau, `198.51.100.0/24`. Un Deny avec `NotIpAddress` sur `aws:SourceIp` : dans la bucket policy, les suppressions de la nuit sont refusées ; sur les utilisateurs qui ont des clés, la clé ne sert à rien ailleurs, dès lundi 18 h 06. Limites : un appel qui passe par un VPC endpoint ne porte pas `aws:SourceIp` (ajoutez `aws:SourceVpce`) ; un service qui agit pour vous garde l\'IP de l\'appelant (celle de CodeBuild pour la CI) ; le télétravail change les plages ; un attaquant déjà dans le bureau passe.' },
        code: '# Bucket policy: deletes only from the office\n{ "Effect": "Deny", "Principal": "*",\n  "Action": ["s3:DeleteObject", "s3:DeleteBucket"],\n  "Resource": ["arn:aws:s3:::examplecorp-prod-invoices",\n    "arn:aws:s3:::examplecorp-prod-invoices/*"],\n  "Condition": { "NotIpAddress":\n    { "aws:SourceIp": "198.51.100.0/24" } } }\n# On a user with keys: same, with "Action": "*", "Resource": "*"',
      },
    ],
    point: { en: 'CloudTrail tells you which credentials acted, when, from where, and on what. Who held them is your conclusion.', fr: 'CloudTrail dit quels identifiants ont agi, quand, d\'où et sur quoi. Qui les tenait, c\'est à vous de le conclure.' },
  };

  const I18N = { L, tr, esc, md, plain, when, num, UI, CASE_TEXT, SUSPECTS, HISTORY, UA, HINTS, ACCUSE, VERDICT, REVEAL, STEPS, LESSONS };

  if (typeof module !== 'undefined' && module.exports) module.exports = I18N;
  else global.I18N = I18N;
})(typeof window !== 'undefined' ? window : globalThis);
