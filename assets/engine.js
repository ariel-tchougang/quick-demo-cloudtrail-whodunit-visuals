/* The investigation rules: Event history lookup, key fingerprints, the verdict, the reveal.
   No DOM. Works in the browser (window.ENGINE) and in Node (module.exports). */
(function (global) {
  'use strict';

  const CASE = (typeof module !== 'undefined' && module.exports) ? require('./events.js') : global.CASE;

  // Lookup attributes of CloudTrail Event history / LookupEvents (AttributeKey values).
  // The console filters on ONE attribute at a time, plus a time range.
  const ATTRIBUTES = ['EventName', 'Username', 'ResourceName', 'ResourceType', 'EventSource', 'AccessKeyId', 'ReadOnly', 'EventId'];

  // The "User name" column: the IAM user name, or the role session name.
  function userName(r) {
    const u = r.userIdentity || {};
    if (u.userName) return u.userName;
    if (u.type === 'AssumedRole' && u.arn) return u.arn.split('/').pop();
    return '';
  }

  function valueOf(e, attr) {
    const r = e.record;
    switch (attr) {
      case 'EventName': return r.eventName;
      case 'Username': return userName(r);
      case 'ResourceName': return e.res ? e.res.name : '';
      case 'ResourceType': return e.res ? e.res.type : '';
      case 'EventSource': return r.eventSource;
      case 'AccessKeyId': return (r.userIdentity && r.userIdentity.accessKeyId) || '';
      case 'ReadOnly': return String(r.readOnly);
      case 'EventId': return r.eventID;
      default: return '';
    }
  }

  // Values offered for an attribute, in the given Region (and with data events if shown).
  function valuesFor(attr, region, withData) {
    const seen = new Set();
    CASE.RECORDS.forEach(e => {
      if (e.record.awsRegion !== region || (e.data && !withData)) return;
      const v = valueOf(e, attr);
      if (v) seen.add(v);
    });
    return Array.from(seen).sort();
  }

  /* Event history lookup. q = { region, attr, value, range, data }.
     - one Region at a time; one attribute, exact value ('' = no attribute filter);
     - management events only, unless q.data (a trail that logs S3 data events);
     - newest first, like the console. */
  function lookup(q) {
    const range = CASE.RANGES[q.range] || CASE.RANGES.all;
    return CASE.RECORDS.filter(e => {
      const r = e.record;
      if (r.awsRegion !== q.region) return false;
      if (e.data && !q.data) return false;
      if (r.eventTime < range[0] || r.eventTime >= range[1]) return false;
      if (q.attr && q.value && valueOf(e, q.attr) !== q.value) return false;
      return true;
    }).slice().reverse();
  }

  const byId = id => CASE.RECORDS.find(e => e.id === id) || null;
  const byTag = tag => CASE.RECORDS.find(e => e.tag === tag) || null;

  // A user agent, in a few words: the tool and the machine.
  function uaFamily(ua) {
    if (!ua) return 'unknown';
    if (ua.indexOf('AWS Internal') === 0) return 'aws-internal';
    if (ua === 'cloudformation.amazonaws.com') return 'cloudformation';
    if (ua.indexOf('S3Console') !== -1) return 's3-console';
    if (ua.indexOf('Mozilla/') === 0) return 'browser';
    if (ua.indexOf('Boto3/') === 0) return ua.indexOf('AWS_Lambda') !== -1 ? 'boto3-lambda' : 'boto3';
    if (ua.indexOf('aws-cli/') === 0) {
      if (ua.indexOf('distrib#kali') !== -1) return 'cli-kali';
      if (ua.indexOf('os/windows') !== -1) return 'cli-windows';
      if (ua.indexOf('AWS_ECS_EC2') !== -1) return 'cli-codebuild';
      return 'cli-linux';
    }
    return 'other';
  }

  const hourOf = t => Number(t.slice(11, 13));
  const isNight = t => { const h = hourOf(t); return h >= 22 || h < 6; };

  /* Every place and tool one access key was used from, across all Regions and event types:
     the pivot that cracks the case. */
  function fingerprint(accessKeyId) {
    const groups = new Map();
    CASE.RECORDS.forEach(e => {
      const r = e.record;
      if (!r.userIdentity || r.userIdentity.accessKeyId !== accessKeyId) return;
      const ua = uaFamily(r.userAgent);
      const k = r.sourceIPAddress + '|' + ua;
      if (!groups.has(k)) groups.set(k, { ip: r.sourceIPAddress, ua, first: r.eventTime, last: r.eventTime, calls: 0, errors: 0, night: 0, regions: new Set(), names: new Set() });
      const g = groups.get(k);
      g.calls += e.count;
      if (r.errorCode) g.errors += 1;
      if (isNight(r.eventTime)) g.night += e.count;
      if (r.eventTime < g.first) g.first = r.eventTime;
      if (r.eventTime > g.last) g.last = r.eventTime;
      g.regions.add(r.awsRegion);
      g.names.add(r.eventName);
    });
    return Array.from(groups.values())
      .map(g => Object.assign(g, { regions: Array.from(g.regions).sort(), names: Array.from(g.names) }))
      .sort((a, b) => (a.first < b.first ? -1 : 1));
  }

  // --- The accusation ---------------------------------------------------------

  const SUSPECTS = ['maria', 'john', 'ci', 'monitor', 'stolen'];
  const SOLUTION = { who: 'stolen', key: CASE.JOHN_KEY, ip: '203.0.113.77' };

  const distinct = f => Array.from(new Set(CASE.RECORDS.map(f).filter(Boolean))).sort();
  const KEYS = distinct(e => e.record.userIdentity && e.record.userIdentity.accessKeyId);
  const IPS = distinct(e => e.record.sourceIPAddress);

  // Why each answer is right or wrong: codes resolved to text by the UI (i18n VERDICT).
  function judge(acc) {
    const who = acc.who === SOLUTION.who ? 'ok'
      : acc.who === 'john' ? 'almost' : (acc.who ? 'no' : 'missing');
    const key = acc.key === SOLUTION.key ? 'ok' : (acc.key ? 'no' : 'missing');
    const ip = acc.ip === SOLUTION.ip ? 'ok' : (acc.ip ? 'no' : 'missing');
    const keyWhy = !acc.key ? 'missing'
      : acc.key === SOLUTION.key ? 'ok'
        : acc.key.indexOf('ASIA') === 0 ? 'temporary' : 'other';
    const ipWhy = !acc.ip ? 'missing'
      : acc.ip === SOLUTION.ip ? 'ok'
        : acc.ip.indexOf('AWS Internal') === 0 ? 'internal'
        : acc.ip.indexOf('.amazonaws.com') !== -1 ? 'service'
          : acc.ip.indexOf('198.51.100.') === 0 ? 'office' : 'other';
    const score = [who, key, ip].filter(x => x === 'ok').length;
    return {
      solved: score === 3,
      score,
      verdict: score === 3 ? 'solved' : (score >= 2 || who === 'almost') ? 'close' : 'wrong',
      parts: {
        who: { status: who, why: 'who.' + (acc.who || 'missing') },
        key: { status: key, why: 'key.' + keyWhy },
        ip: { status: ip, why: 'ip.' + ipWhy },
      },
    };
  }

  // --- The reveal: the leak, then the attack, step by step ----------------------

  // Steps that left no CloudTrail record (only a time and a label).
  const OFF_TRAIL = {
    'leak-push': { time: CASE.LEAK.t, name: 'git push', source: 'github.com' },
  };

  const EVENING = [
    'leak-push', 'leak-quarantine', 'leak-whoami', 'leak-list-denied', 'john-denied',
    'maria-looks', 'maria-detach', 'john-unblocked',
  ];
  const TIMELINE = EVENING.concat([
    'night-whoami', 'night-list', 'night-policies', 'night-createuser', 'night-createkey',
    'night-versioning', 'night-listobjects', 'night-deleteobjects-1', 'night-deleteobjects-2', 'night-deletebucket',
  ]);

  function timeline() {
    return TIMELINE.map(tag => {
      const act = EVENING.indexOf(tag) !== -1 ? 'evening' : 'night';
      const off = OFF_TRAIL[tag];
      if (off) {
        return { tag, act, id: null, time: off.time, name: off.name, source: off.source, region: null,
          error: null, data: false, count: 1, inHistory: false, offTrail: true };
      }
      const e = byTag(tag);
      const r = e.record;
      return {
        tag,
        act,
        offTrail: false,
        id: e.id,
        time: r.eventTime,
        name: r.eventName,
        source: r.eventSource,
        region: r.awsRegion,
        error: r.errorCode || null,
        data: e.data,
        count: e.count,
        inHistory: !e.data,
      };
    });
  }

  const ENGINE = {
    ATTRIBUTES, SUSPECTS, SOLUTION, KEYS, IPS, TIMELINE,
    userName, valueOf, valuesFor, lookup, byId, byTag, uaFamily, isNight, fingerprint, judge, timeline,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
  else global.ENGINE = ENGINE;
})(typeof window !== 'undefined' ? window : globalThis);
