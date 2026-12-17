# Qui a supprimé le bucket ? Une enquête avec AWS CloudTrail

🇬🇧 [English version](README.md)

**En ligne :** <https://ariel-tchougang.github.io/quick-demo-cloudtrail-whodunit-visuals/?lang=fr> (GitHub Pages, la même page ; une copie locale marche aussi hors ligne).

**Budget :** 5 à 8 minutes (10 avec le niveau expert). **Le message :** *chaque appel d'API laisse
une trace : qui, quand, d'où, quoi. CloudTrail nomme les identifiants, pas la personne au clavier.*

Un bucket de production a disparu dans la nuit. La salle lit des enregistrements CloudTrail
réalistes dans une page qui se comporte comme l'Event history de la console (un seul attribut de
recherche à la fois), suit les indices, évite deux fausses pistes et désigne le coupable : qui, avec
quelle clé d'accès, depuis quelle IP. La révélation montre ensuite comment c'est devenu possible :
une clé poussée dans un dépôt public, une quarantaine posée par AWS 10 secondes plus tard, et une
administratrice qui l'a levée de bonne foi pour débloquer un collègue.

Ni compte AWS, ni réseau, ni installation : une page statique qui s'ouvre par double-clic, hors
ligne.

> [!WARNING]
> Ceci est une animation, pas un client AWS. Les enregistrements sont écrits à la main d'après la
> documentation de CloudTrail, avec les valeurs d'exemple d'AWS (compte `111122223333`, clé
> `AKIAIOSFODNN7EXAMPLE`, plages IP de documentation). Rien n'est lu chez AWS ni envoyé à AWS.

| L'affaire | Event history |
|---|---|
| ![L'affaire](docs/fr/01-case.png) | ![Event history, filtre EventName = DeleteBucket](docs/fr/02-history.png) |
| **Accusation** | **Révélation** |
| ![Accusation, résolue](docs/fr/03-accuse.png) | ![Révélation de la nuit](docs/fr/04-reveal.png) |

**Public :**
- **Débutants** (Cloud Practitioner, Technical Essentials, Security Essentials) : les indices
  guident, la salle ne fait que lire des champs et comparer.
- **Technique** (Security Engineering, CloudOps, SysOps) : ajoutez le niveau expert (les appels IAM
  sont dans us-east-1, où se trouvent la quarantaine et son retrait, les événements de données S3
  n'existent qu'avec un trail, l'empreinte de la clé).

## Lancer la page

Double-cliquez sur `index.html` (Chrome, Edge ou Firefox). Ou servez le dossier depuis n'importe
quel hébergement statique (GitHub Pages fonctionne tel quel).

| Adresse | Ouvre |
|---|---|
| `index.html#case` | 1. L'affaire : l'histoire et les suspects |
| `index.html#history` | 2. Event history : l'enquête |
| `index.html#accuse` | 3. Accusation : qui, quelle clé, quelle IP |
| `index.html#reveal` | 4. Révélation : de la fuite au vol, étape par étape |
| `index.html#lessons` | 5. Leçons : ce qui aurait changé l'histoire |
| `?lang=fr` ou `?lang=en` | Force la langue (sinon celle mémorisée, puis celle du navigateur) |
| `?theme=dark` ou `?theme=light` | Force le thème (sinon celui mémorisé, puis celui du système) |
| `?auto=1` | Joue la révélation seule, en boucle (écran d'attente avant la session) |
| `?run=1` | Chaque page dans son état « résolu » (sert aux captures) |

Clavier : `←` `→` pages, `1`-`5` aller à (fonctionne en AZERTY sans Maj), `R` réinitialise la page
courante, `H` affiche l'indice suivant sur la page Event history, `Début` revient à l'affaire.

## La veille

1. Ouvrez la page sur la machine de projection, choisissez la langue et le thème (mode jour pour
   une salle lumineuse), vérifiez le zoom (la mise en page tient à 1280 px et à 110-125 %).
2. Appuyez sur `R` sur chaque page, ou ouvrez `#case` et appuyez sur `R` : cela efface les preuves
   épinglées et toutes les pages.
3. Copiez le dossier sur une clé USB, avec `fallback/` (captures de chaque page, EN et FR).
4. Choisissez le niveau : débutants (indices 1 à 4) ou expert (indices 5 et 6, événements de
   données, empreinte).

## Les pages

| # | Page | Min | Parcours depuis l'état par défaut | Ce qu'on dit |
|---|---|---|---|---|
| 1 | L'affaire | 1 | Lire l'histoire ; présenter les quatre suspects | « CloudTrail est actif dans tout compte. Chaque enregistrement répond à quatre questions. » |
| 2 | Event history ⭐ | 3-4 | Valeur = `DeleteBucket` → ouvrir les 3 lignes → cliquer sur `AKIAIOSFODNN7EXAMPLE` dans l'enregistrement | « Un attribut à la fois, comme la console. Quelle suppression est la nôtre ? Qui est `john`, vraiment ? » |
| 3 | Accusation | 1 | Choisir qui, la clé, l'IP → Accuser | « Un rapport d'incident dit toujours : quelle identité, quels identifiants, d'où. » |
| 4 | Révélation ⭐ | 2-3 | Étape suivante ×18, ou Lecture | Acte 1 : « La fuite, la quarantaine d'AWS en 10 secondes, un déblocage plein de bonnes intentions. » Acte 2 : « Qui suis-je, reconnaissance, élévation refusée, filet de sécurité vérifié, suppression. » |
| 5 | Leçons | 1-2 | Lire une ou deux des 11 cartes | « `AWS Internal` veut dire qu'AWS a agi. Garder la quarantaine, couper la clé. Rôles, rotation, pas de secrets dans le code, MFA Delete, ou une bucket policy qui exige la MFA ou un réseau connu pour supprimer. » |

Ce que la salle voit sur la page Event history :

| À l'écran | Dans AWS |
|---|---|
| Le tableau, un attribut de recherche + une plage de temps | CloudTrail Event history, ou `aws cloudtrail lookup-events` (un attribut par appel, 90 jours, événements de gestion) |
| Le sélecteur de Région | Event history est par Région ; les appels IAM apparaissent dans us-east-1 |
| Le panneau JSON ; les valeurs soulignées | L'enregistrement complet ; ces valeurs sont des attributs de recherche, un clic filtre dessus |
| « Plus de colonnes » | Des colonnes en plus : clé d'accès, IP source, code d'erreur |
| « Événements de données S3 (trail requis) » | Les appels au niveau des objets, journalisés seulement par un trail ou CloudTrail Lake qui sélectionne les événements de données S3 |
| L'empreinte de la clé (filtre sur Access key ID) | Ce qu'un enquêteur construit à la main : chaque IP et chaque outil depuis lesquels une clé a servi |
| 📌 Épingler | Les preuves, reprises sur la page Accusation |

## L'histoire, et la solution

Toutes les heures sont en UTC, l'affichage par défaut de la console.

- **Lundi 16 novembre, heures de bureau.** John et Maria se connectent à la console avec MFA depuis
  le bureau (`198.51.100.0/24`). John utilise aussi l'AWS CLI sous Windows avec sa clé d'accès longue
  durée `AKIAIOSFODNN7EXAMPLE`. À 14 h 06, le rôle CI supprime la pile `staging-assets`, et
  CloudFormation supprime `examplecorp-staging-assets` (**fausse piste 1** : `invokedBy:
  cloudformation.amazonaws.com`, un autre bucket, un changement prévu). À 17 h 41, Maria appelle
  `DeleteBucket` sur `examplecorp-old-logs` : `BucketNotEmpty` (**fausse piste 2** : mauvais bucket,
  et l'appel a échoué). Elle pose ensuite une règle de cycle de vie pour le vider.
- **Lundi soir, la fuite.**
  - **18:02:05**, hors CloudTrail : John pousse son script `invoice-export` dans un dépôt public,
    avec sa clé et `region = eu-west-1` dans `config.ini`.
  - **18:02:15** : `AttachUserPolicy` pose `AWSCompromisedKeyQuarantineV3` sur `john`, dans
    us-east-1. L'enregistrement nomme `john`, mais `invokedBy`, `sourceIPAddress` et `userAgent`
    disent tous `AWS Internal` : c'est AWS qui a fait l'appel. L'alerte AWS Health, l'e-mail et le
    dossier de support ne laissent aucune trace.
  - **18 h 06** : la clé de John appelle `GetCallerIdentity` depuis `203.0.113.77`, sous Kali
    Linux ; son `ListBuckets` est refusé par la quarantaine.
  - **18 h 07** : à la même minute, au bureau, le script de John est refusé lui aussi.
  - **18 h 30** : John appelle Maria. Elle liste ses politiques, en trouve une qu'elle ne connaît pas
    et la retire (`DetachUserPolicy`, console, MFA) pour le débloquer, pas pour nuire. La politique
    de quarantaine refuse `iam:DetachUserPolicy` : John n'aurait pas pu la retirer lui-même.
  - Personne ne désactive ni ne remplace la clé. À 18 h 33, le script de John refonctionne.
- **Toute la nuit.** Un rôle d'inventaire en lecture seule appelle des `Describe*` toutes les deux
  heures : l'activité nocturne seule ne prouve rien.
- **Mardi 17 novembre, de 3 h 07 à 3 h 14.** La clé longue durée de John, de retour depuis `203.0.113.77`,
  avec `aws-cli ... md/distrib#kali.2024` : `GetCallerIdentity`, `ListBuckets`,
  `ListAttachedUserPolicies` (us-east-1), `CreateUser` et `CreateAccessKey` refusés (us-east-1),
  `GetBucketVersioning`, puis `aws s3 rb --force` : `ListObjects`, deux `DeleteObjects` (1 248
  objets, événements de données) et `DeleteBucket`.
- **Mardi matin.** Maria découvre la perte ; John se connecte depuis le bureau, avec MFA, comme
  d'habitude.

**Solution :** quelqu'un d'autre, avec la clé d'accès de John `AKIAIOSFODNN7EXAMPLE`, depuis
`203.0.113.77`. L'enregistrement dit `userName: john` parce que CloudTrail journalise les
**identifiants**. Ce qui éloigne John :
- la clé était publique depuis 18 h 02, et AWS l'a signalé 10 secondes plus tard ;
- l'IP qui a supprimé le bucket a d'abord testé la clé quatre minutes après la fuite, à la minute
  où John, au bureau, se faisait refuser l'accès avec la même clé ;
- un autre système d'exploitation, pas de MFA, 3 h du matin, et des premiers appels qui demandent
  « à qui est cette clé ? ».

La réponse « John » compte comme **presque** : il a laissé fuir la clé, il est donc responsable,
mais il n'était pas au clavier. Maria n'est pas coupable non plus, mais son inattention a ouvert la
porte : elle a retiré une politique posée par `AWS Internal`, sans faire remplacer la clé.

## Parcours suggérés

| Créneau | Parcours |
|---|---|
| 5 min, débutants | 1 → 2 (indices 1 à 3, le formateur pilote) → 4 (Tout afficher) |
| 8 min, débutants | 1 → 2 (la salle dicte les filtres, indices seulement si elle bloque) → 3 → 4 (Lecture) → 5 (une carte) |
| 10 min, technique | Idem, plus les indices 5 et 6 (us-east-1 : la quarantaine et qui l'a retirée), l'interrupteur des événements de données et l'empreinte de la clé |
| Écran d'attente | `index.html?auto=1` avant le début de la session |

Minute par minute, créneau de 8 minutes :

1. **0:00 L'affaire.** Lisez le titre. Présentez chaque suspect en une phrase. Montrez les quatre
   questions.
2. **1:00 Event history.** Demandez à la salle : « Par où commence-t-on ? » Event name =
   `DeleteBucket` : trois lignes.
3. **2:00 Fausses pistes.** Ouvrez la ligne de Maria : `errorCode: BucketNotEmpty`, un autre bucket.
   Ouvrez la ligne du CI : `invokedBy: cloudformation.amazonaws.com`, `sourceIPAddress` est un nom de
   service, un autre bucket.
4. **3:00 La vraie suppression.** Ouvrez la ligne de 3 h 14. « C'est écrit `john`. Affaire classée ? »
   Montrez `accessKeyId`, `sourceIPAddress`, `userAgent`.
5. **4:00 Pivot.** Cliquez sur la clé d'accès dans l'enregistrement : l'empreinte montre deux lieux
   pour une même clé. Le bureau, sous Windows. `203.0.113.77`, sous Kali Linux, de **lundi 18 h 06**
   à mardi 3 h. « Que s'est-il passé lundi à 18 h 06 ? »
6. **5:00 Accusation.** La salle vote. Choisissez « Quelqu'un d'autre, avec la clé d'accès de John »,
   la clé, l'IP. Accusez.
7. **6:00 Révélation.** Acte 1 : arrêtez-vous sur `AttachUserPolicy` (« c'est écrit `john` ;
   lisez maintenant `sourceIPAddress` ») et sur le `DetachUserPolicy` de Maria (« pour le
   débloquer, pas pour nuire »). Acte 2 : arrêtez-vous sur `CreateUser` refusé (« le moindre
   privilège nous a sauvés ici ») et sur les événements de données (« on ne les voit qu'avec un
   trail »).
8. **7:30 Leçons.** Une carte : « `AWS Internal` » ou « Garder la quarantaine, couper la clé », puis
   le message.

Ordre de coupe si le temps manque : les leçons (dites le message à voix haute), puis l'accusation
(passez directement à la révélation), puis les fausses pistes (n'ouvrez que la ligne de 3 h 14).

## Plan B

Les dossiers `fallback/en/` et `fallback/fr/` contiennent une capture de chaque page dans son état
résolu. Pour les régénérer (Chrome, Chromium ou Edge sans interface) :

```bash
./make-fallback.sh                    # Linux, macOS, Git Bash
./make-fallback.sh --theme dark --width 1920
```

```powershell
powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1
```

## Quelle fidélité ?

| Dans l'animation | En réalité |
|---|---|
| 38 événements de gestion dans eu-west-1, 6 dans us-east-1, 3 lignes d'événements de données | Des milliers d'événements par jour dans un vrai compte ; mêmes champs, mêmes règles de recherche |
| Noms des champs et structure des enregistrements | Vérifiés dans les références « record contents » et « userIdentity » de CloudTrail (`eventVersion` 1.11 est la version actuelle ; les enregistrements S3 utilisent ici 1.10) |
| Un attribut de recherche à la fois, 90 jours, événements de gestion seulement, UTC par défaut | Comme documenté pour Event history et `LookupEvents` |
| Une liste de valeurs pour l'attribut de recherche | La console demande de saisir la valeur |
| « Plus de colonnes » ajoute clé d'accès, IP source et code d'erreur | La console permet de choisir les colonnes affichées : vérifier lesquelles en répétition |
| Appels IAM dans us-east-1 | IAM est un service global ; ses événements sont journalisés dans US East (N. Virginia) |
| `ConsoleLogin` affiché dans eu-west-1 | La Région d'un événement de connexion dépend du point de connexion utilisé |
| Une ligne `DeleteObjects` avec « ×1000 » | La documentation dit qu'une suppression multiple est journalisée comme un événement `DeleteObjects` plus un événement `DeleteObject` par objet |
| `BucketNotEmpty` pour un bucket non vide | Le code d'erreur S3 de ce cas ; son message exact n'a pas été confirmé dans la documentation |
| Les messages `AccessDenied` (`Access Denied` pour S3) et le user agent de la console S3 | Écrits au format habituel ; pas cités de la documentation |
| L'enregistrement de la quarantaine (`AttachUserPolicy`, `AWS Internal`, clé temporaire, sans MFA, sans `tlsDetails`), 10 s après le push | Recopié de l'enregistrement publié par Unit 42 après un vrai test (10 s, puis AWS Health à +12 s, l'e-mail, le dossier de support à +54 s, aucun dans CloudTrail). La doc CloudTrail dit que les appels émis par AWS affichent *en général* `AWS Internal/#`, avec un numéro |
| La politique refuse `s3:DeleteBucket`, `s3:ListAllMyBuckets`, `iam:DetachUserPolicy`, pas `sts:GetCallerIdentity` | Comme dans la politique gérée `AWSCompromisedKeyQuarantineV3` (vérifiée le 2026-12-16). AWS la met à jour : revérifier avant le cours |
| Les appels de Maria dans la console IAM montrent un user agent de navigateur | Le user agent des appels console varie selon le service : illustratif |
| Pas de validity check de GitHub dans la piste | Quand les validity checks de GitHub sont activés, GitHub appelle aussi `GetCallerIdentity` avec la clé, depuis ses propres IP, user agent `...GHAS-AWS_KEYID-validation...` ; laissé de côté pour garder la piste lisible, cité dans une leçon |
| Un user agent qui dit Kali Linux | Fixé par le client : un attaquant peut le changer. L'IP, l'heure et l'absence de MFA restent différentes |

Volontairement absents : les requêtes CloudTrail Lake et Athena, la validation d'intégrité des
fichiers de logs, les trails d'organisation, les échecs de connexion, les champs `addendum` et
`edgeDeviceDetails`. Voir les liens plus bas.

## Les questions qu'on vous posera

- **« Donc ce n'était pas John ? »** CloudTrail ne peut pas dire qui était au clavier : il
  enregistre les identifiants. Ici, la clé était publique depuis 18 h 02, et l'IP de la suppression
  l'a testée pendant que John se faisait refuser l'accès au bureau. John est responsable de la
  fuite, pas de la suppression. Dans un vrai cas, on interrogerait aussi John et on examinerait son
  portable.
- **« AWS détecte vraiment une clé fuitée en 10 secondes ? »** Pour une clé poussée dans un dépôt
  GitHub public, c'est ce qu'a mesuré Unit 42 : GitHub est partenaire d'AWS pour la détection de
  secrets. Une clé fuitée ailleurs peut passer inaperçue, et la quarantaine ne refuse que certaines
  actions : la clé reste active.
- **« Pourquoi Maria a pu la retirer, et pas John ? »** La politique de quarantaine refuse
  `iam:DetachUserPolicy` à l'utilisateur auquel elle est attachée : seul un administrateur le
  pouvait. Sa description dit « Do NOT remove this policy ».
- **« Pourquoi je ne vois pas les objets supprimés dans Event history ? »** Les appels au niveau des
  objets sont des événements de données. Event history ne les montre jamais ; seuls un trail ou un
  event data store qui les sélectionne les journalisent, et ils sont payants.
- **« L'attaquant n'aurait pas pu couper CloudTrail ? »** `StopLogging` et `DeleteTrail` sont eux-mêmes
  journalisés, et la clé de John n'avait aucun droit sur CloudTrail. En production : un trail
  d'organisation, une SCP qui refuse ces actions, des fichiers de logs dans un autre compte.
- **« Jusqu'où peut-on remonter ? »** 90 jours dans Event history. Plus avec un trail qui livre dans
  S3, ou CloudTrail Lake.
- **« Pourquoi les appels IAM sont-ils dans une autre Région ? »** IAM est global ; ses événements
  sont journalisés dans us-east-1. Une enquête vérifie toujours toutes les Régions, us-east-1
  comprise.
- **« 3 h 07, c'est vraiment 3 h du matin ? »** C'est l'heure UTC, l'affichage par défaut de la
  console : 4 h 07 à Paris en novembre.

## Pour aller plus loin

- Démos réelles qui vont avec : [quick-demo-kms-kill-switch](https://github.com/ariel-tchougang/quick-demo-kms-kill-switch)
  (le `Decrypt` refusé apparaît dans CloudTrail) et
  [quick-demo-flow-logs-knock-knock](https://github.com/ariel-tchougang/quick-demo-flow-logs-knock-knock)
  (des traces réseau au lieu de traces d'API).
- [Viewing CloudTrail events with Event history](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html)
- [CloudTrail record contents](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html)
  et [l'élément userIdentity](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-user-identity.html)
- [Logging Amazon S3 API calls with CloudTrail](https://docs.aws.amazon.com/AmazonS3/latest/userguide/cloudtrail-logging-s3-info.html)
  (événements de gestion et de données)
- [Types de résultats IAM de GuardDuty](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_finding-types-iam.html)
  (`PenTest:IAMUser/KaliLinux`)
- [Gérer les clés d'accès des utilisateurs IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html)
- [AWSCompromisedKeyQuarantineV3](https://docs.aws.amazon.com/aws-managed-policy/latest/reference/AWSCompromisedKeyQuarantineV3.html)
  (ce que refuse la quarantaine) et le test de Unit 42,
  [From Exposure to Lockdown](https://unit42.paloaltonetworks.com/detecting-exposed-aws-iam-credentials/)
- [Configurer MFA Delete](https://docs.aws.amazon.com/AmazonS3/latest/userguide/MultiFactorAuthenticationDelete.html)
  et la règle AWS Config [access-keys-rotated](https://docs.aws.amazon.com/config/latest/developerguide/access-keys-rotated.html)
- [aws:MultiFactorAuthPresent](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html#condition-keys-multifactorauthpresent)
  (pourquoi un Deny demande `BoolIfExists` : la clé est absente avec des clés d'accès longue durée) et
  [refuser l'accès selon l'IP source](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_examples_aws_deny-ip.html)

## Sous le capot

```
index.html             la page ; applique le thème avant le premier affichage
assets/events.js       le dossier : chaque enregistrement CloudTrail, construit à partir de quelques identités (sans DOM)
assets/engine.js       les règles : recherche, empreinte de clé, verdict, chronologie (sans DOM)
assets/i18n.js         tous les textes en anglais et en français, et les fonctions de texte
assets/app.js          affichage, navigation, langue, thème, clavier
assets/styles.css      thèmes jour et nuit
tests/                 node --test : enregistrements, règles de recherche, verdicts, traductions
make-fallback.sh/.ps1  captures de chaque page dans fallback/<langue>/
docs/                  captures du README (docs/fr/ pour le README français)
```

Lancer les tests (Node 18 ou plus récent, rien à installer) :

```bash
node --test
```

Des balises `<script>` classiques, pas de modules, pas de `fetch`, aucune dépendance : la page
fonctionne depuis `file://`. Les identifiants des enregistrements viennent d'un générateur à graine
fixe : chaque chargement et chaque test voient les mêmes enregistrements.

## Licence

[MIT](LICENSE)
