/* Rendering, navigation, language and theme. Data in events.js, rules in engine.js, texts in i18n.js. */
(function () {
  'use strict';

  const I = window.I18N;
  const { tr, esc, md, plain, when, num } = I;
  const E = window.ENGINE;
  const C = window.CASE;

  const store = {
    get(k, d) { try { const v = localStorage.getItem('ct-whodunit.' + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ct-whodunit.' + k, v); } catch (e) { /* private mode, file:// */ } },
  };

  const PAGES = ['case', 'history', 'accuse', 'reveal', 'lessons'];
  const MINUTES = { case: 1, history: 4, accuse: 1, reveal: 3, lessons: 2 };

  const fresh = () => ({
    q: { region: C.HOME, attr: 'EventName', value: '', range: 'all', data: false },
    more: false,
    selected: null,
    hint: 0,
    acc: { who: '', key: '', ip: '' },
    judged: null,
    step: 0,
  });

  const app = Object.assign({ page: 0, pins: [], timer: null, auto: false }, fresh());
  const root = document.getElementById('app');

  // --- Small renderers ---------------------------------------------------------

  const optionList = (items, current, label) => items.map(v => {
    const value = typeof v === 'object' ? v.value : v;
    const text = typeof v === 'object' ? v.label : v;
    return `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label ? label(text) : text)}</option>`;
  }).join('');

  const uaLabel = family => tr(I.UA[family] || I.UA.other);

  function header() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const tabs = PAGES.map((p, i) => `<button type="button" role="tab" class="tab" data-page="${i}" aria-selected="${i === app.page}">
        <span class="tab-num">${i + 1}</span><span class="tab-label">${tr(I.UI.pages[p])}</span></button>`).join('');
    return `<header class="top">
      <div class="brand"><span class="logo" aria-hidden="true">🔎</span>
        <div><div class="brand-title">${tr(I.UI.title)}</div><div class="brand-sub">${tr(I.UI.subtitle)}</div></div></div>
      <nav class="tabs" role="tablist">${tabs}</nav>
      <div class="tools">
        ${app.pins.length ? `<span class="pin-count" title="${esc(tr(I.HISTORY.pinned, { n: app.pins.length }))}">📌 ${app.pins.length}</span>` : ''}
        <div class="seg" role="group" aria-label="${tr(I.UI.language)}">
          <button type="button" data-lang="en" aria-pressed="${I.L.lang === 'en'}">EN</button>
          <button type="button" data-lang="fr" aria-pressed="${I.L.lang === 'fr'}">FR</button>
        </div>
        <button type="button" class="icon-btn" data-theme-toggle title="${tr(dark ? I.UI.themeToLight : I.UI.themeToDark)}" aria-label="${tr(dark ? I.UI.themeToLight : I.UI.themeToDark)}">${dark ? '☀️' : '🌙'}</button>
      </div>
    </header>`;
  }

  const footer = () => `<footer class="foot"><span>${tr(I.UI.disclaimer)}</span><span class="keys">${tr(I.UI.keys)}</span></footer>`;

  const pageHead = (title, lead) => `<div class="page-head">
      <div class="scene-num">${app.page + 1} / ${PAGES.length} · ${MINUTES[PAGES[app.page]]} ${I.UI.min}</div>
      <h1>${md(tr(title))}</h1>${lead ? `<p class="lead">${md(tr(lead))}</p>` : ''}</div>`;

  // --- Page 1: the case ------------------------------------------------------------

  function pageCase() {
    const T = I.CASE_TEXT;
    const suspects = ['maria', 'john', 'ci', 'monitor'].map(k => {
      const s = I.SUSPECTS[k];
      return `<div class="suspect"><div class="s-icon" aria-hidden="true">${s.icon}</div>
        <div><div class="s-name">${esc(tr(s.name))}</div><div class="s-role">${esc(tr(s.role))}</div>
        <div class="s-alibi">${md(tr(s.alibi))}</div></div></div>`;
    }).join('');
    const questions = T.questions.map(x => `<li><span>${md(tr(x))}</span><code>${esc(x.k)}</code></li>`).join('');
    return `<main class="page case">
      ${pageHead(I.UI.pages.case)}
      <section class="crime card">
        <div class="kicker">${tr(T.kicker)}</div>
        <div class="headline">🚨 ${md(tr(T.headline))}</div>
        <p>${md(tr(T.story))}</p>
      </section>
      <div class="two">
        <section class="card"><h2>${tr(T.suspectsTitle)}</h2><div class="suspects">${suspects}</div></section>
        <section class="card"><h2>${tr(T.questionsTitle)}</h2><ul class="questions">${questions}</ul>
          <button type="button" class="btn primary" data-page="1">${tr(T.start)}</button></section>
      </div>
      <section class="point"><h2>💬</h2><p>${md(tr(T.point))}</p></section>
    </main>`;
  }

  // --- Page 2: Event history -------------------------------------------------------

  // Keys of the record whose values are lookup attributes (click = filter on it).
  function pivotFor(path) {
    switch (path) {
      case 'eventName': return 'EventName';
      case 'eventSource': return 'EventSource';
      case 'eventID': return 'EventId';
      case 'readOnly': return 'ReadOnly';
      case 'userIdentity.accessKeyId': return 'AccessKeyId';
      case 'userIdentity.userName': return 'Username';
      case 'requestParameters.bucketName': return 'ResourceName';
      default: return null;
    }
  }
  const HOT = ['eventTime', 'sourceIPAddress', 'userAgent', 'errorCode', 'errorMessage', 'userIdentity.invokedBy', 'requestParameters.policyArn',
    'userIdentity.sessionContext.attributes.mfaAuthenticated', 'additionalEventData.MFAUsed', 'userIdentity.type'];

  function json(v, path, depth) {
    const pad = '  '.repeat(depth + 1);
    const end = '  '.repeat(depth);
    if (v === null) return '<span class="j-null">null</span>';
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      return '[\n' + v.map(x => pad + json(x, path, depth + 1)).join(',\n') + '\n' + end + ']';
    }
    if (typeof v === 'object') {
      const keys = Object.keys(v);
      if (!keys.length) return '{}';
      return '{\n' + keys.map(k => {
        const p = path ? path + '.' + k : k;
        const hot = HOT.indexOf(p) !== -1 ? ' hot' : '';
        return `${pad}<span class="j-key${hot}">"${esc(k)}"</span>: ${json(v[k], p, depth + 1)}`;
      }).join(',\n') + '\n' + end + '}';
    }
    const text = typeof v === 'string' ? `"${esc(v)}"` : esc(String(v));
    const cls = typeof v === 'string' ? 'j-str' : 'j-lit';
    const attr = pivotFor(path);
    const hot = HOT.indexOf(path) !== -1 ? ' hot' : '';
    if (attr) {
      return `<button type="button" class="${cls} pivot${hot}" data-pivot="${attr}" data-value="${esc(String(v))}" title="${esc(attr)} = ${esc(String(v))}">${text}</button>`;
    }
    return `<span class="${cls}${hot}">${text}</span>`;
  }

  function fingerprintBox() {
    if (app.q.attr !== 'AccessKeyId' || !app.q.value) return '';
    const H = I.HISTORY;
    const groups = E.fingerprint(app.q.value);
    if (!groups.length) return '';
    const rows = groups.map(g => `<tr class="${g.night ? 'is-night' : ''}">
        <td><code>${esc(g.ip)}</code></td><td>${esc(uaLabel(g.ua))}</td>
        <td>${esc(when(g.first))} → ${esc(when(g.last, g.first.slice(0, 10) !== g.last.slice(0, 10)))}</td>
        <td>${esc(g.regions.join(', '))}</td>
        <td>${tr(H.fpCalls, { n: num(g.calls) })}${g.night ? ` · <strong>${tr(H.fpNight, { n: num(g.night) })}</strong>` : ''}${g.errors ? ` · <span class="bad">${tr(H.fpErrors, { n: g.errors })}</span>` : ''}</td></tr>`).join('');
    return `<section class="card fp"><h2>🔑 ${tr(H.fpTitle)} <code>${esc(app.q.value)}</code></h2>
      <table class="mini"><tbody>${rows}</tbody></table></section>`;
  }

  function pageHistory() {
    const H = I.HISTORY;
    const q = app.q;
    const values = E.valuesFor(q.attr, q.region, q.data);
    if (q.value && values.indexOf(q.value) === -1) values.unshift(q.value);
    const list = E.lookup(q);
    const more = app.more;
    const head = ['time', 'user', 'name', 'resource', 'source'].concat(more ? ['key', 'ip', 'error'] : [])
      .map(c => `<th>${tr(H.cols[c])}</th>`).join('');
    const rows = list.map(e => {
      const r = e.record;
      const sel = e.id === app.selected;
      const pinned = app.pins.indexOf(e.id) !== -1;
      const cls = [sel ? 'sel' : '', e.data ? 'is-data' : '', r.errorCode ? 'is-error' : ''].join(' ').trim();
      const extra = more ? `<td><code class="k">${esc((r.userIdentity && r.userIdentity.accessKeyId) || '')}</code></td>
          <td><code>${esc(r.sourceIPAddress)}</code></td><td>${r.errorCode ? `<span class="bad">${esc(r.errorCode)}</span>` : ''}</td>` : '';
      return `<tr class="${cls}" data-row="${e.id}" tabindex="0" aria-selected="${sel}">
        <td class="nowrap">${pinned ? '📌 ' : ''}${esc(when(r.eventTime))}</td>
        <td class="user" title="${esc(E.userName(r))}">${esc(E.userName(r))}</td>
        <td class="nowrap">${esc(r.eventName)}${e.count > 1 ? ` <span class="badge">${tr(H.times, { n: num(e.count) })}</span>` : ''}${e.data ? ` <span class="badge data">${tr(H.data)}</span>` : ''}</td>
        <td>${esc(e.res ? e.res.name : '')}</td>
        <td title="${esc(r.eventSource)}">${esc(more ? r.eventSource.replace('.amazonaws.com', '') : r.eventSource)}</td>${extra}</tr>`;
    }).join('');

    const sel = app.selected && E.byId(app.selected);
    const visible = sel && list.some(e => e.id === sel.id);
    const record = sel ? `<div class="rec-head">
          <div><strong>${esc(sel.record.eventName)}</strong> · ${esc(when(sel.record.eventTime))} · ${esc(sel.record.awsRegion)}</div>
          <button type="button" class="btn small" data-pin="${sel.id}">${tr(app.pins.indexOf(sel.id) === -1 ? H.pin : H.unpin)}</button></div>
        ${!visible ? `<p class="note">↑ ${tr(H.none)}</p>` : ''}
        ${sel.count > 1 && sel.record.eventName === 'DeleteObjects' ? `<p class="note">${tr(H.multi, { n: num(sel.count) })}</p>` : ''}
        <pre class="json">${json(sel.record, '', 0)}</pre>`
      : `<p class="note">${md(tr(H.recordEmpty))}</p>`;

    const hint = app.hint ? `<div class="hint-box"><strong>${tr(H.hintOf, { i: app.hint, n: I.HINTS.length })}</strong> ${md(tr(I.HINTS[app.hint - 1]))}</div>` : '';

    return `<main class="page history">
      ${pageHead(H.title, H.lead)}
      <div class="toolbar card">
        <label class="ctl"><span>${tr(H.region)}</span><select data-q="region">${optionList(C.REGIONS, q.region)}</select></label>
        <label class="ctl"><span>${tr(H.attribute)}</span><select data-q="attr">${optionList(E.ATTRIBUTES, q.attr)}</select></label>
        <label class="ctl grow"><span>${tr(H.value)}</span><select data-q="value">${optionList([{ value: '', label: tr(H.any) }].concat(values.map(v => ({ value: v, label: v }))), q.value)}</select></label>
        <label class="ctl"><span>${tr(H.range)}</span><select data-q="range">${optionList(Object.keys(C.RANGES).map(k => ({ value: k, label: tr(H.ranges[k]) })), q.range)}</select></label>
        <div class="ctl-row">
          <label class="toggle"><input type="checkbox" data-more ${more ? 'checked' : ''}><span>${tr(H.columns)}</span></label>
          <label class="toggle"><input type="checkbox" data-q-data ${q.data ? 'checked' : ''}><span>${tr(H.dataEvents)}</span></label>
          <button type="button" class="btn ghost small" data-clear>${tr(H.clear)}</button>
          <button type="button" class="btn ghost small" data-hint>${tr(H.hint)}</button>
        </div>
      </div>
      ${hint}
      ${q.data ? `<div class="banner b-info">📼 ${md(tr(H.dataNote))}</div>` : ''}
      ${fingerprintBox()}
      <div class="split${more ? ' wide' : ''}">
        <section class="card table-card">
          <div class="count">${tr(H.count, { n: list.length })}</div>
          ${list.length ? `<div class="table-wrap"><table class="events"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="note">${tr(H.none)}</p>`}
        </section>
        <section class="card record"><h2>${tr(H.recordTitle)}</h2>${record}</section>
      </div>
    </main>`;
  }

  // --- Page 3: accusation ---------------------------------------------------------

  function pageAccuse() {
    const A = I.ACCUSE;
    const a = app.acc;
    const whoOpts = [{ value: '', label: tr(A.choose) }].concat(E.SUSPECTS.map(k => ({ value: k, label: tr(I.SUSPECTS[k].name) })));
    const keyOpts = [{ value: '', label: tr(A.choose) }].concat(E.KEYS.map(k => ({ value: k, label: k })));
    const ipOpts = [{ value: '', label: tr(A.choose) }].concat(E.IPS.map(k => ({ value: k, label: k })));
    const j = app.judged;
    const mark = part => (!j ? '' : `<span class="mark ${j.parts[part].status}">${j.parts[part].status === 'ok' ? '✔' : j.parts[part].status === 'almost' ? '≈' : '✖'}</span>`);
    const why = part => (!j ? '' : `<p class="why ${j.parts[part].status}">${md(tr(I.VERDICT[j.parts[part].why]))}</p>`);
    const evidence = app.pins.length
      ? `<ul class="evidence">${app.pins.map(id => {
        const e = E.byId(id);
        const r = e.record;
        return `<li><button type="button" class="linkish" data-open="${id}">${esc(when(r.eventTime))} · <strong>${esc(r.eventName)}</strong> · ${esc(E.userName(r))} · <code>${esc(r.sourceIPAddress)}</code>${r.errorCode ? ` · <span class="bad">${esc(r.errorCode)}</span>` : ''}</button></li>`;
      }).join('')}</ul>`
      : `<p class="note">${tr(A.noEvidence)}</p>`;
    const verdict = j ? `<div class="banner ${j.verdict === 'solved' ? 'b-ok' : j.verdict === 'close' ? 'b-warn' : 'b-bad'}">
        ${j.verdict === 'solved' ? '✅' : j.verdict === 'close' ? '🤏' : '❌'} ${md(tr(A.verdicts[j.verdict]))}
        ${j.solved ? ` <button type="button" class="btn primary small" data-page="3">${tr(A.toReveal)}</button>` : ''}</div>` : '';
    return `<main class="page accuse">
      ${pageHead(A.title, A.lead)}
      <div class="two">
        <section class="card form">
          <label class="ctl"><span>${md(tr(A.who))} ${mark('who')}</span><select data-acc="who">${optionList(whoOpts, a.who)}</select></label>${why('who')}
          <label class="ctl"><span>${md(tr(A.key))} ${mark('key')}</span><select data-acc="key">${optionList(keyOpts, a.key)}</select></label>${why('key')}
          <label class="ctl"><span>${md(tr(A.ip))} ${mark('ip')}</span><select data-acc="ip">${optionList(ipOpts, a.ip)}</select></label>${why('ip')}
          <div class="actions"><button type="button" class="btn primary" data-judge>${tr(A.submit)}</button>
            <button type="button" class="btn ghost" data-reset>${tr(I.UI.reset)}</button></div>
          ${verdict}
        </section>
        <section class="card"><h2>${tr(A.evidence)}</h2>${evidence}</section>
      </div>
    </main>`;
  }

  // --- Page 4: reveal ------------------------------------------------------------------

  function compareBox() {
    const R = I.REVEAL;
    const [day, night] = E.fingerprint(C.JOHN_KEY);
    const hours = g => `${g.first.slice(11, 16)} – ${g.last.slice(11, 16)}`;
    const row = (label, a, b) => `<tr><th>${tr(label)}</th><td>${a}</td><td class="bad">${b}</td></tr>`;
    return `<section class="card compare"><h2>🔑 ${tr(R.compareTitle)} <code>${esc(C.JOHN_KEY)}</code></h2>
      <table class="mini"><thead><tr><th></th><th>${tr(R.day)}</th><th>${tr(R.night)}</th></tr></thead><tbody>
        ${row(R.rows.ip, `<code>${esc(day.ip)}</code>`, `<code>${esc(night.ip)}</code>`)}
        ${row(R.rows.ua, esc(uaLabel(day.ua)), esc(uaLabel(night.ua)))}
        ${row(R.rows.hours, hours(day), hours(night))}
        ${row(R.rows.regions, esc(day.regions.join(', ')), esc(night.regions.join(', ')))}
        ${row(R.rows.mfa, tr(R.yes), tr(R.no))}
        ${row(R.rows.minute, md(tr(R.minuteDay)), md(tr(R.minuteNight)))}
      </tbody></table></section>`;
  }

  function pageReveal() {
    const R = I.REVEAL;
    const steps = E.timeline();
    const items = steps.map((s, i) => {
      const shown = i < app.step;
      const actHead = (i === 0 || steps[i - 1].act !== s.act)
        ? `<li class="act${i < app.step || i === 0 ? ' shown' : ''}">${tr(R.acts[s.act])}</li>` : '';
      if (s.offTrail) {
        return `${actHead}<li class="step off-trail ${shown ? 'shown' : ''} ${i === app.step - 1 ? 'current' : ''}" ${shown ? '' : 'aria-hidden="true"'}>
        <div class="t">${esc(s.time.slice(11, 19))}</div>
        <div class="body">
          <div class="line"><strong>${esc(s.name)}</strong> <span class="muted">${esc(s.source)}</span>
            <span class="badge data">${tr(R.offTrail)}</span></div>
          <div class="caption">${md(tr(I.STEPS[s.tag]))}</div>
        </div></li>`;
      }
      const e = E.byId(s.id);
      const r = e.record;
      return `${actHead}<li class="step ${shown ? 'shown' : ''} ${s.error ? 'denied' : ''} ${s.data ? 'is-data' : ''} ${i === app.step - 1 ? 'current' : ''}" ${shown ? '' : 'aria-hidden="true"'}>
        <div class="t">${esc(s.time.slice(11, 19))}</div>
        <div class="body">
          <div class="line"><strong>${esc(s.name)}</strong>${s.count > 1 ? ` <span class="badge">${tr(I.HISTORY.times, { n: num(s.count) })}</span>` : ''}
            <span class="muted">${esc(s.source)} · ${esc(s.region)}</span>
            ${s.error ? `<span class="badge bad">${esc(s.error)}</span>` : ''}
            ${s.data ? `<span class="badge data">${tr(R.onlyTrail)}</span>` : ''}</div>
          <div class="caption">${md(tr(I.STEPS[s.tag]))}</div>
          <div class="facts"><code>${esc(r.sourceIPAddress)}</code> · ${esc(uaLabel(E.uaFamily(r.userAgent)))} · <code>${esc(r.userIdentity.accessKeyId)}</code></div>
        </div></li>`;
    }).join('');
    const done = app.step >= steps.length;
    return `<main class="page reveal">
      ${pageHead(R.title, R.lead)}
      <div class="actions">
        <button type="button" class="btn primary" data-next ${done ? 'disabled' : ''}>${tr(R.next)}</button>
        <button type="button" class="btn" data-play>${app.timer ? tr(R.pause) : tr(R.play)}</button>
        <button type="button" class="btn ghost" data-all>${tr(R.all)}</button>
        <button type="button" class="btn ghost" data-reset>${tr(I.UI.reset)}</button>
        <span class="muted">${app.step} / ${steps.length}</span>
      </div>
      <div class="two reveal-grid">
        <ol class="steps">${items}</ol>
        <div>${compareBox()}${done ? `<section class="card epilogue"><p>${md(tr(R.leak))}</p><p>${md(tr(R.maria))}</p></section>` : ''}</div>
      </div>
    </main>`;
  }

  // --- Page 5: lessons ----------------------------------------------------------------

  function pageLessons() {
    const X = I.LESSONS;
    const codeHtml = code => code.split('\n').map(l => (l.indexOf('#') === 0 ? `<span class="c">${esc(l)}</span>` : esc(l))).join('\n');
    const cards = X.cards.map(c => `<section class="card lesson">
        <div class="l-tag">${c.icon} ${tr(c.tag)}</div>
        <h3>${md(tr(c.title))}</h3>
        <p>${md(tr(c.text))}</p>
        <pre class="code">${codeHtml(c.code)}</pre></section>`).join('');
    return `<main class="page lessons">
      ${pageHead(X.title)}
      <div class="lesson-grid">${cards}</div>
      <section class="point"><h2>💬</h2><p>${md(tr(X.point))}</p></section>
    </main>`;
  }

  // --- Render ---------------------------------------------------------------------------

  function render() {
    const body = [pageCase, pageHistory, pageAccuse, pageReveal, pageLessons][app.page]();
    root.innerHTML = header() + body + footer();
    const tab = root.querySelector('.tab[aria-selected="true"]');
    if (tab && tab.scrollIntoView) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const row = root.querySelector('tr.sel');
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
  }

  function renderKeepingFocus(selector) {
    render();
    const el = selector && root.querySelector(selector);
    if (el) el.focus();
  }

  // --- Actions ----------------------------------------------------------------------------

  function stopPlay() {
    if (app.timer) clearInterval(app.timer);
    app.timer = null;
  }

  function go(i) {
    stopPlay();
    app.page = (i + PAGES.length) % PAGES.length;
    store.set('page', PAGES[app.page]);
    if (history.replaceState) history.replaceState(null, '', location.search + '#' + PAGES[app.page]);
    render();
    window.scrollTo(0, 0);
  }

  function reset() {
    stopPlay();
    const f = fresh();
    const p = PAGES[app.page];
    if (p === 'history') { app.q = f.q; app.more = f.more; app.selected = null; app.hint = 0; }
    else if (p === 'accuse') { app.acc = f.acc; app.judged = null; }
    else if (p === 'reveal') app.step = 0;
    else if (p === 'case') { Object.assign(app, f); app.pins = []; }
    render();
  }

  function play() {
    if (app.timer) { stopPlay(); render(); return; }
    const n = E.TIMELINE.length;
    if (app.step >= n) app.step = 0;
    app.timer = setInterval(() => {
      if (app.step >= n) {
        if (app.auto) { app.step = 0; render(); return; }
        stopPlay();
      } else app.step += 1;
      render();
    }, app.auto ? 2200 : 1600);
    render();
  }

  function pivot(attr, value) {
    app.q.attr = attr;
    app.q.value = value;
    app.q.range = 'all';
    render();
  }

  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.q) {
      app.q[t.dataset.q] = t.value;
      if (t.dataset.q === 'attr' || t.dataset.q === 'region') app.q.value = '';
      renderKeepingFocus(`[data-q="${t.dataset.q}"]`);
    } else if (t.hasAttribute('data-q-data')) {
      app.q.data = t.checked;
      renderKeepingFocus('[data-q-data]');
    } else if (t.hasAttribute('data-more')) {
      app.more = t.checked;
      renderKeepingFocus('[data-more]');
    } else if (t.dataset.acc) {
      app.acc[t.dataset.acc] = t.value;
      app.judged = null;
      renderKeepingFocus(`[data-acc="${t.dataset.acc}"]`);
    }
  });

  root.addEventListener('click', e => {
    const t = e.target.closest('button, tr[data-row]');
    if (!t) return;
    const d = t.dataset;
    if (d.row) { app.selected = d.row; renderKeepingFocus(`tr[data-row="${d.row}"]`); }
    else if (d.pivot) pivot(d.pivot, d.value);
    else if (d.pin) {
      const i = app.pins.indexOf(d.pin);
      if (i === -1) app.pins.push(d.pin); else app.pins.splice(i, 1);
      renderKeepingFocus(`[data-pin="${d.pin}"]`);
    } else if (d.open) {
      const ev = E.byId(d.open);
      app.selected = d.open;
      app.q.region = ev.record.awsRegion;
      if (ev.data) app.q.data = true;
      app.q.value = '';
      app.q.range = 'all';
      go(1);
    } else if (d.page !== undefined) go(Number(d.page));
    else if (d.lang) setLang(d.lang);
    else if (t.hasAttribute('data-theme-toggle')) {
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
      renderKeepingFocus('[data-theme-toggle]');
    } else if (t.hasAttribute('data-clear')) { app.q.value = ''; render(); }
    else if (t.hasAttribute('data-hint')) { app.hint = app.hint % I.HINTS.length + 1; renderKeepingFocus('[data-hint]'); }
    else if (t.hasAttribute('data-judge')) { app.judged = E.judge(app.acc); renderKeepingFocus('[data-judge]'); }
    else if (t.hasAttribute('data-reset')) reset();
    else if (t.hasAttribute('data-next')) { stopPlay(); app.step = Math.min(app.step + 1, E.TIMELINE.length); renderKeepingFocus('[data-next]'); }
    else if (t.hasAttribute('data-play')) { play(); const b = root.querySelector('[data-play]'); if (b) b.focus(); }
    else if (t.hasAttribute('data-all')) { stopPlay(); app.step = E.TIMELINE.length; render(); }
  });

  // Enter or Space on a focused table row opens it.
  root.addEventListener('keydown', e => {
    const row = e.target.closest && e.target.closest('tr[data-row]');
    if (row && (e.key === 'Enter' || e.key === ' ')) {
      app.selected = row.dataset.row;
      renderKeepingFocus(`tr[data-row="${row.dataset.row}"]`);
      e.preventDefault();
      e.stopPropagation();
    }
  });

  function setLang(lang) {
    I.L.lang = lang === 'fr' ? 'fr' : 'en';
    document.documentElement.lang = I.L.lang;
    store.set('lang', I.L.lang);
    render();
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    store.set('theme', theme);
  }

  // Digits by physical key too: on AZERTY keyboards the top row needs Shift for digits.
  function digitOf(e) {
    if (/^[0-9]$/.test(e.key)) return Number(e.key);
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code || '');
    return m ? Number(m[1]) : null;
  }

  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (['select', 'input', 'textarea'].indexOf(tag) !== -1) return;
    const d = digitOf(e);
    if (e.key === 'ArrowRight') { go(app.page + 1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { go(app.page - 1); e.preventDefault(); }
    else if (e.key === 'Home') { go(0); e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') reset();
    else if ((e.key === 'h' || e.key === 'H') && PAGES[app.page] === 'history') { app.hint = app.hint % I.HINTS.length + 1; render(); }
    else if (d !== null && d >= 1 && d <= PAGES.length) go(d - 1);
  });

  // --- Boot ---------------------------------------------------------------------------------

  let dark = false;
  try { dark = window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { /* old browser */ }
  document.documentElement.dataset.theme = store.get('theme', dark ? 'dark' : 'light');
  let lang = store.get('lang', '');
  if (!lang) lang = (navigator.language || 'en').toLowerCase().indexOf('fr') === 0 ? 'fr' : 'en';
  I.L.lang = lang === 'fr' ? 'fr' : 'en';

  // Addresses: #page; ?lang=fr&theme=dark&run=1 (screenshots, not remembered); ?auto=1 (reveal in a loop).
  const params = new URLSearchParams(location.search);
  const hash = (location.hash || '').replace(/^#/, '').split('?')[0];
  const hashParams = new URLSearchParams((location.hash.split('?')[1]) || '');
  const param = k => params.get(k) || hashParams.get(k);
  const fromHash = PAGES.indexOf(hash);
  const fromStore = PAGES.indexOf(store.get('page', 'case'));
  app.page = fromHash >= 0 ? fromHash : (fromStore >= 0 ? fromStore : 0);
  if (param('lang')) I.L.lang = param('lang') === 'fr' ? 'fr' : 'en';
  if (param('theme')) document.documentElement.dataset.theme = param('theme') === 'dark' ? 'dark' : 'light';
  document.documentElement.lang = I.L.lang;

  if (param('run')) {
    // The "already played" state of every page, for fallback screenshots.
    const victim = E.byTag('night-deletebucket');
    app.q.value = 'DeleteBucket';
    app.selected = victim.id;
    app.more = true;
    app.pins = [victim.id, E.byTag('maria-delete').id, E.byTag('ci-delete').id, E.byTag('leak-quarantine').id, E.byTag('maria-detach').id];
    app.acc = Object.assign({}, E.SOLUTION);
    app.judged = E.judge(app.acc);
    app.step = E.TIMELINE.length;
  }

  window.addEventListener('hashchange', () => {
    const i = PAGES.indexOf((location.hash || '').replace(/^#/, '').split('?')[0]);
    if (i >= 0 && i !== app.page) go(i);
  });

  render();

  if (param('auto')) {
    app.auto = true;
    app.page = PAGES.indexOf('reveal');
    app.step = 0;
    render();
    play();
  }
})();
