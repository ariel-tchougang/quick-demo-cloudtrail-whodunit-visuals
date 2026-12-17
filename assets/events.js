/* The case file: every CloudTrail record of the story, built from a few identities.
   No DOM. Works in the browser (window.CASE) and in Node (module.exports).
   Values come from the AWS documentation examples: account 111122223333, access key
   AKIAIOSFODNN7EXAMPLE, IP addresses from the documentation ranges (RFC 5737). */
(function (global) {
  'use strict';

  const ACCOUNT = '111122223333';
  const HOME = 'eu-west-1';
  const VICTIM = 'examplecorp-prod-invoices';

  // Deterministic IDs (mulberry32), so every replay and every test sees the same records.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = rng(20261117);
  const hex = (n, upper) => {
    let s = '';
    for (let i = 0; i < n; i++) s += Math.floor(rand() * 16).toString(16);
    return upper ? s.toUpperCase() : s;
  };
  const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
  const b64 = n => {
    const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let s = '';
    for (let i = 0; i < n; i++) s += c[Math.floor(rand() * 64)];
    return s;
  };

  // --- Who: identities, where they call from, with what -----------------------

  const EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';
  const S3_CONSOLE = '[S3Console/0.4, aws-internal/3 aws-sdk-java/1.12.750 Linux/5.10.227-219.884.amzn2int.x86_64 OpenJDK_64-Bit_Server_VM/25.432-b06 java/1.8.0_432 vendor/Oracle_Corporation cfg/retry-mode/standard]';
  const cliWin = cmd => `aws-cli/2.22.1 md/awscrt#0.22.0 ua/2.0 os/windows#10 md/arch#amd64 lang/python#3.12.6 md/pyimpl#CPython cfg/retry-mode#standard md/installer#exe md/prompt#off md/command#${cmd}`;
  const cliKali = cmd => `aws-cli/2.15.30 md/awscrt#0.19.19 ua/2.0 os/linux#6.6.9-amd64 md/arch#x86_64 lang/python#3.11.8 md/pyimpl#CPython cfg/retry-mode#standard md/installer#source md/distrib#kali.2024 md/prompt#off md/command#${cmd}`;
  const cliCodeBuild = cmd => `aws-cli/2.17.40 md/awscrt#0.21.2 ua/2.0 os/linux#5.10.226-214.880.amzn2.x86_64 md/arch#x86_64 lang/python#3.11.9 md/pyimpl#CPython exec-env/AWS_ECS_EC2 cfg/retry-mode#standard md/installer#exe md/distrib#amzn.2 md/prompt#off md/command#${cmd}`;
  const BOTO = 'Boto3/1.35.20 md/Botocore#1.35.20 ua/2.0 os/linux#5.10.226-214.880.amzn2.x86_64 md/arch#x86_64 lang/python#3.12.5 md/pyimpl#CPython exec-env/AWS_Lambda_python3.12 cfg/retry-mode#standard Botocore/1.35.20';

  const iamUser = (name, principalId, accessKeyId, session) => {
    const u = { type: 'IAMUser', principalId, arn: `arn:aws:iam::${ACCOUNT}:user/${name}`, accountId: ACCOUNT };
    if (accessKeyId) u.accessKeyId = accessKeyId;
    u.userName = name;
    if (session) u.sessionContext = { attributes: { creationDate: session, mfaAuthenticated: 'true' } };
    return u;
  };
  const role = (name, roleId, sessionName, accessKeyId, created) => ({
    type: 'AssumedRole',
    principalId: `${roleId}:${sessionName}`,
    arn: `arn:aws:sts::${ACCOUNT}:assumed-role/${name}/${sessionName}`,
    accountId: ACCOUNT,
    accessKeyId,
    sessionContext: {
      sessionIssuer: { type: 'Role', principalId: roleId, arn: `arn:aws:iam::${ACCOUNT}:role/${name}`, accountId: ACCOUNT, userName: name },
      attributes: { creationDate: created, mfaAuthenticated: 'false' },
    },
  });

  const MARIA_ID = 'AIDACKCEVSQ6C2EXAMPLE';
  const JOHN_ID = 'AIDAJQABLZS4A3EXAMPLE';
  const JOHN_KEY = 'AKIAIOSFODNN7EXAMPLE';
  const CI_SESSION = 'AWSCodeBuild-6f1e2a7c-3b4d-4c5e-9f80-1a2b3c4d5e6f';
  const QUARANTINE = 'arn:aws:iam::aws:policy/AWSCompromisedKeyQuarantineV3';

  /* AWS itself, quarantining an exposed key. Shape taken from a real record published by
     Unit 42 ("From Exposure to Lockdown", 2026): userIdentity names the exposed IAM user,
     with a temporary key and no MFA, but invokedBy, sourceIPAddress and userAgent all say
     "AWS Internal". The CloudTrail docs: "For events originated by AWS, this field is
     usually AWS Internal/#". No tlsDetails: AWS made the call on the user's behalf. */
  const awsInternal = {
    type: 'IAMUser', principalId: JOHN_ID, arn: `arn:aws:iam::${ACCOUNT}:user/john`, accountId: ACCOUNT,
    accessKeyId: 'ASIAQRNTNE5Z7EXAMPLE', userName: 'john',
    sessionContext: { attributes: { creationDate: '2026-11-16T18:02:15Z', mfaAuthenticated: 'false' } },
  };

  // Each "actor" is one identity + one place + one tool. Several actors can share an identity:
  // that is the whole story (john-cli and night share John's access key).
  const ACTORS = {
    'maria-d1': { suspect: 'maria', ip: '198.51.100.24', ua: S3_CONSOLE, id: iamUser('maria', MARIA_ID, 'ASIAQNZGKIQY7EXAMPLE', '2026-11-16T08:58:03Z') },
    'maria-d2': { suspect: 'maria', ip: '198.51.100.24', ua: S3_CONSOLE, id: iamUser('maria', MARIA_ID, 'ASIAMRQ4WZ5T7EXAMPLE', '2026-11-17T08:47:15Z') },
    'john-console': { suspect: 'john', ip: '198.51.100.31', ua: S3_CONSOLE, id: iamUser('john', JOHN_ID, 'ASIAJQHNCQNS7EXAMPLE', '2026-11-16T08:52:40Z') },
    'john-cli': { suspect: 'john', ip: '198.51.100.31', ua: cliWin, id: iamUser('john', JOHN_ID, JOHN_KEY) },
    night: { suspect: 'stolen', ip: '203.0.113.77', ua: cliKali, id: iamUser('john', JOHN_ID, JOHN_KEY) },
    ci: { suspect: 'ci', ip: '192.0.2.10', ua: cliCodeBuild, id: role('ci-deploy', 'AROAC5DPLQYB2XEXAMPLE', CI_SESSION, 'ASIAC5DPLQYB7EXAMPLE', '2026-11-16T14:02:11Z') },
    'ci-cfn': { suspect: 'ci', ip: 'cloudformation.amazonaws.com', ua: 'cloudformation.amazonaws.com', invokedBy: 'cloudformation.amazonaws.com', id: role('ci-deploy', 'AROAC5DPLQYB2XEXAMPLE', CI_SESSION, 'ASIAC5DPLQYB7EXAMPLE', '2026-11-16T14:02:11Z') },
    // Maria in the IAM console (same console session as her S3 work). The console's exact
    // user agent varies by service: illustrative here.
    'maria-iam': { suspect: 'maria', ip: '198.51.100.24', ua: EDGE, id: iamUser('maria', MARIA_ID, 'ASIAQNZGKIQY7EXAMPLE', '2026-11-16T08:58:03Z') },
    quarantine: { suspect: 'aws', ip: 'AWS Internal', ua: 'AWS Internal', invokedBy: 'AWS Internal', internal: true, id: awsInternal },
    monitor: { suspect: 'monitor', ip: '192.0.2.44', ua: BOTO, id: role('monitoring-readonly', 'AROAMN2TRWQX5ZEXAMPLE', 'inventory-collector', 'ASIAMN2TRWQX7EXAMPLE', '2026-11-16T00:00:04Z') },
  };

  // Sign-in events carry no access key and no session context.
  const signIn = (name, principalId) => ({ type: 'IAMUser', principalId, arn: `arn:aws:iam::${ACCOUNT}:user/${name}`, accountId: ACCOUNT, userName: name });

  // --- Record builder ---------------------------------------------------------

  const TLS = host => ({ tlsVersion: 'TLSv1.3', cipherSuite: 'TLS_AES_128_GCM_SHA256', clientProvidedHostHeader: host });
  const s3Extra = () => ({
    SignatureVersion: 'SigV4', CipherSuite: 'TLS_AES_128_GCM_SHA256', bytesTransferredIn: 0,
    AuthenticationMethod: 'AuthHeader', 'x-amz-id-2': b64(76), bytesTransferredOut: 0,
  });
  const HOSTS = {
    's3.amazonaws.com': (r, b) => (b ? `${b}.s3.${r}.amazonaws.com` : `s3.${r}.amazonaws.com`),
    'iam.amazonaws.com': () => 'iam.amazonaws.com',
    'sts.amazonaws.com': r => `sts.${r}.amazonaws.com`,
    'ec2.amazonaws.com': r => `ec2.${r}.amazonaws.com`,
    'cloudformation.amazonaws.com': r => `cloudformation.${r}.amazonaws.com`,
    'rds.amazonaws.com': r => `rds.${r}.amazonaws.com`,
  };
  // Event history columns: resource type and name, as the console shows them.
  const resOf = (type, name) => ({ type, name });

  const RECORDS = [];
  let seq = 0;

  function call(spec) {
    const a = ACTORS[spec.actor];
    const region = spec.region || HOME;
    const source = spec.source;
    const bucket = spec.bucket;
    const s3 = source === 's3.amazonaws.com';
    const userIdentity = JSON.parse(JSON.stringify(a.id));
    if (a.invokedBy) userIdentity.invokedBy = a.invokedBy;
    const host = HOSTS[source](region, bucket);
    const r = {
      eventVersion: s3 ? '1.10' : '1.11',
      userIdentity,
      eventTime: spec.t,
      eventSource: source,
      eventName: spec.name,
      awsRegion: region,
      sourceIPAddress: a.ip,
      userAgent: typeof a.ua === 'function' ? a.ua(spec.cmd || 'unknown') : a.ua,
    };
    if (spec.error) { r.errorCode = spec.error[0]; r.errorMessage = spec.error[1]; }
    r.requestParameters = spec.params === undefined ? null : spec.params;
    r.responseElements = spec.response === undefined ? null : spec.response;
    if (s3) r.additionalEventData = s3Extra();
    r.requestID = s3 ? hex(16, true) : uuid();
    r.eventID = uuid();
    r.readOnly = !!spec.readOnly;
    if (s3 && bucket) {
      r.resources = spec.data
        ? [{ type: 'AWS::S3::Object', ARNPrefix: `arn:aws:s3:::${bucket}/` }, { accountId: ACCOUNT, type: 'AWS::S3::Bucket', ARN: `arn:aws:s3:::${bucket}` }]
        : [{ accountId: ACCOUNT, type: 'AWS::S3::Bucket', ARN: `arn:aws:s3:::${bucket}` }];
    }
    r.eventType = 'AwsApiCall';
    r.managementEvent = !spec.data;
    r.recipientAccountId = ACCOUNT;
    if (a.invokedBy && !a.internal) r.sharedEventID = uuid();
    r.eventCategory = spec.data ? 'Data' : 'Management';
    if (a.ip !== 'cloudformation.amazonaws.com' && !a.internal) r.tlsDetails = TLS(host);
    push(spec, a, r);
  }

  function login(spec) {
    const who = spec.who;
    const r = {
      eventVersion: '1.11',
      userIdentity: signIn(who, who === 'maria' ? MARIA_ID : JOHN_ID),
      eventTime: spec.t,
      eventSource: 'signin.amazonaws.com',
      eventName: 'ConsoleLogin',
      awsRegion: HOME,
      sourceIPAddress: who === 'maria' ? '198.51.100.24' : '198.51.100.31',
      userAgent: EDGE,
      requestParameters: null,
      responseElements: { ConsoleLogin: 'Success' },
      additionalEventData: {
        LoginTo: `https://${HOME}.console.aws.amazon.com/console/home?region=${HOME}`,
        MobileVersion: 'No',
        MFAIdentifier: `arn:aws:iam::${ACCOUNT}:mfa/${who}`,
        MFAUsed: 'Yes',
      },
      eventID: uuid(),
      readOnly: false,
      eventType: 'AwsConsoleSignIn',
      managementEvent: true,
      recipientAccountId: ACCOUNT,
      eventCategory: 'Management',
      tlsDetails: TLS(`${HOME}.signin.aws.amazon.com`),
    };
    push(Object.assign({ res: null }, spec), { suspect: who }, r);
  }

  function push(spec, actor, record) {
    seq += 1;
    RECORDS.push({
      id: 'e' + String(seq).padStart(2, '0'),
      tag: spec.tag || null,
      suspect: actor.suspect,
      data: !!spec.data,
      count: spec.count || 1,
      res: spec.res === undefined ? null : spec.res,
      record,
    });
  }

  // --- The story --------------------------------------------------------------

  const bucketRes = b => resOf('AWS::S3::Bucket', b);
  const s3call = (t, actor, name, bucket, extra) => call(Object.assign({
    t, actor, source: 's3.amazonaws.com', name, bucket,
    params: bucket ? { bucketName: bucket, Host: HOSTS['s3.amazonaws.com'](HOME, bucket) } : { Host: HOSTS['s3.amazonaws.com'](HOME) },
    res: bucket ? bucketRes(bucket) : null,
  }, extra || {}));
  const describe = (t, name, source, cmd) => call({ t, actor: 'monitor', source, name, readOnly: true, cmd,
    params: name === 'DescribeDBInstances' ? null : (name === 'DescribeInstances' ? { instancesSet: {}, filterSet: {} } : null) });

  // Monday 16 November, day shift.
  describe('2026-11-16T00:00:09Z', 'DescribeInstances', 'ec2.amazonaws.com');
  describe('2026-11-16T02:00:08Z', 'DescribeDBInstances', 'rds.amazonaws.com');
  describe('2026-11-16T04:00:11Z', 'DescribeInstances', 'ec2.amazonaws.com');
  describe('2026-11-16T06:00:07Z', 'DescribeDBInstances', 'rds.amazonaws.com');
  describe('2026-11-16T08:00:10Z', 'DescribeInstances', 'ec2.amazonaws.com');
  login({ t: '2026-11-16T08:52:40Z', who: 'john' });
  login({ t: '2026-11-16T08:58:03Z', who: 'maria' });
  s3call('2026-11-16T09:15:22Z', 'john-cli', 'ListBuckets', null, { readOnly: true, cmd: 's3.ls' });
  s3call('2026-11-16T09:15:23Z', 'john-cli', 'GetBucketLocation', VICTIM, { readOnly: true, cmd: 's3.ls', params: { bucketName: VICTIM, Host: HOSTS['s3.amazonaws.com'](HOME, VICTIM), location: '' } });
  describe('2026-11-16T10:00:09Z', 'DescribeDBInstances', 'rds.amazonaws.com');
  call({ t: '2026-11-16T11:20:47Z', actor: 'john-cli', source: 'ec2.amazonaws.com', name: 'DescribeInstances', readOnly: true, cmd: 'ec2.describe-instances', params: { instancesSet: {}, filterSet: {} } });
  describe('2026-11-16T12:00:12Z', 'DescribeInstances', 'ec2.amazonaws.com');
  call({ t: '2026-11-16T14:05:56Z', actor: 'ci', source: 'cloudformation.amazonaws.com', name: 'DeleteStack', cmd: 'cloudformation.delete-stack',
    params: { stackName: 'staging-assets' }, res: resOf('AWS::CloudFormation::Stack', 'staging-assets'), tag: 'ci-stack' });
  s3call('2026-11-16T14:06:31Z', 'ci-cfn', 'DeleteBucket', 'examplecorp-staging-assets', { tag: 'ci-delete' });
  describe('2026-11-16T14:00:05Z', 'DescribeDBInstances', 'rds.amazonaws.com');
  describe('2026-11-16T16:00:10Z', 'DescribeInstances', 'ec2.amazonaws.com');
  s3call('2026-11-16T17:41:09Z', 'maria-d1', 'DeleteBucket', 'examplecorp-old-logs', {
    error: ['BucketNotEmpty', 'The bucket you tried to delete is not empty'], tag: 'maria-delete' });
  s3call('2026-11-16T17:44:52Z', 'maria-d1', 'PutBucketLifecycle', 'examplecorp-old-logs', {
    params: { bucketName: 'examplecorp-old-logs', Host: HOSTS['s3.amazonaws.com'](HOME, 'examplecorp-old-logs'), lifecycle: '',
      LifecycleConfiguration: { Rule: { ID: 'expire-everything', Status: 'Enabled', Filter: '', Expiration: { Days: 1 } } } },
    tag: 'maria-lifecycle' });
  s3call('2026-11-16T17:52:30Z', 'john-console', 'PutBucketTagging', VICTIM, {
    params: { bucketName: VICTIM, Host: HOSTS['s3.amazonaws.com'](HOME, VICTIM), tagging: '',
      Tagging: { TagSet: { Tag: [{ Key: 'cost-center', Value: 'finance' }] } } } });
  describe('2026-11-16T18:00:06Z', 'DescribeDBInstances', 'rds.amazonaws.com');

  /* Monday evening: the leak. At 18:02:05 John pushes his export script, key included, to a
     public GitHub repository (outside CloudTrail). AWS quarantines the key 10 seconds later
     (Unit 42 measured 10 s); the AWS Health alert, the email and the support case leave no
     CloudTrail record. */
  call({ t: '2026-11-16T18:02:15Z', actor: 'quarantine', region: 'us-east-1', source: 'iam.amazonaws.com', name: 'AttachUserPolicy',
    params: { userName: 'john', policyArn: QUARANTINE }, res: resOf('AWS::IAM::Policy', QUARANTINE), tag: 'leak-quarantine' });
  // Four minutes later, someone tests the key: GetCallerIdentity is not in the quarantine
  // policy, ListBuckets (s3:ListAllMyBuckets) is.
  call({ t: '2026-11-16T18:06:41Z', actor: 'night', source: 'sts.amazonaws.com', name: 'GetCallerIdentity', readOnly: true, cmd: 'sts.get-caller-identity', tag: 'leak-whoami' });
  s3call('2026-11-16T18:06:58Z', 'night', 'ListBuckets', null, { readOnly: true, cmd: 's3.ls', error: ['AccessDenied', 'Access Denied'], tag: 'leak-list-denied' });
  // The same minute, the same key, at the office: John's script is denied too.
  s3call('2026-11-16T18:07:02Z', 'john-cli', 'ListBuckets', null, { readOnly: true, cmd: 's3.ls', error: ['AccessDenied', 'Access Denied'], tag: 'john-denied' });
  // John calls Maria. She looks at his policies, sees one she does not know, and removes it
  // to unblock him. Nobody deactivates or replaces the key.
  call({ t: '2026-11-16T18:30:20Z', actor: 'maria-iam', region: 'us-east-1', source: 'iam.amazonaws.com', name: 'ListAttachedUserPolicies', readOnly: true,
    params: { userName: 'john' }, res: resOf('AWS::IAM::User', 'john'), tag: 'maria-looks' });
  call({ t: '2026-11-16T18:31:12Z', actor: 'maria-iam', region: 'us-east-1', source: 'iam.amazonaws.com', name: 'DetachUserPolicy',
    params: { userName: 'john', policyArn: QUARANTINE }, res: resOf('AWS::IAM::Policy', QUARANTINE), tag: 'maria-detach' });
  s3call('2026-11-16T18:33:40Z', 'john-cli', 'ListBuckets', null, { readOnly: true, cmd: 's3.ls', tag: 'john-unblocked' });
  describe('2026-11-16T20:00:11Z', 'DescribeInstances', 'ec2.amazonaws.com');
  describe('2026-11-16T22:00:09Z', 'DescribeDBInstances', 'rds.amazonaws.com');
  describe('2026-11-17T00:00:08Z', 'DescribeInstances', 'ec2.amazonaws.com');
  describe('2026-11-17T02:00:10Z', 'DescribeDBInstances', 'rds.amazonaws.com');

  // Tuesday 17 November, 03:07 UTC: John's long-term key, somewhere else.
  call({ t: '2026-11-17T03:07:12Z', actor: 'night', source: 'sts.amazonaws.com', name: 'GetCallerIdentity', readOnly: true, cmd: 'sts.get-caller-identity', tag: 'night-whoami' });
  s3call('2026-11-17T03:07:40Z', 'night', 'ListBuckets', null, { readOnly: true, cmd: 's3.ls', tag: 'night-list' });
  call({ t: '2026-11-17T03:08:05Z', actor: 'night', region: 'us-east-1', source: 'iam.amazonaws.com', name: 'ListAttachedUserPolicies', readOnly: true,
    cmd: 'iam.list-attached-user-policies', params: { userName: 'john' }, res: resOf('AWS::IAM::User', 'john'), tag: 'night-policies' });
  call({ t: '2026-11-17T03:09:31Z', actor: 'night', region: 'us-east-1', source: 'iam.amazonaws.com', name: 'CreateUser', cmd: 'iam.create-user',
    params: { userName: 'backup-svc' }, res: resOf('AWS::IAM::User', 'backup-svc'), tag: 'night-createuser',
    error: ['AccessDenied', `User: arn:aws:iam::${ACCOUNT}:user/john is not authorized to perform: iam:CreateUser on resource: arn:aws:iam::${ACCOUNT}:user/backup-svc because no identity-based policy allows the iam:CreateUser action`] });
  call({ t: '2026-11-17T03:09:50Z', actor: 'night', region: 'us-east-1', source: 'iam.amazonaws.com', name: 'CreateAccessKey', cmd: 'iam.create-access-key',
    params: { userName: 'maria' }, res: resOf('AWS::IAM::User', 'maria'), tag: 'night-createkey',
    error: ['AccessDenied', `User: arn:aws:iam::${ACCOUNT}:user/john is not authorized to perform: iam:CreateAccessKey on resource: user maria because no identity-based policy allows the iam:CreateAccessKey action`] });
  s3call('2026-11-17T03:11:02Z', 'night', 'GetBucketVersioning', VICTIM, { readOnly: true, cmd: 's3api.get-bucket-versioning', tag: 'night-versioning',
    params: { bucketName: VICTIM, Host: HOSTS['s3.amazonaws.com'](HOME, VICTIM), versioning: '' } });
  // aws s3 rb --force: lists and deletes the objects (data events), then deletes the bucket.
  s3call('2026-11-17T03:12:20Z', 'night', 'ListObjects', VICTIM, { readOnly: true, data: true, cmd: 's3.rb', tag: 'night-listobjects', count: 2,
    params: { bucketName: VICTIM, Host: HOSTS['s3.amazonaws.com'](HOME, VICTIM), 'list-type': '2', prefix: '', 'encoding-type': 'url' } });
  s3call('2026-11-17T03:12:21Z', 'night', 'DeleteObjects', VICTIM, { data: true, cmd: 's3.rb', tag: 'night-deleteobjects-1', count: 1000,
    params: { bucketName: VICTIM, Host: HOSTS['s3.amazonaws.com'](HOME, VICTIM), delete: '' } });
  s3call('2026-11-17T03:14:47Z', 'night', 'DeleteObjects', VICTIM, { data: true, cmd: 's3.rb', tag: 'night-deleteobjects-2', count: 248,
    params: { bucketName: VICTIM, Host: HOSTS['s3.amazonaws.com'](HOME, VICTIM), delete: '' } });
  s3call('2026-11-17T03:14:58Z', 'night', 'DeleteBucket', VICTIM, { cmd: 's3.rb', tag: 'night-deletebucket' });
  describe('2026-11-17T04:00:07Z', 'DescribeInstances', 'ec2.amazonaws.com');
  describe('2026-11-17T06:00:12Z', 'DescribeDBInstances', 'rds.amazonaws.com');
  describe('2026-11-17T08:00:09Z', 'DescribeInstances', 'ec2.amazonaws.com');

  // Tuesday morning: the office wakes up.
  login({ t: '2026-11-17T08:47:15Z', who: 'maria' });
  s3call('2026-11-17T08:49:02Z', 'maria-d2', 'ListBuckets', null, { readOnly: true, tag: 'maria-discovers' });
  login({ t: '2026-11-17T09:01:38Z', who: 'john' });

  RECORDS.sort((x, y) => (x.record.eventTime < y.record.eventTime ? -1 : x.record.eventTime > y.record.eventTime ? 1 : 0));

  const CASE = {
    ACCOUNT, HOME, VICTIM, JOHN_KEY, QUARANTINE,
    // Outside CloudTrail: the push that leaked the key.
    LEAK: { t: '2026-11-16T18:02:05Z', repo: 'invoice-export', file: 'config.ini' },
    REGIONS: [HOME, 'us-east-1'],
    RECORDS,
    // Time ranges offered in the filter bar (UTC, inclusive start, exclusive end).
    RANGES: {
      all: ['2026-11-16T00:00:00Z', '2026-11-18T00:00:00Z'],
      monday: ['2026-11-16T00:00:00Z', '2026-11-16T20:00:00Z'],
      night: ['2026-11-16T20:00:00Z', '2026-11-17T07:00:00Z'],
      tuesday: ['2026-11-17T07:00:00Z', '2026-11-18T00:00:00Z'],
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CASE;
  else global.CASE = CASE;
})(typeof window !== 'undefined' ? window : globalThis);
