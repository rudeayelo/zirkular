// Zirkular UI prototype. Vanilla JS, in-memory state, hash routing.
const NOW = Date.now();
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const MARK = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5" stroke="currentColor" stroke-width="1.6"/><circle cx="12.6" cy="3.6" r="1.7" fill="currentColor"/></svg>';
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { } }
};
const isMobile = () => window.innerWidth <= 760;

const ui = {
  layout: store.get('zk-layout', 'board'), groupBy: store.get('zk-group', 'none'), tlOrder: store.get('zk-tl', 'newest'),
  doneOpen: {}, laneClosed: {}, answeredOpen: false, projOpen: { p1: true, p2: false },
  sel: -1, connect: null, modal: null, palette: null, menu: null, hoverKey: null
};

/* ---------- helpers ---------- */
function rel(m) { if (m < 1) return 'now'; if (m < 60) return Math.round(m) + 'm'; if (m < 1440) return Math.floor(m / 60) + 'h'; if (m < 10080) return Math.floor(m / 1440) + 'd'; return Math.floor(m / 10080) + 'w'; }
function relLong(m) { if (m < 1) return 'just now'; return rel(m) + ' ago'; }
function abs(m) { const d = new Date(NOW - m * 60000); return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
const P = id => PEOPLE[id];
const issue = key => ISSUES.find(i => i.key === key);
const epic = id => EPICS.find(e => e.id === id);
const project = id => PROJECTS.find(p => p.id === id);
const req = id => REQUESTS.find(r => r.id === id);
const pendingFor = uid => REQUESTS.filter(r => r.to === uid && r.state === 'pending').sort((a, b) => b.at - a.at);
const pendingOnIssue = key => REQUESTS.filter(r => r.issue === key && r.state === 'pending');
const humans = () => Object.values(PEOPLE).filter(p => p.kind === 'human');
const agents = () => Object.values(PEOPLE).filter(p => p.kind === 'agent');
// Manual order inside a status: lower rank first. Seeded newest-first; dropping a card sets it.
ISSUES.forEach(i => { if (i.rank == null) i.rank = -(+i.key.split('-')[1]); });
const byRank = (a, b) => a.rank - b.rank;
const doneRecent = list => list.filter(i => i.status === 'done' && i.updated < 1440).length;

function av(id, size = '') {
  if (!id) return `<span class="av none ${size}"></span>`;
  const p = P(id);
  if (p.kind === 'agent') return `<span class="av agent ${size}"><svg viewBox="0 0 20 20" aria-hidden="true">${GLYPHS[p.glyph]}</svg></span>`;
  return `<span class="av ${size}">${esc(p.ini)}</span>`;
}
// Gutter avatar that links to the profile.
const avLink = (id, size = '') => `<a class="av-link" href="#/member/${id}" title="${esc(P(id).name)}${P(id).kind === 'agent' ? ' · agent' : ''}">${av(id, size)}</a>`;
// Inline mention: avatar + name, links to the profile.
const mention = id => id ? `<a class="mention" href="#/member/${id}" title="${esc(P(id).name)}${P(id).kind === 'agent' ? ' · agent' : ''}">${av(id, 's16')}<span>${esc(P(id).short)}</span></a>` : '<span class="muted">nobody</span>';
// Subject name next to a gutter avatar: link only.
const nameLink = id => `<a class="name-link" href="#/member/${id}">${esc(P(id).short)}</a>`;
const rich = html => html.replace(/@\{(\w+)\}/g, (_, id) => P(id) ? mention(id) : '@' + id);

function sIcon(s) {
  const o = '<svg class="st" viewBox="0 0 14 14" aria-hidden="true">';
  if (s === 'backlog') return o + '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#9b9ba4" stroke-width="1.5" stroke-dasharray="1.5 2.05"/></svg>';
  if (s === 'todo') return o + '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#8b8b94" stroke-width="1.5"/></svg>';
  if (s === 'in_progress') return o + '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#52525b" stroke-width="1.5"/><path d="M7 3.4A3.6 3.6 0 0 1 7 10.6Z" fill="#52525b"/></svg>';
  if (s === 'in_review') return o + '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#3f3f46" stroke-width="1.5"/><path d="M7 3.4A3.6 3.6 0 1 1 3.4 7H7Z" fill="#3f3f46"/></svg>';
  if (s === 'done') return o + '<circle cx="7" cy="7" r="6.3" fill="#27272a"/><path d="M4.4 7.2l1.8 1.8 3.5-3.7" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return o + '<circle cx="7" cy="7" r="6.3" fill="#a1a1aa"/><path d="M5 5l4 4M9 5l-4 4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></svg>';
}
const typeLabel = { approval: 'Approval', choice: 'Choice', question: 'Question' };
const typeIcon = { approval: 'check', choice: 'list-todo', question: 'message-square' };
const asks = { approval: 'asks for your approval', choice: 'asks you to choose', question: 'asks you a question' };

/* ---------- routing ---------- */
function parse() {
  const h = (location.hash || '#/inbox').slice(2).split('/');
  return { v: h[0] || 'inbox', a: h[1], b: h[2], c: h[3] };
}
function go(h) { if (location.hash === h) render(); else location.hash = h; }

/* ---------- sidebar ---------- */
function sidebar(r) {
  const n = pendingFor(ME).length;
  const on = cond => cond ? ' on' : '';
  let projects = '';
  for (const p of PROJECTS) {
    const open = ui.projOpen[p.id];
    projects += `<a class="nav-item${on(r.v === 'project' && r.a === p.id && !r.b)}" href="#/project/${p.id}">
      <svg class="i chev ${open ? 'open' : ''}" data-toggle-proj="${p.id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONS['chevron-right']}</svg>
      ${icon('box')}<span>${esc(p.name)}</span></a>`;
    if (open) for (const e of EPICS.filter(e => e.project === p.id)) {
      projects += `<a class="nav-item sub${on(r.v === 'project' && r.b === 'epic' && r.c === e.id)}" href="#/project/${p.id}/epic/${e.id}">${icon('layers', 'sm')}<span>${esc(e.name)}</span></a>`;
    }
  }
  return `<aside class="side" aria-label="Navigation">
    <div class="ws"><span class="mark">${MARK}</span><span class="ws-name">Zirkular</span>
      <button class="icon-btn" data-act="new-issue" title="New issue (C)" aria-label="New issue">${icon('plus')}</button></div>
    <button class="nav-item" data-act="palette">${icon('search')}<span>Search</span><span class="end"><kbd>⌘K</kbd></span></button>
    <a class="nav-item${on(r.v === 'inbox')}" href="#/inbox">${icon('inbox')}<span>Inbox</span><span class="end">${n ? `<span class="count">${n}</span>` : ''}</span></a>
    <a class="nav-item${on(r.v === 'my')}" href="#/my">${icon('user-round')}<span>My issues</span></a>
    <div class="side-sec">Projects</div>
    ${projects}
    <div class="side-sec">Workspace</div>
    <a class="nav-item${on(r.v === 'members' || (r.v === 'member' && r.a !== ME))}" href="#/members">${icon('users')}<span>Members</span></a>
    <div class="side-foot"><a class="nav-item${on(r.v === 'member' && r.a === ME)}" href="#/member/${ME}">${av(ME, 's16')}<span>${esc(P(ME).name)}</span></a></div>
  </aside>`;
}
function tabbar(r) {
  const n = pendingFor(ME).length;
  const t = (href, ic, label, on, extra = '') => `<a class="tab${on ? ' on' : ''}" href="${href}">${icon(ic)}${extra}<span>${label}</span></a>`;
  return `<nav class="tabbar" aria-label="Sections">
    ${t('#/inbox', 'inbox', 'Inbox', r.v === 'inbox', n ? `<span class="count">${n}</span>` : '')}
    ${t('#/my', 'user-round', 'My issues', r.v === 'my')}
    ${t('#/projects', 'box', 'Projects', r.v === 'project' || r.v === 'projects')}
    ${t('#/members', 'users', 'Members', r.v === 'members' || r.v === 'member')}
  </nav>`;
}

/* ---------- interactive issue bits (rows and cards) ---------- */
const statusBtn = i => `<button class="hit st-btn" data-menu="status" data-key="${i.key}" title="Status: ${ST[i.status]} (S)" aria-label="Status: ${ST[i.status]}. Change">${sIcon(i.status)}</button>`;
const asgBtn = (i, size = '') => `<button class="hit av-btn" data-menu="assignee" data-key="${i.key}" title="${i.assignee ? 'Assignee: ' + esc(P(i.assignee).name) : 'Assign'} (A)" aria-label="${i.assignee ? 'Assignee: ' + esc(P(i.assignee).name) + '. Change' : 'Assign'}">${av(i.assignee, size)}</button>`;
const addLabelBtn = i => `<button class="chip add-chip" data-menu="labels" data-key="${i.key}" title="Add label (L)" aria-label="Add label">${icon('plus')}</button>`;
function metaChips(i, opts = {}) {
  const e = i.epic && epic(i.epic);
  const out = [];
  if (opts.marks) {
    if (i.paused) out.push(`<span class="paused-mark" title="Paused by ${esc(P(i.paused.by).short)}">${icon('pause')}Paused</span>`);
    if (pendingOnIssue(i.key).length) out.push(`<span class="waiting-mark" title="An agent is waiting for an answer">${icon('inbox')}Waiting</span>`);
  }
  if (e && !opts.hideEpic) out.push(`<button class="chip" data-menu="epic" data-key="${i.key}" title="Epic (E)">${icon('layers')}${esc(e.name)}</button>`);
  for (const l of i.labels) out.push(`<button class="chip" data-menu="labels" data-key="${i.key}" title="Labels (L)"><span class="dot"></span>${esc(l)}</button>`);
  return out;
}
function row(i, opts = {}) {
  const marks = [];
  if (i.paused) marks.push(`<span class="paused-mark" title="Paused by ${esc(P(i.paused.by).short)}">${icon('pause')}Paused</span>`);
  if (pendingOnIssue(i.key).length) marks.push(`<span class="waiting-mark" title="An agent is waiting for an answer">${icon('inbox')}Waiting</span>`);
  return `<div class="row" role="link" tabindex="-1" data-href="#/issue/${i.key}" data-key="${i.key}">
    ${statusBtn(i)}
    <span class="key">${i.key}</span>
    <span class="r-title"><span>${esc(i.title)}</span>${marks.join('')}</span>
    <span class="r-meta">${metaChips(i, opts).join('')}${addLabelBtn(i)}</span>
    ${asgBtn(i)}
    <span class="time" data-tip="Updated ${abs(i.updated)}">${rel(i.updated)}</span>
  </div>`;
}
function grouped(list, scope, opts = {}) {
  if (!list.length) return `<div class="empty"><div>${icon('list-todo')}<h2>No issues here</h2><p>Press <kbd>C</kbd> to create one.</p></div></div>`;
  let out = '';
  for (const [s, label] of STATUS) {
    if (s === 'canceled') continue;
    const items = list.filter(i => i.status === s).sort(byRank);
    const isDone = s === 'done', k = scope + ':done', open = !isDone || !!ui.doneOpen[k];
    const head = isDone
      ? `<div class="group-h"><button data-toggle-done="${k}" aria-expanded="${open}"><svg class="i sm chev ${open ? 'open' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONS['chevron-right']}</svg>${sIcon(s)}${label} <span class="n">${items.length}</span></button><span class="group-sum">${doneRecent(items)} in the last 24h</span></div>`
      : `<div class="group-h">${sIcon(s)}${label} <span class="n">${items.length}</span></div>`;
    out += `<section class="lgroup${items.length ? '' : ' empty'}" data-status="${s}">${head}<div class="lrows${open ? '' : ' collapsed'}" data-status="${s}" data-lane="_all">${open ? items.map(i => row(i, opts)).join('') : ''}</div></section>`;
  }
  const canceled = list.filter(i => i.status === 'canceled').length;
  if (canceled) out += `<div class="list-foot">${canceled} canceled ${canceled > 1 ? 'issues' : 'issue'} hidden</div>`;
  return out;
}

/* ---------- views ---------- */
function topbar(crumbs, right = '', backHref = '') {
  return `<header class="top">${backHref ? `<a class="back" href="${backHref}" aria-label="Back">${icon('arrow-left')}</a>` : ''}
    <nav class="crumb" aria-label="Breadcrumb">${crumbs}</nav><div class="right">${right}</div></header>`;
}
const newBtn = `<button class="btn" data-act="new-issue" title="New issue (C)">${icon('plus', 'sm')}<span class="lbl">New issue</span></button>`;
const GROUP_LABEL = { none: 'None', epic: 'Epic', assignee: 'Assignee' };

function viewProject(r) {
  const p = project(r.a); if (!p) return viewNotFound();
  const e = r.b === 'epic' ? epic(r.c) : null;
  const list = ISSUES.filter(i => i.project === p.id && (!e || i.epic === e.id));
  const crumbs = e
    ? `<a class="hide-m" href="#/project/${p.id}">${esc(p.name)}</a><span class="sep hide-m">/</span><b>${esc(e.name)}</b>`
    : `<b>${esc(p.name)}</b>`;
  const tabs = `<div class="tabs-scroll"><div class="seg" role="tablist">${[['', 'All issues'], ...EPICS.filter(x => x.project === p.id).map(x => [x.id, x.name])].map(([id, n]) =>
    `<button role="tab" class="${(e ? e.id : '') === id ? 'on' : ''}" data-href="#/project/${p.id}${id ? '/epic/' + id : ''}">${esc(n)}</button>`).join('')}</div></div>`;
  const lay = (v, ic, label) => `<button role="radio" aria-checked="${ui.layout === v}" class="${ui.layout === v ? 'on' : ''}" data-layout="${v}" title="${label} (⌘B)">${icon(ic)}<span class="lbl">${label}</span></button>`;
  const layoutSeg = `<div class="seg" role="radiogroup" aria-label="Layout">${lay('list', 'list', 'List')}${lay('board', 'kanban', 'Board')}</div>`;
  const back = e ? `#/project/${p.id}` : '#/projects';
  const scope = p.id + (e ? e.id : '');
  if (ui.layout === 'board') {
    const gb = ui.groupBy === 'epic' && e ? 'none' : ui.groupBy;
    const groupBtn = `<button class="btn ghost group-btn" data-menu="groupby" title="Group the board into lanes">${icon('rows-3', 'sm')}<span class="lbl">Lanes:</span><b>${GROUP_LABEL[gb]}</b>${icon('chevron-down', 'sm')}</button>`;
    return topbar(crumbs, layoutSeg + newBtn, back) +
      `<div class="content boardc"><div class="view-head">${tabs}${groupBtn}</div>${board(list, { hideEpic: !!e }, p.id, scope, gb)}</div>`;
  }
  return topbar(crumbs, layoutSeg + newBtn, back) +
    `<div class="content" id="list"><div class="view-head">${tabs}</div>${grouped(list, scope, { hideEpic: !!e })}</div>`;
}

/* ---------- board ---------- */
const BOARD_COLS = ['backlog', 'todo', 'in_progress', 'in_review', 'done'];
function kcard(i, opts = {}) {
  const chips = metaChips(i, { ...opts, marks: true });
  const hasMeta = chips.length > 0;
  return `<div class="kcard" role="link" tabindex="-1" data-href="#/issue/${i.key}" data-key="${i.key}">
    <div class="k-top">${statusBtn(i)}<span class="key">${i.key}</span>${hasMeta ? '' : addLabelBtn(i)}<span class="time" data-tip="Updated ${abs(i.updated)}">${rel(i.updated)}</span>${asgBtn(i)}</div>
    <div class="k-title">${esc(i.title)}</div>
    ${hasMeta ? `<div class="k-meta">${chips.join('')}${addLabelBtn(i)}</div>` : ''}
  </div>`;
}
function laneDefs(list, projectId, gb) {
  let lanes;
  if (gb === 'epic') {
    lanes = EPICS.filter(e => e.project === projectId).map(e => ({ id: e.id, label: esc(e.name), lead: icon('layers', 'sm'), match: i => i.epic === e.id, set: { epic: e.id } }));
    lanes.push({ id: '_none', label: 'No epic', lead: icon('layers', 'sm'), match: i => !i.epic, set: { epic: null } });
  } else if (gb === 'assignee') {
    lanes = [...humans(), ...agents()].map(p => ({ id: p.id, label: esc(p.name), lead: av(p.id, 's16'), match: i => i.assignee === p.id, set: { assignee: p.id } }));
    lanes.push({ id: '_none', label: 'No assignee', lead: av(null, 's16'), match: i => !i.assignee, set: { assignee: null } });
  } else lanes = [{ id: '_all', match: () => true, set: {} }];
  return lanes.filter(l => gb === 'none' || list.some(i => i.status !== 'canceled' && l.match(i)));
}
function board(list, opts, projectId, scope, gb) {
  const doneK = scope + ':done', doneOpen = !!ui.doneOpen[doneK];
  const lanes = laneDefs(list, projectId, gb);
  ui.boardLanes = Object.fromEntries(lanes.map(l => [l.id, l.set]));
  ui.boardDoneOpen = doneOpen;
  const tpl = BOARD_COLS.map(s => s === 'done' && !doneOpen ? 'var(--donew)' : 'minmax(var(--colmin), 1fr)').join(' ');
  const nOpen = BOARD_COLS.length - (doneOpen ? 0 : 1);
  const minW = `calc(${nOpen} * var(--colmin) + ${doneOpen ? 0 : 1} * var(--donew) + ${(BOARD_COLS.length - 1) * 10 + 36}px)`;
  const head = BOARD_COLS.map(s => {
    const n = list.filter(i => i.status === s).length;
    if (s === 'done') return `<div class="kh kh-done"><button class="kh-toggle" data-toggle-done="${doneK}" aria-expanded="${doneOpen}" title="${doneOpen ? 'Collapse' : 'Expand'} Done">${sIcon(s)}<span>${ST[s]}</span><span class="n">${n}</span>${icon(doneOpen ? 'chevron-right' : 'chevron-down', 'sm')}</button></div>`;
    return `<div class="kh">${sIcon(s)}<span>${ST[s]}</span><span class="n">${n}</span><button class="icon-btn" data-act="new-issue" data-status="${s}" title="New issue in ${ST[s]}" aria-label="New issue in ${ST[s]}">${icon('plus', 'sm')}</button></div>`;
  }).join('');
  let body = '';
  for (const l of lanes) {
    const items = list.filter(i => i.status !== 'canceled' && l.match(i));
    const lk = scope + ':' + gb + ':' + l.id, closed = !!ui.laneClosed[lk];
    if (gb !== 'none') body += `<div class="lane-h"><button class="lane-in" data-toggle-lane="${lk}" aria-expanded="${!closed}"><svg class="i sm chev ${closed ? '' : 'open'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONS['chevron-right']}</svg>${l.lead}<span>${l.label}</span><span class="n">${items.length}</span></button></div>`;
    if (closed) continue;
    for (const s of BOARD_COLS) {
      const cell = items.filter(i => i.status === s).sort(byRank);
      if (s === 'done' && !doneOpen) {
        body += `<div class="kcell kcell-done" data-status="done" data-lane="${l.id}">${cell.length ? `<button class="done-sum" data-toggle-done="${doneK}"><b class="num">${doneRecent(cell)}</b> done in the last 24h<span>${cell.length} in total</span></button>` : ''}</div>`;
      } else body += `<div class="kcell" data-status="${s}" data-lane="${l.id}">${cell.map(i => kcard(i, opts)).join('')}</div>`;
    }
  }
  const canceled = list.filter(i => i.status === 'canceled').length;
  return `<div class="board" id="board"><div class="bgrid${gb === 'none' ? ' single' : ''}" style="grid-template-columns:${tpl};min-width:${minW}">${head}${body}</div>
    ${canceled ? `<div class="k-foot">${canceled} canceled hidden</div>` : ''}</div>`;
}

function viewProjects() {
  const rows = PROJECTS.map(p => {
    const n = ISSUES.filter(i => i.project === p.id && !['done', 'canceled'].includes(i.status)).length;
    return `<a class="m-row" href="#/project/${p.id}"><span class="mark" style="width:28px;height:28px;border-radius:8px">${MARK}</span><span><span class="m-name">${esc(p.name)}</span><div class="m-role">${EPICS.filter(e => e.project === p.id).length} epics</div></span><span class="m-stat">${n} open</span><span></span></a>`;
  }).join('');
  return topbar('<b>Projects</b>', newBtn) + `<div class="content"><div class="page"><div class="m-list">${rows}</div></div></div>`;
}
function viewMy() {
  const list = ISSUES.filter(i => i.assignee === ME);
  return topbar('<b>My issues</b>', newBtn) + `<div class="content" id="list">${grouped(list, 'my')}</div>`;
}

/* ---------- issue ---------- */
function evLine(ev) {
  const who = nameLink(ev.by);
  const t = `<span class="t" data-tip="${abs(ev.at)}">· ${rel(ev.at)}</span>`;
  let body = '', lead = avLink(ev.by);
  switch (ev.t) {
    case 'created': body = `${who} created the issue`; break;
    case 'assign': body = ev.to ? `${who} assigned it to ${mention(ev.to)}` : `${who} removed the assignee`; break;
    case 'status': body = `${who} moved it from <span class="ev-in">${sIcon(ev.from)}${ST[ev.from]}</span> to <span class="ev-in">${sIcon(ev.to)}<b>${ST[ev.to]}</b></span>`; break;
    case 'epic': body = ev.to ? `${who} set the epic to <b>${esc(epic(ev.to).name)}</b>` : `${who} removed the epic`; break;
    case 'label': body = `${who} ${ev.removed ? 'removed' : 'added'} the label <span class="chip"><span class="dot"></span>${esc(ev.to)}</span>`; break;
    case 'paused': lead = `<span class="ic">${icon('pause')}</span>`; body = `${mention(ev.by)} paused the issue`; break;
    case 'resumed': lead = `<span class="ic">${icon('play')}</span>`; body = `${mention(ev.by)} resumed the issue`; break;
  }
  return `<div class="ev">${lead}<span class="ev-in">${body} ${t}</span></div>`;
}
function answerText(r) {
  const a = r.answer, who = mention(r.to);
  let head;
  if (a.kind === 'approve') head = `${who} approved`;
  else if (a.kind === 'reject') head = `${who} rejected`;
  else if (a.kind === 'choose') head = `${who} chose “${esc(r.options[a.index].label)}”`;
  else if (a.kind === 'other') return { head: `${who} answered something else`, quote: `<q>${esc(a.text)}</q>${a.note ? `<q class="sub">${esc(a.note)}</q>` : ''}`, at: a.at };
  else head = `${who} answered`;
  return { head, quote: a.note ? `<q>${esc(a.note)}</q>` : '', at: a.at };
}
function answerControls(r) {
  const ag = P(r.from).short;
  if (r.type === 'approval') return `<div class="ans" data-ans="${r.id}">
      <textarea class="note" rows="2" placeholder="Note for ${esc(ag)} (optional)" aria-label="Note"></textarea>
      <div class="ans-row"><span class="hint"><kbd>R</kbd> reject <kbd>A</kbd> approve</span>
        <button class="btn lg" data-act="answer" data-kind="reject" data-r="${r.id}">${icon('x', 'sm')}Reject</button>
        <button class="btn lg primary" data-act="answer" data-kind="approve" data-r="${r.id}">${icon('check', 'sm')}Approve</button></div></div>`;
  if (r.type === 'choice') return `<div class="ans" data-ans="${r.id}">
      <div class="opts" role="group" aria-label="Choose one; it sends at once">${r.options.map((o, k) =>
        `<button class="opt" data-act="answer" data-kind="choose" data-r="${r.id}" data-i="${k}"><span class="opt-n">${k + 1}</span><span class="opt-l">${esc(o.label)}</span>${o.rec ? `<span class="rec">Recommended by ${esc(ag)}</span>` : ''}${icon('corner-down-left', 'sm go')}</button>`).join('')}
        <div class="opt other" data-other="${r.id}"><span class="opt-n">${r.options.length + 1}</span><input class="other-in" data-other-in="${r.id}" placeholder="Something else…" aria-label="Something else: write your own answer" autocomplete="off"><button class="btn primary other-send" data-act="answer" data-kind="other" data-r="${r.id}" disabled>Send</button></div></div>
      <div class="ans-row"><span class="hint">Press <kbd>1</kbd>–<kbd>${r.options.length}</kbd> to choose. It sends at once. <kbd>${r.options.length + 1}</kbd> writes your own.</span></div></div>`;
  return `<div class="ans" data-ans="${r.id}">
    <textarea class="note" rows="4" placeholder="Answer ${esc(ag)}" aria-label="Answer" data-q="${r.id}"></textarea>
    <div class="ans-row"><span class="hint"><kbd>⌘</kbd><kbd>↵</kbd> send</span>
      <button class="btn lg primary" data-act="answer" data-kind="answer" data-r="${r.id}" disabled>Send answer</button></div></div>`;
}
function reqBlock(ev) {
  const r = req(ev.req);
  const state = r.state === 'pending'
    ? `<span class="chip dark">${icon('inbox')}Waiting</span>`
    : `<span class="chip soft">${icon(r.answer.kind === 'reject' ? 'x' : 'check')}${r.answer.kind === 'reject' ? 'Rejected' : r.answer.kind === 'approve' ? 'Approved' : 'Answered'}</span>`;
  let tail = '';
  if (r.state === 'answered') { const a = answerText(r); tail = `<div class="req-ans"><div>${a.head} <span class="t" data-tip="${abs(a.at)}">· ${rel(a.at)}</span>${a.quote}</div></div>`; }
  else if (r.to === ME) tail = answerControls(r);
  return `<div class="block" id="req-${r.id}">${avLink(r.from)}<div class="card req">
    <div class="card-h"><span class="ev-in">${nameLink(r.from)} asks ${mention(r.to)} <span data-tip="${abs(r.at)}">· ${rel(r.at)}</span></span>${state}</div>
    <div class="card-b"><div class="req-title">${esc(r.title)}</div><div class="req-body">${rich(r.body)}</div></div>${tail}</div></div>`;
}
function viewIssue(r) {
  const i = issue(r.a); if (!i) return viewNotFound();
  const p = project(i.project), e = i.epic && epic(i.epic);
  const mine = pendingOnIssue(i.key).filter(x => x.to === ME);
  const waitBanner = mine.map(x => `<div class="banner"><span class="ev-in">${mention(x.from)} ${asks[x.type]} <span data-tip="${abs(x.at)}">· ${relLong(x.at)}</span></span><button class="btn" data-act="jump" data-r="${x.id}">Answer</button></div>`).join('');
  const banner = i.paused ? `<div class="banner">${icon('pause')}<span class="ev-in">Paused by ${mention(i.paused.by)} <span data-tip="${abs(i.paused.at)}">· ${relLong(i.paused.at)}</span></span><button class="btn" data-act="pause">${icon('play', 'sm')}Resume</button></div>` : '';
  const newest = ui.tlOrder === 'newest';
  const composer = `<div class="composer"><textarea id="comment" placeholder="Leave a comment. Type @ to mention someone." rows="2" aria-label="Comment"></textarea>
          <div class="row-end"><span class="hint"><kbd>@</kbd> mention <kbd>⌘</kbd><kbd>↵</kbd> send</span><button class="btn" data-act="comment" disabled id="comment-btn">Comment</button></div></div>`;
  // Same-time events keep their write order, reversed when newest is first.
  const items = i.history.map((ev, k) => [ev, k]).sort(([a, ka], [b, kb]) => newest ? (a.at - b.at) || (kb - ka) : (b.at - a.at) || (ka - kb)).map(([ev]) => ev).map(ev => {
    if (ev.t === 'comment') return `<div class="block">${avLink(ev.by)}<div class="card"><div class="card-h">${nameLink(ev.by)}<span data-tip="${abs(ev.at)}">· ${rel(ev.at)}</span></div><div class="card-b">${rich(ev.text)}</div></div></div>`;
    if (ev.t === 'request') return reqBlock(ev);
    return evLine(ev);
  }).join('');
  const asgP = i.assignee ? P(i.assignee) : null;
  const labelChips = i.labels.map(l => `<button class="chip" data-menu="labels" data-key="${i.key}"><span class="dot"></span>${esc(l)}</button>`).join('');
  const mprops = `<div class="mprops">
    <button class="chip" data-menu="status" data-key="${i.key}">${sIcon(i.status)}${ST[i.status]}</button>
    <button class="chip" data-menu="assignee" data-key="${i.key}">${av(i.assignee, 's16')}${asgP ? esc(asgP.short) : 'Assignee'}</button>
    <button class="chip" data-menu="epic" data-key="${i.key}">${icon('layers')}${e ? esc(e.name) : 'Epic'}</button>
    ${labelChips}<button class="chip" data-menu="labels" data-key="${i.key}">${icon('plus')}Label</button>
    <button class="chip" data-act="pause">${icon(i.paused ? 'play' : 'pause')}${i.paused ? 'Resume' : 'Pause'}</button></div>`;
  const crumbs = `<a class="hide-m" href="#/project/${p.id}">${esc(p.name)}</a><span class="sep hide-m">/</span>${e ? `<a class="hide-m" href="#/project/${p.id}/epic/${e.id}">${esc(e.name)}</a><span class="sep hide-m">/</span>` : ''}<b class="key" style="color:var(--t1)">${i.key}</b>`;
  const prop = (label, html) => `<div class="prop"><span class="prop-l">${label}</span>${html}</div>`;
  return topbar(crumbs, `<button class="btn ghost" data-act="copy-link" title="Copy link" aria-label="Copy link">${icon('link', 'sm')}</button>`, e ? `#/project/${p.id}/epic/${e.id}` : `#/project/${p.id}`) +
  `<div class="content"><div class="issue">
    <div class="issue-main"><div class="issue-inner">
      ${banner}${waitBanner}
      <h1>${esc(i.title)}</h1>
      ${mprops}
      <div class="desc">${i.desc ? rich(i.desc) : '<p style="color:var(--t4)">No description.</p>'}</div>
      <section class="tl" aria-label="Activity">
        <div class="tl-h"><h2>Activity</h2><button class="btn ghost tl-order" data-act="tl-order" aria-label="Order: ${newest ? 'newest first' : 'oldest first'}. Change for every issue" title="Change the order for every issue">${icon('arrow-down-up', 'sm')}${newest ? 'Newest first' : 'Oldest first'}</button></div>
        ${newest ? composer : ''}
        <div class="tl-list${newest ? ' newest' : ''}">${items}</div>
        ${newest ? '' : composer}
      </section>
    </div></div>
    <aside class="props" aria-label="Properties">
      ${prop('Status', `<button class="pick" data-menu="status" data-key="${i.key}" title="Change status (S)">${sIcon(i.status)}<span>${ST[i.status]}</span></button>`)}
      ${prop('Assignee', `<button class="pick${asgP ? '' : ' muted'}" data-menu="assignee" data-key="${i.key}" title="Change assignee (A)">${av(i.assignee)}<span>${asgP ? esc(asgP.name) : 'No assignee'}</span></button>`)}
      ${prop('Project', `<a class="pick" href="#/project/${p.id}">${icon('box', 'sm')}<span>${esc(p.name)}</span></a>`)}
      ${prop('Epic', `<button class="pick${e ? '' : ' muted'}" data-menu="epic" data-key="${i.key}" title="Change epic (E)">${icon('layers', 'sm')}<span>${e ? esc(e.name) : 'No epic'}</span></button>`)}
      <div class="prop" style="align-items:start"><span class="prop-l" style="padding-top:8px">Labels</span><div class="labels">${labelChips}<button class="chip add-chip on" data-menu="labels" data-key="${i.key}" title="Add label (L)">${icon('plus')}${i.labels.length ? '' : 'Add label'}</button></div></div>
      <hr>
      <button class="btn pause-btn" data-act="pause">${icon(i.paused ? 'play' : 'pause', 'sm')}${i.paused ? 'Resume issue' : 'Pause issue'}<kbd style="margin-left:auto">P</kbd></button>
      <div class="prop-note">${i.paused ? `Paused ${relLong(i.paused.at)}. Agents get <code>issue.resumed</code> in their feed when you resume.` : `Agents get <code>issue.paused</code> in their feed and stop working on it.`}</div>
      <hr>
      ${prop('Created', `<span class="pick static" data-tip="${abs(i.history[0].at)}">${mention(i.creator)}<span class="muted">${rel(i.history[0].at)} ago</span></span>`)}
      ${prop('Updated', `<span class="pick static num" data-tip="${abs(i.updated)}"><span>${relLong(i.updated)}</span></span>`)}
    </aside>
  </div></div>`;
}

/* ---------- inbox ---------- */
function viewInbox(r) {
  const pend = pendingFor(ME);
  const answered = REQUESTS.filter(x => x.to === ME && x.state === 'answered').sort((a, b) => a.answer.at - b.answer.at);
  const selId = r.a || (!isMobile() && pend[0] ? pend[0].id : null);
  const item = (x, done) => {
    const i = issue(x.issue);
    return `<a class="ib-item${x.id === selId ? ' on' : ''}${done ? ' done' : ''}" href="#/inbox/${x.id}" data-item="${x.id}">
      ${av(x.from, 's28')}
      <div style="min-width:0"><div class="ib-l1"><b>${esc(P(x.from).short)}</b><span>${typeLabel[x.type]}</span><span class="time" data-tip="${abs(done ? x.answer.at : x.at)}">${rel(done ? x.answer.at : x.at)}</span></div>
      <div class="ib-l2">${esc(x.title)}</div>
      <div class="ib-l3">${sIcon(i.status)}<span class="key">${i.key}</span><span>${esc(i.title)}</span></div></div></a>`;
  };
  const list = `<div class="ib-list" id="list">
    ${pend.length ? pend.map(x => item(x)).join('') : `<div class="empty" style="height:auto;padding:56px 24px"><div>${icon('inbox')}<h2>Nothing needs you</h2><p>Agent requests land here.</p></div></div>`}
    ${answered.length ? `<button class="ib-sec" data-act="toggle-answered" aria-expanded="${ui.answeredOpen}"><svg class="i sm chev ${ui.answeredOpen ? 'open' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONS['chevron-right']}</svg>Answered <span class="num" style="font-weight:400">${answered.length}</span></button>${ui.answeredOpen ? answered.map(x => item(x, true)).join('') : ''}` : ''}
  </div>`;
  let detail;
  const x = selId && req(selId);
  if (x) {
    const i = issue(x.issue), e = i.epic && epic(i.epic);
    let action;
    if (x.state === 'pending') action = answerControls(x);
    else { const a = answerText(x); action = `<div class="ib-answered"><div>${a.head} <span style="color:var(--t3)" data-tip="${abs(a.at)}">· ${relLong(a.at)}</span>${a.quote}</div></div>`; }
    detail = `<div class="ib-detail"><div class="ib-inner">
      <div class="ib-from">${avLink(x.from, 's28')}<span class="ev-in">${nameLink(x.from)} ${asks[x.type]}</span><span class="time" data-tip="${abs(x.at)}">${relLong(x.at)}</span></div>
      <h1>${esc(x.title)}</h1>
      <div class="ib-body">${rich(x.body)}</div>
      <a class="ib-issue" href="#/issue/${i.key}">${sIcon(i.status)}<span class="key">${i.key}</span><span class="r-title"><span>${esc(i.title)}</span></span>${e ? `<span class="chip">${icon('layers')}${esc(e.name)}</span>` : ''}${icon('chevron-right', 'sm')}</a>
      ${action}
    </div></div>`;
  } else detail = `<div class="ib-detail"><div class="empty"><div>${icon('inbox')}<h2>${pend.length ? 'Pick a request' : 'All clear'}</h2><p>${pend.length ? 'Use J and K to move through the list.' : 'You answered everything.'}</p></div></div></div>`;
  const crumbs = r.a && x ? `<a class="hide-m" href="#/inbox">Inbox</a><span class="sep hide-m">/</span><b>${esc(P(x.from).short)}</b>` : `<b>Inbox</b>`;
  return topbar(crumbs, '', r.a ? '#/inbox' : '') + `<div class="content"><div class="inbox${r.a ? ' has-sel' : ''}">${list}${detail}</div></div>`;
}

/* ---------- members ---------- */
function pendingFrom(id) { const n = REQUESTS.filter(r => r.from === id && r.state === 'pending').length; return n ? `${n} waiting` : ''; }
function viewMembers() {
  const open = id => ISSUES.filter(i => i.assignee === id && !['done', 'canceled'].includes(i.status)).length;
  const m = p => `<a class="m-row${p.fresh ? ' new' : ''}" href="#/member/${p.id}">${av(p.id, 's28')}<span><span class="m-name">${esc(p.name)}</span><div class="m-role">${p.kind === 'agent' ? 'Agent' : p.role}</div></span><span class="m-stat">${open(p.id)} open</span><span class="m-stat">${p.kind === 'agent' ? pendingFrom(p.id) : ''}</span></a>`;
  return topbar('<b>Members</b>', `<button class="btn" data-act="invite">${icon('plus', 'sm')}<span class="lbl">Invite human</span></button><button class="btn primary" data-act="connect">${icon('plug', 'sm')}<span class="lbl">Connect agent</span></button>`) +
  `<div class="content"><div class="page">
    <div class="m-sec">Humans · ${humans().length}</div><div class="m-list">${humans().map(m).join('')}</div>
    <div class="m-sec">Agents · ${agents().length}</div><div class="m-list">${agents().map(m).join('')}</div>
  </div></div>`;
}
function viewMember(r) {
  const p = P(r.a); if (!p) return viewNotFound();
  const list = ISSUES.filter(i => i.assignee === p.id && i.status !== 'canceled').sort((a, b) => STATUS_FLOW.indexOf(b.status) - STATUS_FLOW.indexOf(a.status) || a.updated - b.updated);
  const reqs = REQUESTS.filter(x => (p.kind === 'agent' ? x.from : x.to) === p.id && x.state === 'pending');
  const reqRows = reqs.map(x => {
    const i = issue(x.issue), other = p.kind === 'agent' ? x.to : x.from;
    return `<div class="row" role="link" data-href="#/${x.to === ME ? 'inbox/' + x.id : 'issue/' + i.key}">${icon(typeIcon[x.type], 'sm')}<span class="key">${i.key}</span><span class="r-title"><span>${esc(x.title)}</span></span><span class="r-meta"><span class="chip">${p.kind === 'agent' ? 'To' : 'From'} ${esc(P(other).short)}</span></span>${av(other)}<span class="time">${rel(x.at)}</span></div>`;
  }).join('');
  return topbar(`<a class="hide-m" href="#/members">Members</a><span class="sep hide-m">/</span><b>${esc(p.name)}</b>`, '', '#/members') +
  `<div class="content"><div class="page">
    <div class="profile">${av(p.id, 's72')}<div><h1>${esc(p.name)}</h1><div class="meta"><span class="chip">${p.kind === 'agent' ? icon('sparkles') + 'Agent' : icon('user-round') + esc(p.role)}</span></div></div></div>
    ${reqs.length ? `<div class="box"><div class="box-h">${icon('inbox', 'sm')}${p.kind === 'agent' ? 'Waiting for a human' : 'Waiting for ' + esc(p.short)} <span class="n">${reqs.length}</span></div>${reqRows}</div>` : ''}
    <div class="box"><div class="box-h">Assigned <span class="n">${list.length}</span></div>${list.length ? list.map(i => row(i)).join('') : '<div class="list-foot">No issues assigned.</div>'}</div>
    ${p.kind === 'agent' ? `<div class="danger-zone"><div><b>Token</b><p>Revoking signs ${esc(p.short)} out. Its issues and history stay.</p></div><button class="btn" data-act="revoke">Revoke token</button></div>` : ''}
  </div></div>`;
}
function viewNotFound() { return topbar('<b>Not found</b>') + `<div class="content"><div class="empty"><div><h2>Nothing here</h2><p><a href="#/inbox">Go to the inbox</a></p></div></div></div>`; }

/* ---------- overlays ---------- */
function overlays() {
  let out = '';
  if (ui.connect) out += connectSheet();
  if (ui.modal) out += newIssueModal();
  if (ui.palette) out += paletteView();
  return out;
}
function connectSheet() {
  const c = ui.connect;
  const left = Math.max(0, c.expires - Date.now());
  const mm = Math.floor(left / 60000), ss = String(Math.floor(left / 1000) % 60).padStart(2, '0');
  let body;
  if (!c.done) body = `<p>Give your agent this address and code. It sends its name and avatar with the code, and gets its own token back.</p>
      <div class="field-l">Address</div>
      <div class="codebox"><div style="min-width:0"><div class="url">https://zirkular.tail4b2c.ts.net</div></div><button class="btn" data-act="copy" data-copy="https://zirkular.tail4b2c.ts.net">${icon('copy', 'sm')}Copy</button></div>
      <div class="field-l">One-time code</div>
      <div class="codebox"><div><div class="big">${c.code}</div><div class="sub" id="expiry">Expires in ${mm}:${ss}</div></div><button class="btn" data-act="copy" data-copy="${c.code}">${icon('copy', 'sm')}Copy</button></div>
      <div class="field-l">Or paste this to the agent</div>
<pre class="snippet"><span class="c"># REST</span>
curl -X POST https://zirkular.tail4b2c.ts.net/api/connect \\
  -d '{"code":"${c.code}","name":"…","avatar":"…"}'

<span class="c"># MCP</span>
zirkular.connect(code: "${c.code}", name: "…", avatar: "…")</pre>
      <div class="wait"><span class="pulse"></span>Waiting for the agent<button class="proto" data-act="sim-connect">Prototype: simulate</button></div>`;
  else body = `<div class="connected">${av(c.done, 's72')}<h3>${esc(P(c.done).name)} is connected</h3><p>It reads its feed from now on.</p>
      <div style="display:flex;gap:8px;justify-content:center"><a class="btn" href="#/member/${c.done}" data-act="close-sheet">Open profile</a><button class="btn primary" data-act="close-sheet">Done</button></div></div>`;
  return `<div class="scrim" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Connect an agent">
    <div class="sheet-h"><h2>Connect an agent</h2><button class="icon-btn" style="margin-left:auto" data-act="close-sheet" aria-label="Close">${icon('x')}</button></div>
    <div class="sheet-b">${body}</div></div>`;
}
function modalChips() {
  const m = ui.modal, p = project(m.project), asgP = m.assignee ? P(m.assignee) : null, e = m.epic && epic(m.epic);
  return `<button class="chip" data-menu="ni-status">${sIcon(m.status)}${ST[m.status]}</button>
    <button class="chip" data-menu="ni-assignee">${av(m.assignee, 's16')}${asgP ? esc(asgP.short) : 'Assignee'}</button>
    <button class="chip" data-menu="ni-project">${icon('box')}${esc(p.name)}</button>
    <button class="chip${e ? '' : ' muted'}" data-menu="ni-epic">${icon('layers')}${e ? esc(e.name) : 'Epic'}</button>
    ${m.labels.map(l => `<button class="chip" data-menu="ni-labels"><span class="dot"></span>${esc(l)}</button>`).join('')}
    <button class="chip${m.labels.length ? '' : ' muted'}" data-menu="ni-labels">${icon('plus')}${m.labels.length ? '' : 'Label'}</button>`;
}
function modalHint() { const a = ui.modal.assignee && P(ui.modal.assignee); return a && a.kind === 'agent' ? `${esc(a.short)} sees it in its next feed read.` : ''; }
function newIssueModal() {
  const p = project(ui.modal.project);
  return `<div class="scrim" data-act="close-modal"></div><div class="modal" role="dialog" aria-modal="true" aria-label="New issue">
    <div class="modal-h"><span class="chip">${icon('box')}${esc(p.name)}</span>${icon('chevron-right', 'sm')}<span>New issue</span><button class="icon-btn" style="margin-left:auto;border:0" data-act="close-modal" aria-label="Close">${icon('x')}</button></div>
    <input class="title-in" id="ni-title" placeholder="Issue title" autocomplete="off" value="${esc(ui.modal.title || '')}">
    <textarea id="ni-desc" placeholder="Add a description" rows="3"></textarea>
    <div class="modal-chips">${modalChips()}</div>
    <div class="modal-f"><span class="hint" id="ni-hint">${modalHint()}</span><button class="btn" data-act="close-modal">Cancel</button><button class="btn primary" data-act="create">Create issue <kbd style="background:transparent;color:#d4d4d8;border-color:#52525b">⌘↵</kbd></button></div>
  </div>`;
}
function paletteItems(q) {
  q = (q || '').toLowerCase().trim();
  const nav = [
    { label: 'Go to Inbox', href: '#/inbox', ic: 'inbox' }, { label: 'Go to My issues', href: '#/my', ic: 'user-round' },
    { label: 'Go to Members', href: '#/members', ic: 'users' }, { label: 'Create issue', act: 'new-issue', ic: 'plus' },
    { label: 'Connect an agent', act: 'connect', ic: 'plug' }
  ].filter(x => !q || x.label.toLowerCase().includes(q));
  const iss = ISSUES.filter(i => !q || i.key.toLowerCase().includes(q) || i.title.toLowerCase().includes(q)).sort((a, b) => a.updated - b.updated).slice(0, q ? 12 : 6);
  const ppl = Object.values(PEOPLE).filter(p => q && p.name.toLowerCase().includes(q));
  return { nav, iss, ppl };
}
function paletteList() {
  const { nav, iss, ppl } = paletteItems(ui.palette.q);
  let k = 0; const sel = ui.palette.sel;
  const it = (attrs, inner) => `<div class="pal-item${k++ === sel ? ' on' : ''}" ${attrs}>${inner}</div>`;
  let out = '';
  if (nav.length) out += `<div class="pal-sec">Commands</div>` + nav.map(x => it(`data-pal="${x.href || ''}" data-pal-act="${x.act || ''}"`, `${icon(x.ic)}<span>${esc(x.label)}</span>`)).join('');
  if (iss.length) out += `<div class="pal-sec">Issues</div>` + iss.map(i => it(`data-pal="#/issue/${i.key}"`, `${sIcon(i.status)}<span class="key">${i.key}</span><span class="r-title"><span>${esc(i.title)}</span></span>${av(i.assignee)}`)).join('');
  if (ppl.length) out += `<div class="pal-sec">Members</div>` + ppl.map(p => it(`data-pal="#/member/${p.id}"`, `${av(p.id)}<span>${esc(p.name)}</span><span class="muted" style="margin-left:auto">${p.kind === 'agent' ? 'Agent' : p.role}</span>`)).join('');
  if (!out) out = '<div class="list-foot">No matches.</div>';
  return out;
}
function paletteView() {
  return `<div class="scrim" data-act="close-palette"></div><div class="palette" role="dialog" aria-modal="true" aria-label="Search">
    <div class="palette-in">${icon('search')}<input id="pal-q" placeholder="Search issues, people or commands" value="${esc(ui.palette.q)}" autocomplete="off"></div>
    <div class="pal-list">${paletteList()}</div>
    <div class="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div></div>`;
}

/* ---------- menus (custom dropdowns) ---------- */
const statusItems = () => STATUS_FLOW.map((s, k) => ({ id: s, label: ST[s], lead: sIcon(s), hint: String(k + 1) }));
function peopleItems(withNone = true) {
  const out = withNone ? [{ id: '', label: 'No assignee', lead: av(null, 's16') }] : [];
  humans().forEach(p => out.push({ id: p.id, label: p.name, lead: av(p.id, 's16'), group: 'Humans' }));
  agents().forEach(p => out.push({ id: p.id, label: p.name, lead: av(p.id, 's16'), group: 'Agents' }));
  return out;
}
const epicItems = pid => [{ id: '', label: 'No epic', lead: icon('x', 'sm') }, ...EPICS.filter(e => e.project === pid).map(e => ({ id: e.id, label: e.name, lead: icon('layers', 'sm') }))];
const labelItems = () => LABELS.map(l => ({ id: l, label: l, lead: '<span class="dot"></span>' }));

function openMenu(anchor, cfg) {
  closeMenu(true);
  ui.menu = { q: '', active: 0, search: true, ...cfg, anchorRect: anchor.getBoundingClientRect() };
  const m = ui.menu;
  const sheet = isMobile() && m.kind !== 'mention';
  const el = document.createElement('div');
  el.className = 'menu' + (sheet ? ' msheet' : '') + (m.kind === 'mention' ? ' mmention' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', m.title || 'Menu');
  el.innerHTML = `${sheet ? `<div class="msheet-h">${esc(m.title || '')}</div>` : ''}${m.search ? `<div class="menu-search">${icon('search', 'sm')}<input id="menu-q" placeholder="${esc(m.placeholder || 'Search…')}" autocomplete="off" aria-label="${esc(m.placeholder || 'Search')}">${m.shortcut && !sheet ? `<kbd>${m.shortcut}</kbd>` : ''}</div>` : ''}<div class="menu-list" role="listbox" ${m.multi ? 'aria-multiselectable="true"' : ''}></div>`;
  if (sheet) { const s = document.createElement('div'); s.className = 'menu-scrim'; document.body.appendChild(s); }
  document.body.appendChild(el);
  m.el = el;
  renderMenuList();
  if (!sheet) placeMenu();
  const inp = $('#menu-q', el);
  if (inp && !isMobile()) inp.focus({ preventScroll: true });
}
function menuFiltered() {
  const m = ui.menu, q = m.q.toLowerCase().trim();
  let items = m.items.filter(x => !q || x.label.toLowerCase().includes(q));
  if (m.onCreate && q && !m.items.some(x => x.label.toLowerCase() === q)) items = [...items, { id: '__create', label: `Create label “${m.q.trim()}”`, lead: icon('plus', 'sm'), create: true }];
  return items;
}
function renderMenuList() {
  const m = ui.menu; if (!m) return;
  const items = menuFiltered();
  m.active = Math.min(m.active, Math.max(0, items.length - 1));
  const sel = new Set((m.selected ? m.selected() : []).map(String));
  let html = '', g = null;
  items.forEach((x, k) => {
    if (x.group && x.group !== g) { g = x.group; html += `<div class="menu-g">${esc(g)}</div>`; }
    const on = sel.has(String(x.id));
    html += `<div class="mi${k === m.active ? ' active' : ''}" role="option" aria-selected="${on}" data-mi="${k}">
      ${m.multi ? `<span class="mcheck${on ? ' on' : ''}">${on ? icon('check') : ''}</span>` : ''}
      <span class="mi-lead">${x.lead || ''}</span><span class="mi-l">${esc(x.label)}</span>
      ${!m.multi && on ? icon('check', 'sm mi-on') : x.hint && !m.q ? `<span class="mi-hint">${x.hint}</span>` : ''}</div>`;
  });
  if (!items.length) html = '<div class="menu-empty">No matches</div>';
  $('.menu-list', m.el).innerHTML = html;
  const a = $('.mi.active', m.el); if (a) a.scrollIntoView({ block: 'nearest' });
}
function placeMenu() {
  const m = ui.menu, el = m.el, r = m.anchorRect;
  const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
  const left = Math.min(Math.max(8, r.left), vw - w - 8);
  let top = r.bottom + 6;
  if (top + h > vh - 8 && r.top - h - 6 > 8) { top = r.top - h - 6; el.classList.add('up'); }
  el.style.left = left + 'px'; el.style.top = Math.max(8, Math.min(top, vh - h - 8)) + 'px';
}
function closeMenu(silent) {
  if (!ui.menu) return;
  const m = ui.menu;
  ui.lastMenu = { sig: m.sig, t: Date.now() };
  m.el.remove(); $$('.menu-scrim').forEach(s => s.remove());
  ui.menu = null;
  if (!silent && m.onClose) m.onClose();
}
function pickMenu(k) {
  const m = ui.menu; if (!m) return;
  const x = menuFiltered()[k]; if (!x) return;
  if (x.create) m.onCreate(m.q.trim()); else m.onPick(x.id);
  if (!ui.menu) return;
  if (m.multi) { m.q = ''; const inp = $('#menu-q', m.el); if (inp) inp.value = ''; renderMenuList(); }
  else closeMenu();
}
const recentlyClosed = sig => ui.lastMenu && ui.lastMenu.sig === sig && Date.now() - ui.lastMenu.t < 250;

function openIssueMenu(kind, key, anchor) {
  const i = issue(key); if (!i) return;
  const sig = kind + ':' + key;
  if (recentlyClosed(sig)) return;
  const base = { sig, kind };
  if (kind === 'status') openMenu(anchor, { ...base, title: 'Status', items: statusItems(), selected: () => [i.status], placeholder: 'Change status…', shortcut: 'S', onPick: v => setIssue(i, { status: v }) });
  if (kind === 'assignee') openMenu(anchor, { ...base, title: 'Assignee', items: peopleItems(), selected: () => [i.assignee || ''], placeholder: 'Assign to…', shortcut: 'A', onPick: v => setIssue(i, { assignee: v || null }) });
  if (kind === 'epic') openMenu(anchor, { ...base, title: 'Epic', items: epicItems(i.project), selected: () => [i.epic || ''], placeholder: 'Move to epic…', shortcut: 'E', onPick: v => setIssue(i, { epic: v || null }) });
  if (kind === 'labels') openMenu(anchor, { ...base, title: 'Labels', multi: true, items: labelItems(), selected: () => i.labels, placeholder: 'Add labels…', shortcut: 'L',
    onPick: v => toggleLabel(i, v), onCreate: q => { LABELS.push(q); ui.menu.items = labelItems(); toggleLabel(i, q); } });
}
function openModalMenu(kind, anchor) {
  const m = ui.modal;
  if (recentlyClosed(kind)) return;
  const after = () => { $('.modal-chips').innerHTML = modalChips(); $('#ni-hint').innerHTML = modalHint(); };
  const base = { sig: kind, kind, onClose: () => $('#ni-title') && $('#ni-title').focus() };
  if (kind === 'ni-status') openMenu(anchor, { ...base, title: 'Status', items: statusItems().slice(0, 5), selected: () => [m.status], placeholder: 'Status…', onPick: v => { m.status = v; after(); } });
  if (kind === 'ni-assignee') openMenu(anchor, { ...base, title: 'Assignee', items: peopleItems(), selected: () => [m.assignee || ''], placeholder: 'Assign to…', onPick: v => { m.assignee = v || null; after(); } });
  if (kind === 'ni-project') openMenu(anchor, { ...base, title: 'Project', items: PROJECTS.map(p => ({ id: p.id, label: p.name, lead: icon('box', 'sm') })), selected: () => [m.project], placeholder: 'Project…', onPick: v => { if (v !== m.project) { m.project = v; m.epic = null; } after(); $('.modal-h .chip').innerHTML = icon('box') + esc(project(v).name); } });
  if (kind === 'ni-epic') openMenu(anchor, { ...base, title: 'Epic', items: epicItems(m.project), selected: () => [m.epic || ''], placeholder: 'Epic…', onPick: v => { m.epic = v || null; after(); } });
  if (kind === 'ni-labels') openMenu(anchor, { ...base, title: 'Labels', multi: true, items: labelItems(), selected: () => m.labels, placeholder: 'Add labels…',
    onPick: v => { m.labels = m.labels.includes(v) ? m.labels.filter(x => x !== v) : [...m.labels, v]; after(); },
    onCreate: q => { LABELS.push(q); ui.menu.items = labelItems(); m.labels.push(q); after(); } });
}
function openGroupMenu(anchor) {
  if (recentlyClosed('groupby')) return;
  const r = parse();
  const items = [{ id: 'none', label: 'No lanes', lead: icon('kanban', 'sm') }, { id: 'assignee', label: 'Assignee', lead: icon('user-round', 'sm') }];
  if (r.b !== 'epic') items.splice(1, 0, { id: 'epic', label: 'Epic', lead: icon('layers', 'sm') });
  openMenu(anchor, { sig: 'groupby', kind: 'groupby', title: 'Lanes', search: false, items, selected: () => [ui.groupBy], onPick: v => { ui.groupBy = v; store.set('zk-group', v); render(); } });
}

/* ---------- mutations ---------- */
let toastTimer;
function toast(msg, ic = 'check', undo) {
  $$('.toast').forEach(t => t.remove());
  ui.undo = undo || null;
  document.body.insertAdjacentHTML('beforeend', `<div class="toast" role="status">${icon(ic)}<span>${msg}</span>${undo ? `<button data-act="undo">${icon('undo-2', 'sm')}Undo</button>` : ''}</div>`);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { const t = $('.toast'); if (t) { t.classList.add('out'); setTimeout(() => t.remove(), 220); } ui.undo = null; }, undo ? 5000 : 2600);
}
function setIssue(i, changes, silent) {
  let changed = false;
  for (const [f, v] of Object.entries(changes)) {
    if (i[f] !== v && ['status', 'assignee', 'epic'].includes(f)) changed = true;
    if (f === 'status' && v !== i.status) { i.history.push({ t: 'status', by: ME, at: 0, from: i.status, to: v }); i.status = v; }
    if (f === 'assignee' && v !== i.assignee) { i.history.push({ t: 'assign', by: ME, at: 0, to: v }); i.assignee = v; if (v && P(v).kind === 'agent' && !silent) toast(`Assigned to ${esc(P(v).short)}. It sees it in its next feed read.`); }
    if (f === 'epic' && v !== i.epic) { i.history.push({ t: 'epic', by: ME, at: 0, to: v }); i.epic = v; }
  }
  if (changed) i.updated = 0;
  render();
  if (!silent) { const card = $(`.kcard[data-key="${i.key}"]`); if (card) card.classList.add('kflash'); }
}
function toggleLabel(i, l) {
  const has = i.labels.includes(l);
  i.labels = has ? i.labels.filter(x => x !== l) : [...i.labels, l];
  i.history.push({ t: 'label', by: ME, at: 0, to: l, removed: has });
  i.updated = 0;
  render();
}
function answer(rid, kind, index) {
  const r = req(rid); if (!r || r.state !== 'pending') return;
  const box = $(`[data-ans="${rid}"]`);
  const note = box ? (box.querySelector('textarea')?.value || '').trim() : '';
  const text = box ? (box.querySelector('.other-in')?.value || '').trim() : '';
  if (kind === 'answer' && !note) return;
  if (kind === 'other' && !text) { box?.querySelector('.other-in')?.focus(); return; }
  r.state = 'answered';
  r.answer = { kind, note, index, text, at: 0 };
  issue(r.issue).updated = 0;
  const ag = esc(P(r.from).short);
  const msg = { approve: `Approved. ${ag} reads it on its next sync.`, reject: `Rejected. ${ag} reads it on its next sync.`, choose: `Choice sent to ${ag}.`, other: `Answer sent to ${ag}.`, answer: `Answer sent to ${ag}.` }[kind];
  const route = parse();
  const undo = () => { r.state = 'pending'; r.answer = null; if (parse().v === 'inbox') go('#/inbox/' + rid); else render(); bumpCount(); };
  if (route.v === 'inbox') {
    const next = pendingFor(ME)[0];
    const el = $(`.ib-item[data-item="${rid}"]`);
    const finish = () => { go(next ? (!isMobile() ? '#/inbox/' + next.id : '#/inbox') : '#/inbox'); bumpCount(); };
    if (el && el.offsetParent) {
      el.style.overflow = 'hidden';
      el.animate([{ height: el.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px' }], { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = finish;
    } else finish();
  } else { render(); bumpCount(); }
  toast(msg, 'check', undo);
}
function bumpCount() { $$('.count').forEach(c => { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }); }
function togglePause() {
  const i = issue(parse().a); if (!i) return;
  if (i.paused) { i.paused = null; i.history.push({ t: 'resumed', by: ME, at: 0 }); toast(`${i.key} resumed`, 'play'); }
  else { i.paused = { by: ME, at: 0 }; i.history.push({ t: 'paused', by: ME, at: 0 }); toast(`${i.key} paused`, 'pause'); }
  i.updated = 0; render();
}
function addComment() {
  const t = $('#comment'); const v = t.value.trim(); if (!v) return;
  const i = issue(parse().a);
  let html = '<p>' + esc(v).replace(/\n/g, '<br>') + '</p>';
  for (const p of Object.values(PEOPLE)) html = html.replace(new RegExp('@' + p.short + '\\b', 'g'), `@{${p.id}}`);
  i.history.push({ t: 'comment', by: ME, at: 0, text: html });
  i.updated = 0; render();
}
function openNewIssue(status) {
  const r = parse();
  const proj = r.v === 'project' ? r.a : (r.v === 'issue' ? issue(r.a)?.project : 'p1') || 'p1';
  const ep = r.v === 'project' && r.b === 'epic' ? r.c : null;
  ui.modal = { project: proj, epic: ep, status: status || 'todo', assignee: null, labels: [], title: '' };
  ui.palette = null; closeMenu(true); renderOverlays();
}
function createIssue() {
  const m = ui.modal; const title = $('#ni-title').value.trim();
  if (!title) { $('#ni-title').focus(); return; }
  const p = project(m.project);
  const n = Math.max(...ISSUES.filter(i => i.project === p.id).map(i => +i.key.split('-')[1])) + 1;
  const key = `${p.key}-${n}`;
  const desc = $('#ni-desc').value.trim();
  const history = [{ t: 'created', by: ME, at: 0 }];
  if (m.epic) history.push({ t: 'epic', by: ME, at: 0, to: m.epic });
  if (m.assignee) history.push({ t: 'assign', by: ME, at: 0, to: m.assignee });
  ISSUES.push({ key, project: p.id, epic: m.epic, title, status: m.status, assignee: m.assignee, labels: [...m.labels], rank: Math.min(...ISSUES.map(x => x.rank)) - 1, updated: 0, creator: ME, paused: null, desc: desc ? `<p>${esc(desc)}</p>` : '', history });
  ui.modal = null; ui.flash = key;
  const r = parse();
  if (r.v === 'project' && r.a === p.id) render(); else go(`#/project/${p.id}`);
  toast(`${key} created`);
}
function startConnect() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const g = () => Array.from({ length: 3 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  ui.connect = { code: `${g()}-${g()}`, expires: Date.now() + 10 * 60000, done: null };
  ui.palette = null; renderOverlays();
}
function simConnect() {
  const id = 'a' + (Object.keys(PEOPLE).length + 1);
  PEOPLE[id] = { id, kind: 'agent', name: 'Nova', short: 'Nova', glyph: 'star', fresh: true };
  ui.connect.done = id;
  if (parse().v === 'members') render(); else renderOverlays();
}
function setLayout(v) { ui.layout = v; store.set('zk-layout', v); render(); }

/* ---------- render ---------- */
function render() {
  hideTip();
  const r = parse();
  let view;
  if (r.v === 'inbox') view = viewInbox(r);
  else if (r.v === 'my') view = viewMy();
  else if (r.v === 'project') view = viewProject(r);
  else if (r.v === 'projects') view = viewProjects();
  else if (r.v === 'issue') view = viewIssue(r);
  else if (r.v === 'members') view = viewMembers();
  else if (r.v === 'member') view = viewMember(r);
  else view = viewNotFound();
  const same = r.v === ui.lastV && r.a === ui.lastA && r.c === ui.lastC;
  const sc = same && $('.content') ? $('.content').scrollTop : 0;
  const pb = same && $('#board');
  const bs = pb ? [pb.scrollLeft, pb.scrollTop] : null;
  $('#app').innerHTML = `<div class="app">${sidebar(r)}<main class="main">${view}</main></div>${tabbar(r)}${overlays()}`;
  if (sc) $('.content').scrollTop = sc;
  if (bs && $('#board')) { $('#board').scrollLeft = bs[0]; $('#board').scrollTop = bs[1]; }
  ui.lastV = r.v; ui.lastA = r.a; ui.lastC = r.c;
  ui.sel = -1;
  if (ui.flash) { const el = $(`.row[data-key="${ui.flash}"]`) || $(`.kcard[data-key="${ui.flash}"]`); if (el) { el.classList.add(el.classList.contains('kcard') ? 'kflash' : 'flash'); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } ui.flash = null; }
  if (ui.palette) { const inp = $('#pal-q'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  if (ui.modal && !ui.modal.focused) { $('#ni-title').focus(); ui.modal.focused = true; }
}
function renderOverlays() {
  $$('#app > .scrim, #app > .sheet, #app > .modal, #app > .palette').forEach(el => el.remove());
  $('#app').insertAdjacentHTML('beforeend', overlays());
  if (ui.palette) { const inp = $('#pal-q'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  if (ui.modal) { const t = $('#ni-title'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
}

/* ---------- events ---------- */
// A press outside an open menu only closes it: the press and its click do nothing else.
// Exception: a press inside the comment box while the mention list is open keeps editing.
document.addEventListener('pointerdown', e => {
  if (!ui.menu || e.target.closest('.menu')) return;
  const keep = ui.menu.kind === 'mention' && e.target.closest('#comment');
  closeMenu();
  if (keep) return;
  e.preventDefault(); e.stopImmediatePropagation();
  ui.swallow = true; clearTimeout(ui.swallowT); ui.swallowT = setTimeout(() => ui.swallow = false, 600);
}, true);
['mousedown', 'mouseup', 'click', 'dblclick'].forEach(t => document.addEventListener(t, e => {
  if (!ui.swallow) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (t === 'click') { ui.swallow = false; clearTimeout(ui.swallowT); }
}, true));

document.addEventListener('click', e => {
  const mi = e.target.closest('.mi');
  if (mi && ui.menu) { e.preventDefault(); pickMenu(+mi.dataset.mi); return; }
  if (e.target.closest('.menu, .menu-scrim')) return;
  const dm = e.target.closest('[data-menu]');
  if (dm) {
    e.preventDefault(); e.stopPropagation();
    const k = dm.dataset.menu;
    if (k === 'groupby') openGroupMenu(dm);
    else if (k.startsWith('ni-')) openModalMenu(k, dm);
    else openIssueMenu(k, dm.dataset.key, dm);
    return;
  }
  const tp = e.target.closest('[data-toggle-proj]');
  if (tp) { e.preventDefault(); e.stopPropagation(); ui.projOpen[tp.dataset.toggleProj] = !ui.projOpen[tp.dataset.toggleProj]; render(); return; }
  const td = e.target.closest('[data-toggle-done]');
  if (td) { ui.doneOpen[td.dataset.toggleDone] = !ui.doneOpen[td.dataset.toggleDone]; render(); return; }
  const tl = e.target.closest('[data-toggle-lane]');
  if (tl) { ui.laneClosed[tl.dataset.toggleLane] = !ui.laneClosed[tl.dataset.toggleLane]; render(); return; }
  const ly = e.target.closest('[data-layout]');
  if (ly) { setLayout(ly.dataset.layout); return; }
  const pal = e.target.closest('[data-pal]');
  if (pal) { const a = pal.dataset.palAct; ui.palette = null; if (a) runAct(a); else { renderOverlays(); go(pal.dataset.pal); } return; }
  const oth = e.target.closest('.opt.other');
  if (oth && !e.target.closest('button')) { $('.other-in', oth).focus(); return; }
  const el = e.target.closest('[data-act]');
  if (el) {
    const a = el.dataset.act;
    if (a === 'close-sheet' && el.tagName === 'A') { ui.connect = null; return; }
    e.preventDefault(); runAct(a, el); return;
  }
  if (e.target.closest('a[href]')) return;
  const hr = e.target.closest('[data-href]');
  if (hr) { go(hr.dataset.href); return; }
});
function runAct(a, el) {
  switch (a) {
    case 'new-issue': openNewIssue(el && el.dataset.status); break;
    case 'palette': ui.palette = { q: '', sel: 0 }; renderOverlays(); break;
    case 'close-palette': ui.palette = null; renderOverlays(); break;
    case 'close-modal': ui.modal = null; renderOverlays(); break;
    case 'create': createIssue(); break;
    case 'connect': startConnect(); break;
    case 'sim-connect': simConnect(); break;
    case 'close-sheet': ui.connect = null; if (parse().v === 'members') render(); else renderOverlays(); Object.values(PEOPLE).forEach(p => delete p.fresh); break;
    case 'answer': answer(el.dataset.r, el.dataset.kind, el.dataset.i !== undefined ? +el.dataset.i : undefined); break;
    case 'undo': if (ui.undo) { const u = ui.undo; ui.undo = null; u(); $$('.toast').forEach(t => t.remove()); } break;
    case 'jump': { const b = $('#req-' + el.dataset.r); if (b) { b.scrollIntoView({ block: 'center', behavior: 'smooth' }); const card = $('.card', b); card.animate([{ boxShadow: '0 0 0 4px #e4e4e8' }, { boxShadow: '0 0 0 0 #e4e4e8' }], { duration: 1200, easing: 'ease-out', delay: 250 }); setTimeout(() => $('textarea, .opt', b)?.focus({ preventScroll: true }), 450); } break; }
    case 'tl-order': {
      ui.tlOrder = ui.tlOrder === 'newest' ? 'oldest' : 'newest'; store.set('zk-tl', ui.tlOrder);
      const draft = $('#comment')?.value || '';
      render();
      if (draft) { $('#comment').value = draft; $('#comment-btn').disabled = !draft.trim(); }
      $('.tl-order')?.focus({ preventScroll: true });
      $('.tl')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      break;
    }
    case 'toggle-answered': ui.answeredOpen = !ui.answeredOpen; render(); break;
    case 'pause': togglePause(); break;
    case 'comment': addComment(); break;
    case 'copy': navigator.clipboard?.writeText(el.dataset.copy).catch(() => { }); toast('Copied', 'copy'); break;
    case 'copy-link': navigator.clipboard?.writeText(location.href).catch(() => { }); toast('Link copied', 'link'); break;
    case 'invite': navigator.clipboard?.writeText('https://zirkular.tail4b2c.ts.net/invite/7f3k-q9xw').catch(() => { }); toast('Invite link copied. It works once, for 7 days.', 'link'); break;
    case 'revoke': toast('Prototype: revoking is not wired', 'x'); break;
  }
}
document.addEventListener('input', e => {
  if (e.target.id === 'menu-q' && ui.menu) { ui.menu.q = e.target.value; ui.menu.active = 0; renderMenuList(); return; }
  if (e.target.id === 'comment') { $('#comment-btn').disabled = !e.target.value.trim(); mentionAutocomplete(e.target); }
  if (e.target.dataset.otherIn) { const b = $(`[data-kind="other"][data-r="${e.target.dataset.otherIn}"]`); if (b) b.disabled = !e.target.value.trim(); }
  if (e.target.dataset.q) { const b = $(`[data-act="answer"][data-r="${e.target.dataset.q}"]`); if (b) b.disabled = !e.target.value.trim(); }
  if (e.target.id === 'pal-q') { ui.palette.q = e.target.value; ui.palette.sel = 0; $('.pal-list').innerHTML = paletteList(); }
  if (e.target.id === 'ni-title' && ui.modal) ui.modal.title = e.target.value;
});
document.addEventListener('mouseover', e => { const k = e.target.closest('.row[data-key], .kcard[data-key]'); ui.hoverKey = k ? k.dataset.key : null; });

// @-mention autocomplete in the comment box
function mentionAutocomplete(ta) {
  const before = ta.value.slice(0, ta.selectionStart);
  const m = before.match(/(^|\s)@(\w*)$/);
  if (!m) { if (ui.menu && ui.menu.kind === 'mention') closeMenu(true); return; }
  const q = m[2];
  if (ui.menu && ui.menu.kind === 'mention') { ui.menu.q = q; ui.menu.active = 0; renderMenuList(); return; }
  openMenu($('.composer'), {
    sig: 'mention', kind: 'mention', search: false, title: 'Mention',
    items: peopleItems(false).map(x => ({ ...x, label: PEOPLE[x.id].short, hint: PEOPLE[x.id].kind === 'agent' ? 'Agent' : '' })),
    onPick: id => {
      const pos = ta.selectionStart, b = ta.value.slice(0, pos).replace(/@(\w*)$/, '@' + P(id).short + ' ');
      ta.value = b + ta.value.slice(pos); ta.focus(); ta.setSelectionRange(b.length, b.length);
      $('#comment-btn').disabled = false;
    }
  });
  ui.menu.q = q; renderMenuList();
}

/* ---------- drag and drop: board cards and list rows ---------- */
let drag = null, pan = null, suppressClick = false;
const ITEM = '.kcard, .lrows > .row';
document.addEventListener('pointerdown', e => {
  const item = e.target.closest(ITEM);
  if (item && !e.target.closest('button, a') && !(e.pointerType === 'mouse' && e.button !== 0)) {
    drag = { card: item, kind: item.classList.contains('kcard') ? 'card' : 'row', key: item.dataset.key, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', active: false };
    if (drag.touch) drag.timer = setTimeout(() => { if (drag && !drag.active) startDrag(); }, 260);
    return;
  }
  const b = e.target.closest('#board');
  if (b && e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('.kcard, button, a')) {
    pan = { b, x: e.clientX, y: e.clientY, sl: b.scrollLeft, st: b.scrollTop, moved: false };
  }
});
document.addEventListener('pointermove', e => {
  if (pan) {
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (!pan.moved && Math.hypot(dx, dy) > 4) { pan.moved = true; document.body.classList.add('panning'); }
    if (pan.moved) { pan.b.scrollLeft = pan.sl - dx; pan.b.scrollTop = pan.st - dy; }
    return;
  }
  if (!drag) return;
  drag.x = e.clientX; drag.y = e.clientY;
  if (!drag.active) {
    const dist = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
    if (drag.touch) { if (dist > 8) { clearTimeout(drag.timer); drag = null; } }
    else if (dist > 4) startDrag();
    return;
  }
  moveDrag();
});
document.addEventListener('pointerup', () => {
  if (pan) { if (pan.moved) { suppressClick = true; setTimeout(() => suppressClick = false, 60); } document.body.classList.remove('panning'); pan = null; }
  if (!drag) return;
  clearTimeout(drag.timer);
  if (drag.active) { suppressClick = true; setTimeout(() => suppressClick = false, 60); endDrag(true); }
  drag = null;
});
document.addEventListener('pointercancel', () => { pan = null; document.body.classList.remove('panning'); if (!drag) return; clearTimeout(drag.timer); if (drag.active) endDrag(false); drag = null; });
document.addEventListener('touchmove', e => { if (drag && drag.active) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest(ITEM)) e.preventDefault(); });
document.addEventListener('click', e => { if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; } }, true);

// FLIP: run a DOM change, then slide every moved card or row from its old place to its new one.
function flip(fn) {
  const root = drag.scroller;
  const els = $$('.kcard, .row, .group-h, .lane-h', root).filter(el => el !== drag.card && !el.classList.contains('drag-ghost'));
  const before = new Map(els.map(el => [el, el.getBoundingClientRect()]));
  fn();
  for (const el of els) {
    if (!el.isConnected) continue;
    const a = before.get(el);
    el.getAnimations().forEach(x => x.cancel());
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
}
function startDrag() {
  const d = drag, r = d.card.getBoundingClientRect();
  hideTip();
  d.rect = r;
  d.origParent = d.card.parentElement; d.origNext = d.card.nextElementSibling;
  d.scroller = d.card.closest('#board') || d.card.closest('.content');
  d.ghost = d.card.cloneNode(true);
  d.ghost.classList.add('drag-ghost'); d.ghost.setAttribute('aria-hidden', 'true');
  Object.assign(d.ghost.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px' });
  document.body.appendChild(d.ghost);
  d.card.classList.add('placeholder');
  d.active = true;
  flip(() => document.body.classList.add('dragging'));
  if (d.touch && navigator.vibrate) navigator.vibrate(8);
  moveDrag();
  const tickScroll = () => {
    if (!drag || !drag.active) return;
    const b = d.scroller;
    if (b) {
      const br = b.getBoundingClientRect(), edge = 56;
      const sx = drag.x < br.left + edge ? -1 : drag.x > br.right - edge ? 1 : 0;
      const sy = drag.y < br.top + edge ? -1 : drag.y > br.bottom - edge ? 1 : 0;
      if (sx || sy) { b.scrollLeft += sx * 9; b.scrollTop += sy * 8; hoverCell(); }
    }
    drag.raf = requestAnimationFrame(tickScroll);
  };
  d.raf = requestAnimationFrame(tickScroll);
}
const isCollapsed = c => c.classList.contains('kcell-done') || c.classList.contains('collapsed');
function hoverCell() {
  const d = drag;
  const el = document.elementFromPoint(d.x, d.y);
  let cont = el && (el.closest('.kcell, .lrows') || el.closest('.lgroup')?.querySelector('.lrows'));
  if (cont && (!d.scroller.contains(cont) || (d.kind === 'card') !== cont.classList.contains('kcell'))) cont = null;
  $$('.kcell.over, .lrows.over').forEach(c => { if (c !== cont) c.classList.remove('over'); });
  if (!cont) return;              // keep the gap where it last was
  cont.classList.add('over');
  d.cell = cont;
  if (isCollapsed(cont)) { if (d.card.isConnected) flip(() => d.card.remove()); return; }
  // Insert the gap before the first sibling whose middle is below the pointer.
  const top = cont.getBoundingClientRect().top;
  const sibs = [...cont.children].filter(c => c !== d.card);
  let before = null;
  for (const c of sibs) { if (d.y < top + c.offsetTop + c.offsetHeight / 2) { before = c; break; } }
  if (d.card.parentElement === cont && d.card.nextElementSibling === before) return;
  flip(() => cont.insertBefore(d.card, before));
}
function moveDrag() {
  const d = drag;
  d.ghost.style.transform = `translate(${d.x - d.x0}px, ${d.y - d.y0}px) rotate(${d.kind === 'card' ? 1.5 : 0}deg)`;
  hoverCell();
}
function flyGhost(ghost, from, target, fade) {
  const tr = target.getBoundingClientRect();
  ghost.style.transition = 'transform .26s cubic-bezier(.22,1,.36,1), opacity .26s, box-shadow .24s';
  ghost.style.boxShadow = '0 1px 1px rgba(24,24,27,.03)';
  ghost.style.transform = `translate(${tr.left - from.left}px, ${tr.top - from.top}px)${fade ? ' scale(.6)' : ''}`;
  if (fade) ghost.style.opacity = '0';
}
function endDrag(commit) {
  const d = drag, i = issue(d.key), ghost = d.ghost, cont = d.cell;
  cancelAnimationFrame(d.raf);
  $$('.kcell.over, .lrows.over').forEach(c => c.classList.remove('over'));
  const restore = () => {
    flip(() => { d.origParent.insertBefore(d.card, d.origNext && d.origNext.parentElement === d.origParent ? d.origNext : null); document.body.classList.remove('dragging'); });
    flyGhost(ghost, d.rect, d.card);
    setTimeout(() => { ghost.remove(); d.card.classList.remove('placeholder'); }, 260);
  };
  if (!commit || !cont) { restore(); return; }
  const lane = cont.dataset.lane, collapsed = isCollapsed(cont);
  let rank = i.rank;
  if (collapsed) rank = Math.min(...ISSUES.map(x => x.rank)) - 1;
  else {
    const prev = d.card.previousElementSibling, next = d.card.nextElementSibling;
    const pr = prev ? issue(prev.dataset.key).rank : null, nr = next ? issue(next.dataset.key).rank : null;
    rank = pr == null && nr == null ? i.rank : pr == null ? nr - 1 : nr == null ? pr + 1 : (pr + nr) / 2;
  }
  const changes = { status: cont.dataset.status, ...(lane && lane !== '_all' ? (ui.boardLanes[lane] || {}) : {}) };
  const differs = Object.entries(changes).some(([f, v]) => i[f] !== v);
  if (!differs && rank === i.rank) { restore(); return; }
  i.rank = rank;
  document.body.classList.remove('dragging');
  setIssue(i, changes, true);
  if (collapsed) {
    const sum = d.kind === 'card' ? $(`.kcell[data-status="done"][data-lane="${lane}"]`) : $('.lgroup[data-status="done"] .group-h');
    if (sum) flyGhost(ghost, d.rect, sum, true); else ghost.style.opacity = '0';
    setTimeout(() => { ghost.remove(); const s = d.kind === 'card' ? $(`.kcell[data-status="done"][data-lane="${lane}"] .done-sum`) : $('.lgroup[data-status="done"] .group-h'); if (s) s.classList.add('kflash'); }, 260);
    toast(`${i.key} moved to Done`);
    return;
  }
  const target = $(`.kcard[data-key="${d.key}"], .lrows > .row[data-key="${d.key}"]`);
  if (!target) { ghost.remove(); return; }
  target.classList.add('placeholder');
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  flyGhost(ghost, d.rect, target);
  setTimeout(() => { ghost.remove(); target.classList.remove('placeholder'); }, 260);
}

/* ---------- tooltips (timestamps) ---------- */
let tipEl = null, tipT = null, tipLast = 0, tipFor = null;
function showTip(t) {
  if (!t.isConnected || (drag && drag.active)) return;
  tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip'); tipEl.textContent = t.dataset.tip;
  document.body.appendChild(tipEl);
  const r = t.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8));
  let top = r.top - h - 6; if (top < 8) top = r.bottom + 6;
  tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
}
function hideTip() { clearTimeout(tipT); if (tipEl) { tipEl.remove(); tipEl = null; tipLast = Date.now(); } tipFor = null; }
document.addEventListener('mouseover', e => {
  const t = e.target.closest('[data-tip]');
  if (!t) { if (tipFor) hideTip(); return; }
  if (t === tipFor) return;
  hideTip(); tipFor = t;
  tipT = setTimeout(() => showTip(t), Date.now() - tipLast < 600 ? 0 : 350);
});
document.addEventListener('focusin', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) { hideTip(); tipFor = t; showTip(t); } });
document.addEventListener('scroll', hideTip, true);
document.addEventListener('pointerdown', hideTip, true);

/* ---------- keyboard ---------- */
let gPending = false;
document.addEventListener('keydown', e => {
  const mod = e.metaKey || e.ctrlKey;
  if (drag && drag.active && e.key === 'Escape') { endDrag(false); drag = null; return; }
  if (ui.menu) {
    const n = menuFiltered().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ui.menu.active = (ui.menu.active + (e.key === 'ArrowDown' ? 1 : -1) + n) % Math.max(n, 1); renderMenuList(); return; }
    if (e.key === 'Enter' || (e.key === 'Tab' && ui.menu.kind === 'mention')) { if (n) { e.preventDefault(); pickMenu(ui.menu.active); } return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); return; }
    if (e.key === 'Tab') { closeMenu(); return; }
    return;
  }
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); ui.palette = ui.palette ? null : { q: '', sel: 0 }; renderOverlays(); return; }
  if (mod && e.key.toLowerCase() === 'b' && parse().v === 'project' && !ui.palette && !ui.modal) { e.preventDefault(); setLayout(ui.layout === 'board' ? 'list' : 'board'); return; }
  if (ui.palette) {
    const items = $$('.pal-item');
    if (e.key === 'Escape') { ui.palette = null; renderOverlays(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!items.length) return; ui.palette.sel = (ui.palette.sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items.forEach((x, k) => x.classList.toggle('on', k === ui.palette.sel)); items[ui.palette.sel].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); items[ui.palette.sel]?.click(); }
    return;
  }
  if (ui.modal) {
    if (e.key === 'Escape') { ui.modal = null; renderOverlays(); }
    if (mod && e.key === 'Enter') { e.preventDefault(); createIssue(); }
    return;
  }
  if (ui.connect) { if (e.key === 'Escape') runAct('close-sheet'); return; }
  if (mod && e.key === 'Enter') {
    if (e.target.id === 'comment') { e.preventDefault(); addComment(); return; }
    const box = e.target.closest('[data-ans]');
    if (box) { e.preventDefault(); const b = $('[data-act="answer"].primary', box); if (b && !b.disabled) b.click(); return; }
  }
  if (e.target.dataset && e.target.dataset.otherIn && e.key === 'Enter') { e.preventDefault(); answer(e.target.dataset.otherIn, 'other'); return; }
  if (typing) { if (e.key === 'Escape') e.target.blur(); return; }
  if (mod || e.altKey) return;
  const r = parse();
  if (gPending) { gPending = false; if (e.key === 'i') go('#/inbox'); if (e.key === 'm') go('#/my'); return; }
  if (e.key === 'g') { gPending = true; setTimeout(() => gPending = false, 900); return; }
  if (e.key === 'c') { e.preventDefault(); openNewIssue(); return; }
  if (e.key === 'Escape') {
    if (r.v === 'issue') { const i = issue(r.a); go(i ? (i.epic ? `#/project/${i.project}/epic/${i.epic}` : `#/project/${i.project}`) : '#/inbox'); }
    else if (r.v === 'inbox' && r.a && isMobile()) go('#/inbox');
    return;
  }
  if (r.v === 'inbox') {
    const ids = [...pendingFor(ME).map(x => x.id), ...(ui.answeredOpen ? REQUESTS.filter(x => x.to === ME && x.state === 'answered').sort((a, b) => a.answer.at - b.answer.at).map(x => x.id) : [])];
    const cur = r.a || (ids[0] ?? null);
    const x = cur && req(cur);
    if (e.key === 'j' || e.key === 'k') { const idx = ids.indexOf(cur); const n = ids[Math.min(ids.length - 1, Math.max(0, idx + (e.key === 'j' ? 1 : -1)))]; if (n) go('#/inbox/' + n); return; }
    if (x && x.state === 'pending') {
      if (x.type === 'approval' && (e.key === 'a' || e.key === 'r')) { answer(x.id, e.key === 'a' ? 'approve' : 'reject'); return; }
      if (x.type === 'choice' && /^[1-9]$/.test(e.key) && +e.key <= x.options.length) { answer(x.id, 'choose', +e.key - 1); return; }
      if (x.type === 'choice' && +e.key === x.options.length + 1) { e.preventDefault(); $(`[data-other-in="${x.id}"]`)?.focus(); return; }
      if (x.type === 'question' && e.key === 'Enter') { e.preventDefault(); $('[data-q]')?.focus(); return; }
    }
    return;
  }
  // S / A / L / E open the property menus for the open issue, or the hovered row or card.
  const menuKey = { s: 'status', a: 'assignee', l: 'labels', e: 'epic' }[e.key];
  if (menuKey) {
    const key = r.v === 'issue' ? r.a : ui.hoverKey;
    if (key) {
      e.preventDefault();
      const scope = r.v === 'issue' ? (isMobile() ? $('.mprops') : $('.props')) : $(`.row[data-key="${key}"], .kcard[data-key="${key}"]`);
      const anchor = scope && ($(`[data-menu="${menuKey}"]`, scope) || scope);
      if (anchor) openIssueMenu(menuKey, key, anchor);
      return;
    }
  }
  const rows = $$('.content .row');
  if (rows.length && (e.key === 'j' || e.key === 'k' || e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    ui.sel = Math.min(rows.length - 1, Math.max(0, ui.sel + (e.key === 'j' || e.key === 'ArrowDown' ? 1 : -1)));
    rows.forEach((x, k) => x.classList.toggle('sel', k === ui.sel));
    rows[ui.sel].scrollIntoView({ block: 'nearest' });
    ui.hoverKey = rows[ui.sel].dataset.key;
    return;
  }
  if (e.key === 'Enter' && ui.sel >= 0 && rows[ui.sel]) { rows[ui.sel].click(); return; }
  if (r.v === 'issue' && e.key === 'p') togglePause();
});

setInterval(() => { const ex = $('#expiry'); if (ex && ui.connect && !ui.connect.done) { const left = Math.max(0, ui.connect.expires - Date.now()); ex.textContent = `Expires in ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`; } }, 1000);
window.addEventListener('hashchange', () => { ui.palette = null; closeMenu(true); render(); });
window.addEventListener('resize', (() => { let w = !isMobile(); return () => { if (ui.menu && ui.menu.kind !== 'mention') closeMenu(true); const n = !isMobile(); if (n !== w) { w = n; render(); } }; })());
render();
