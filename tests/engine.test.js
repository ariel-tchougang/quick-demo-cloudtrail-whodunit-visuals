// Engine and data tests: node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const CASE = require('../assets/events.js');
const E = require('../assets/engine.js');

const q = o => Object.assign({ region: 'eu-west-1', attr: '', value: '', range: 'all', data: false }, o);
const names = list => list.map(e => e.record.eventName);

test('every record has the documented top-level fields', () => {
  const required = ['eventVersion', 'userIdentity', 'eventTime', 'eventSource', 'eventName', 'awsRegion',
    'sourceIPAddress', 'userAgent', 'requestParameters', 'responseElements', 'eventID', 'readOnly',
    'eventType', 'managementEvent', 'recipientAccountId', 'eventCategory'];
  for (const e of CASE.RECORDS) {
    for (const k of required) assert.ok(k in e.record, `${e.id} ${e.record.eventName} lacks ${k}`);
    assert.match(e.record.eventTime, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    assert.equal(e.record.managementEvent, !e.data);
    assert.equal(e.record.eventCategory, e.data ? 'Data' : 'Management');
    assert.equal(e.record.recipientAccountId, '111122223333');
  }
});

test('records are sorted, IDs unique, deterministic between loads', () => {
  const times = CASE.RECORDS.map(e => e.record.eventTime);
  assert.deepStrictEqual(times, times.slice().sort());
  const ids = CASE.RECORDS.map(e => e.record.eventID);
  assert.equal(new Set(ids).size, ids.length);
  delete require.cache[require.resolve('../assets/events.js')];
  const again = require('../assets/events.js');
  assert.deepStrictEqual(again.RECORDS.map(e => e.record.eventID), ids);
});

test('access key IDs and principal IDs have the AWS shapes', () => {
  for (const e of CASE.RECORDS) {
    const u = e.record.userIdentity;
    if (u.accessKeyId) assert.match(u.accessKeyId, /^(AKIA|ASIA)[A-Z2-7]{16}$/, u.accessKeyId);
    if (u.type === 'IAMUser') assert.match(u.principalId, /^AIDA[A-Z0-9]{17}$/);
    if (u.type === 'AssumedRole') assert.match(u.principalId, /^AROA[A-Z0-9]{17}:/);
  }
});

test('long-term key calls carry no session context; console calls show MFA, AWS\'s own call does not', () => {
  for (const e of CASE.RECORDS) {
    const u = e.record.userIdentity;
    if (u.accessKeyId && u.accessKeyId.startsWith('AKIA')) assert.ok(!u.sessionContext, e.id);
    if (u.type === 'IAMUser' && u.accessKeyId && u.accessKeyId.startsWith('ASIA')) {
      assert.equal(u.sessionContext.attributes.mfaAuthenticated, u.invokedBy === 'AWS Internal' ? 'false' : 'true', e.id);
    }
  }
});

test('the quarantine record has the shape Unit 42 published: it names john, but AWS made it', () => {
  const q = E.byTag('leak-quarantine').record;
  assert.equal(q.eventName, 'AttachUserPolicy');
  assert.equal(q.awsRegion, 'us-east-1');
  assert.equal(q.userIdentity.userName, 'john');
  assert.equal(q.userIdentity.invokedBy, 'AWS Internal');
  assert.equal(q.sourceIPAddress, 'AWS Internal');
  assert.equal(q.userAgent, 'AWS Internal');
  assert.equal(q.requestParameters.policyArn, 'arn:aws:iam::aws:policy/AWSCompromisedKeyQuarantineV3');
  assert.ok(!('tlsDetails' in q), 'no TLS details when AWS calls on the user\'s behalf');
  assert.equal(E.uaFamily(q.userAgent), 'aws-internal');
  const leak = new Date(CASE.LEAK.t).getTime();
  assert.equal((new Date(q.eventTime).getTime() - leak) / 1000, 10, '10 s after the push, as Unit 42 measured');
});

test('Maria removes the quarantine from the office, with MFA; nobody ever touches the key', () => {
  const d = E.byTag('maria-detach').record;
  assert.equal(d.eventName, 'DetachUserPolicy');
  assert.equal(d.userIdentity.userName, 'maria');
  assert.equal(d.sourceIPAddress, '198.51.100.24');
  assert.equal(d.userIdentity.sessionContext.attributes.mfaAuthenticated, 'true');
  assert.equal(d.requestParameters.userName, 'john');
  const names = CASE.RECORDS.filter(e => !e.record.errorCode).map(e => e.record.eventName);
  for (const n of ['UpdateAccessKey', 'DeleteAccessKey', 'CreateAccessKey']) assert.ok(!names.includes(n), n);
  assert.ok(E.byTag('maria-detach').record.eventTime < E.byTag('night-whoami').record.eventTime);
});

test('same key, two places, the same minute: the visitor tests it while John is denied', () => {
  const v = E.byTag('leak-whoami').record;
  const j = E.byTag('john-denied').record;
  assert.equal(v.userIdentity.accessKeyId, CASE.JOHN_KEY);
  assert.equal(j.userIdentity.accessKeyId, CASE.JOHN_KEY);
  assert.notEqual(v.sourceIPAddress, j.sourceIPAddress);
  assert.ok(Math.abs(new Date(v.eventTime) - new Date(j.eventTime)) < 60000);
  assert.ok(!v.errorCode, 'GetCallerIdentity is not in the quarantine policy');
  assert.equal(j.errorCode, 'AccessDenied');
  assert.equal(E.byTag('leak-list-denied').record.errorCode, 'AccessDenied');
  assert.equal(E.byTag('leak-whoami').record.sourceIPAddress, E.byTag('night-deletebucket').record.sourceIPAddress);
});

test('Event history: management events only, one Region, newest first', () => {
  const all = E.lookup(q({}));
  assert.ok(all.every(e => !e.data && e.record.awsRegion === 'eu-west-1'));
  assert.ok(all[0].record.eventTime > all[all.length - 1].record.eventTime);
  assert.ok(!names(all).includes('DeleteObjects'));
  assert.ok(!names(all).includes('CreateUser'), 'IAM calls live in us-east-1');
  const east = E.lookup(q({ region: 'us-east-1' }));
  assert.deepStrictEqual(names(east).sort(), ['AttachUserPolicy', 'CreateAccessKey', 'CreateUser', 'DetachUserPolicy',
    'ListAttachedUserPolicies', 'ListAttachedUserPolicies']);
});

test('data events appear only when a trail logs them', () => {
  const withData = E.lookup(q({ data: true, attr: 'EventName', value: 'DeleteObjects' }));
  assert.equal(withData.length, 2);
  assert.equal(withData.reduce((n, e) => n + e.count, 0), 1248);
  assert.equal(E.lookup(q({ attr: 'EventName', value: 'DeleteObjects' })).length, 0);
});

test('filter EventName = DeleteBucket gives the victim, the red herring and the CI change', () => {
  const r = E.lookup(q({ attr: 'EventName', value: 'DeleteBucket' }));
  assert.deepStrictEqual(r.map(e => e.tag), ['night-deletebucket', 'maria-delete', 'ci-delete']);
  assert.equal(r[1].record.errorCode, 'BucketNotEmpty');
  assert.equal(r[2].record.userIdentity.invokedBy, 'cloudformation.amazonaws.com');
  assert.equal(E.userName(r[0].record), 'john');
});

test('user name column: IAM user name or role session name', () => {
  const ci = CASE.RECORDS.find(e => e.tag === 'ci-delete');
  assert.match(E.userName(ci.record), /^AWSCodeBuild-/);
  const vals = E.valuesFor('Username', 'eu-west-1', false);
  assert.ok(vals.includes('maria') && vals.includes('john') && vals.includes('inventory-collector'));
});

test('time ranges', () => {
  const night = E.lookup(q({ range: 'night' }));
  assert.ok(night.length > 0);
  assert.ok(night.every(e => e.record.eventTime >= '2026-11-16T20:00:00Z' && e.record.eventTime < '2026-11-17T07:00:00Z'));
  assert.ok(names(night).includes('DeleteBucket'));
  assert.ok(names(night).includes('DescribeInstances'), 'the night is busy with harmless monitoring too');
});

test('the key fingerprint splits John\'s key into two places', () => {
  const f = E.fingerprint(CASE.JOHN_KEY);
  assert.equal(f.length, 2);
  assert.deepStrictEqual(f.map(g => [g.ip, g.ua]), [['198.51.100.31', 'cli-windows'], ['203.0.113.77', 'cli-kali']]);
  assert.equal(f[0].night, 0);
  assert.equal(f[0].errors, 1, 'John denied once, by the quarantine');
  assert.equal(f[1].first, '2026-11-16T18:06:41Z', 'the visitor first shows up four minutes after the leak');
  assert.ok(f[1].night > 1000, 'counts every deleted object of the data events');
  assert.equal(f[1].errors, 3);
  assert.deepStrictEqual(f[1].regions, ['eu-west-1', 'us-east-1']);
});

test('user agents', () => {
  assert.equal(E.uaFamily('aws-cli/2.15.30 ua/2.0 os/linux#6.6.9 md/distrib#kali.2024'), 'cli-kali');
  assert.equal(E.uaFamily('cloudformation.amazonaws.com'), 'cloudformation');
  assert.equal(E.uaFamily('[S3Console/0.4, aws-internal/3]'), 's3-console');
});

test('verdicts', () => {
  const ok = E.judge({ who: 'stolen', key: CASE.JOHN_KEY, ip: '203.0.113.77' });
  assert.equal(ok.verdict, 'solved');
  const john = E.judge({ who: 'john', key: CASE.JOHN_KEY, ip: '203.0.113.77' });
  assert.equal(john.verdict, 'close');
  assert.equal(john.parts.who.status, 'almost');
  const maria = E.judge({ who: 'maria', key: 'ASIAQNZGKIQY7EXAMPLE', ip: '198.51.100.24' });
  assert.equal(maria.verdict, 'wrong');
  assert.equal(maria.parts.key.why, 'key.temporary');
  assert.equal(maria.parts.ip.why, 'ip.office');
  assert.equal(E.judge({ who: 'ci', key: '', ip: 'cloudformation.amazonaws.com' }).parts.ip.why, 'ip.service');
  assert.equal(E.judge({ who: 'maria', key: 'ASIAQRNTNE5Z7EXAMPLE', ip: 'AWS Internal' }).parts.ip.why, 'ip.internal');
  assert.equal(E.judge({}).parts.who.why, 'who.missing');
});

test('the answer options contain the solution', () => {
  assert.ok(E.KEYS.includes(E.SOLUTION.key));
  assert.ok(E.IPS.includes(E.SOLUTION.ip));
  assert.ok(E.SUSPECTS.includes(E.SOLUTION.who));
});

test('timeline: the leak, then the attack, in order; data events and the push flagged', () => {
  const t = E.timeline();
  assert.equal(t.length, E.TIMELINE.length);
  assert.deepStrictEqual(t.map(s => s.time), t.map(s => s.time).slice().sort());
  assert.equal(t[0].name, 'git push');
  assert.ok(t[0].offTrail && !t[0].inHistory);
  assert.equal(t[t.length - 1].name, 'DeleteBucket');
  assert.deepStrictEqual(t.filter(s => s.data).map(s => s.name), ['ListObjects', 'DeleteObjects', 'DeleteObjects']);
  assert.equal(t.filter(s => s.error).length, 4);
  assert.deepStrictEqual(Array.from(new Set(t.map(s => s.act))), ['evening', 'night']);
});
