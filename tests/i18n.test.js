// Every text exists in both languages, and every code the engine produces has a text.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const I = require('../assets/i18n.js');
const E = require('../assets/engine.js');
const CASE = require('../assets/events.js');

function walk(x, path, out) {
  if (Array.isArray(x)) x.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  else if (x && typeof x === 'object') {
    if ('en' in x || 'fr' in x) out.push([path, x]);
    Object.keys(x).forEach(k => { if (k !== 'en' && k !== 'fr') walk(x[k], `${path}.${k}`, out); });
  }
}

test('every translated text has a non-empty en and fr', () => {
  const out = [];
  ['UI', 'CASE_TEXT', 'SUSPECTS', 'HISTORY', 'UA', 'HINTS', 'ACCUSE', 'VERDICT', 'REVEAL', 'STEPS', 'LESSONS'].forEach(k => walk(I[k], k, out));
  assert.ok(out.length > 100);
  for (const [path, x] of out) {
    assert.ok(typeof x.en === 'string' && x.en.trim(), `${path}.en`);
    assert.ok(typeof x.fr === 'string' && x.fr.trim(), `${path}.fr`);
    const ph = s => (s.match(/\{\w+\}/g) || []).sort().join(',');
    assert.equal(ph(x.en), ph(x.fr), `${path}: same placeholders`);
    const ticks = s => (s.match(/`/g) || []).length;
    assert.equal(ticks(x.en) % 2, 0, `${path}.en: balanced backticks`);
    assert.equal(ticks(x.fr) % 2, 0, `${path}.fr: balanced backticks`);
  }
});

test('every verdict code has a text', () => {
  const answers = [];
  const whos = E.SUSPECTS.concat(['']);
  const keys = E.KEYS.concat(['']);
  const ips = E.IPS.concat(['']);
  for (const who of whos) for (const key of keys) for (const ip of ips) answers.push(E.judge({ who, key, ip }));
  for (const j of answers) {
    for (const p of ['who', 'key', 'ip']) assert.ok(I.VERDICT[j.parts[p].why], j.parts[p].why);
    assert.ok(I.ACCUSE.verdicts[j.verdict], j.verdict);
  }
});

test('every suspect, step, user agent, range and attribute shown has a text', () => {
  for (const s of E.SUSPECTS) assert.ok(I.SUSPECTS[s]);
  for (const t of E.TIMELINE) assert.ok(I.STEPS[t], t);
  for (const e of CASE.RECORDS) assert.ok(I.UA[E.uaFamily(e.record.userAgent)], e.record.userAgent);
  for (const k of Object.keys(CASE.RANGES)) assert.ok(I.HISTORY.ranges[k], k);
});

test('the lessons quote the right key and bucket', () => {
  const all = I.LESSONS.cards.map(c => c.code).join('\n');
  assert.ok(all.includes(CASE.JOHN_KEY));
  assert.ok(all.includes(CASE.VICTIM));
});
