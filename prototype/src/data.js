// Synthetic demo data. Times are minutes before "now".
const ME = 'u1';

const GLYPHS = {
  orbit: '<circle cx="10" cy="10" r="5.2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="15.4" cy="4.8" r="2.1" fill="currentColor"/>',
  stack: '<rect x="3.5" y="4" width="13" height="2.8" rx="1.4" fill="currentColor"/><rect x="3.5" y="8.6" width="9.5" height="2.8" rx="1.4" fill="currentColor"/><rect x="3.5" y="13.2" width="6" height="2.8" rx="1.4" fill="currentColor"/>',
  grid: '<circle cx="5" cy="5" r="1.7" fill="currentColor"/><circle cx="10" cy="5" r="1.7" fill="currentColor"/><circle cx="15" cy="5" r="1.7" fill="currentColor"/><circle cx="5" cy="10" r="1.7" fill="currentColor"/><circle cx="10" cy="10" r="1.7" fill="currentColor"/><circle cx="5" cy="15" r="1.7" fill="currentColor"/>',
  star: '<path d="M10 2.8l1.7 5.5 5.5 1.7-5.5 1.7L10 17.2l-1.7-5.5L2.8 10l5.5-1.7z" fill="currentColor"/>'
};

const PEOPLE = {
  u1: { id: 'u1', kind: 'human', name: 'Unai Esteibar', short: 'Unai', ini: 'UE', role: 'Admin' },
  u2: { id: 'u2', kind: 'human', name: 'Ane Goikoetxea', short: 'Ane', ini: 'AG', role: 'Member' },
  a1: { id: 'a1', kind: 'agent', name: 'Tenex', short: 'Tenex', glyph: 'orbit' },
  a2: { id: 'a2', kind: 'agent', name: 'Forge', short: 'Forge', glyph: 'stack' },
  a3: { id: 'a3', kind: 'agent', name: 'Scout', short: 'Scout', glyph: 'grid' }
};

const PROJECTS = [
  { id: 'p1', name: 'Zirkular', key: 'ZIR' },
  { id: 'p2', name: 'uirefs', key: 'REF' }
];

const EPICS = [
  { id: 'e1', project: 'p1', name: 'Change log & sync' },
  { id: 'e2', project: 'p1', name: 'Agent API' },
  { id: 'e3', project: 'p1', name: 'Web app' },
  { id: 'e4', project: 'p1', name: 'Inbox' },
  { id: 'e5', project: 'p2', name: 'Search' },
  { id: 'e6', project: 'p2', name: 'Ingestion' }
];

let LABELS = ['backend', 'frontend', 'design', 'bug', 'docs', 'infra'];

const STATUS = [
  ['in_review', 'In review'], ['in_progress', 'In progress'], ['todo', 'Todo'],
  ['backlog', 'Backlog'], ['done', 'Done'], ['canceled', 'Canceled']
];
const ST = Object.fromEntries(STATUS);
const STATUS_FLOW = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled'];

// [key, project, epic, title, status, assignee, labels, updated, creator]
const RAW = [
  ['ZIR-1', 'p1', null, 'Repository and CI skeleton for the Rust binary', 'done', 'a2', ['backend'], 8640, 'u1'],
  ['ZIR-2', 'p1', 'e1', 'Storage adapter trait with a SQLite implementation', 'done', 'a2', ['backend'], 1100, 'u1'],
  ['ZIR-3', 'p1', 'e1', 'Append-only changes table with a monotonic seq', 'done', 'a2', ['backend'], 5760, 'u1'],
  ['ZIR-4', 'p1', null, 'Email and password sign-in with invite links', 'in_review', 'a1', ['backend'], 95, 'u1'],
  ['ZIR-5', 'p1', 'e1', 'SSE endpoint that streams changes after a cursor', 'in_progress', 'a2', ['backend'], 42, 'u1'],
  ['ZIR-6', 'p1', 'e3', 'IndexedDB store and delta apply in the web client', 'in_progress', 'a1', ['frontend'], 18, 'u2'],
  ['ZIR-7', 'p1', 'e3', 'Issue list with keyboard navigation', 'todo', 'u2', ['frontend', 'design'], 300, 'u2'],
  ['ZIR-8', 'p1', 'e2', 'GET /me/events with a cursor and typed events', 'in_progress', 'a3', ['backend'], 64, 'u1'],
  ['ZIR-9', 'p1', 'e2', 'MCP server on top of the REST API', 'todo', 'a3', ['backend'], 180, 'u1'],
  ['ZIR-10', 'p1', 'e2', 'Connect flow: one-time code and POST /connect', 'todo', 'u1', ['backend', 'design'], 1440, 'u1'],
  ['ZIR-11', 'p1', 'e4', 'Request types: question, choice and approval', 'todo', 'a1', ['backend'], 720, 'u1'],
  ['ZIR-12', 'p1', 'e1', 'Change-log schema for history, feeds and sync', 'in_review', 'a2', ['backend'], 25, 'u1'],
  ['ZIR-13', 'p1', 'e4', 'Inbox counter in the sidebar and tab bar', 'backlog', null, ['frontend'], 2880, 'u2'],
  ['ZIR-14', 'p1', 'e1', 'Postgres implementation of the storage adapter', 'backlog', null, ['backend'], 4320, 'u1'],
  ['ZIR-15', 'p1', 'e4', 'Inbox order and grouping', 'in_progress', 'a1', ['design'], 60, 'u1'],
  ['ZIR-16', 'p1', 'e3', 'Agent profile with name and avatar', 'todo', 'u2', ['frontend'], 900, 'u2'],
  ['ZIR-17', 'p1', 'e2', 'Labels over REST', 'done', 'a3', ['backend'], 300, 'u1'],
  ['ZIR-20', 'p1', 'e3', 'Seed script with demo data', 'done', 'u2', ['frontend'], 130, 'u2'],
  ['ZIR-18', 'p1', 'e3', 'PWA manifest and install prompt', 'backlog', 'u1', ['frontend'], 5000, 'u1'],
  ['ZIR-19', 'p1', null, 'Spike: ElectricSQL for sync', 'canceled', 'u1', [], 6000, 'u1'],
  ['REF-21', 'p2', 'e5', 'Rank tag matches above description matches', 'in_progress', 'a3', ['backend'], 180, 'u1'],
  ['REF-22', 'p2', 'e6', 'Thumbnail cache for list views', 'todo', 'a2', ['backend'], 1300, 'u1'],
  ['REF-23', 'p2', 'e6', 'Detect duplicates when saving a reference', 'backlog', 'u1', ['backend'], 7000, 'u1'],
  ['REF-24', 'p2', 'e5', 'Filter search results by type', 'done', 'a3', ['frontend'], 3000, 'u2'],
  ['REF-25', 'p2', 'e6', 'Ingestion fails on X posts with video', 'in_review', 'a1', ['bug'], 40, 'u2']
];

const DESCS = {
  'ZIR-12': '<p>One table is the source for three things: the history of each issue, the event feed of each actor, and the sync of the web client.</p><p>Every write appends one row. Clients and agents read forward from a cursor, so <code>seq</code> must be monotonic and gapless.</p>',
  'ZIR-9': '<p>Expose the same operations as the REST API as MCP tools, one tool per operation. No logic of its own: it calls the API with the agent token.</p>',
  'ZIR-15': '<p>Decide how requests are ordered in the inbox, and whether they group by issue or by agent.</p>',
  'REF-21': '<p>A tag hit and a description hit score the same today. Searches for a concept return weak matches first.</p>'
};

const REQUESTS = [
  { id: 'r1', issue: 'ZIR-12', from: 'a2', to: 'u1', type: 'approval', at: 24,
    title: 'Approve the change-log schema',
    body: '<p>One <code>changes</code> table: <code>seq</code> (the cursor), <code>actor</code>, <code>entity</code>, <code>entity_id</code>, <code>op</code>, <code>data</code> (JSON diff) and <code>at</code>.</p><p>Feeds filter by relevance at read time, so a write is always one insert. If you approve, I merge the migration. If not, tell me what to change.</p>',
    state: 'pending' },
  { id: 'r2', issue: 'ZIR-15', from: 'a1', to: 'u1', type: 'choice', at: 58,
    title: 'How should the inbox order requests?',
    body: '<p>An agent blocks while it waits, so waiting time matters more than recency.</p>',
    options: [
      { label: 'Oldest first: the agent that has waited longest comes first', rec: true },
      { label: 'Newest first' },
      { label: 'Group by issue, then oldest first' }
    ],
    state: 'pending' },
  { id: 'r3', issue: 'REF-21', from: 'a3', to: 'u1', type: 'question', at: 175,
    title: 'Which tags should rank above description matches?',
    body: '<p>I can boost only <code>concept:</code> tags, all tags, or a list you give me.</p>',
    state: 'pending' },
  { id: 'r4', issue: 'REF-25', from: 'a1', to: 'u2', type: 'approval', at: 38,
    title: 'Retry failed video downloads with the yt-dlp fallback?',
    body: '<p>The main downloader fails on 4 of 9 test posts. The fallback fixes all of them, but adds 3 s per post.</p>',
    state: 'pending' },
  { id: 'r5', issue: 'ZIR-3', from: 'a2', to: 'u1', type: 'approval', at: 5900,
    title: 'Use one SQLite file in WAL mode?',
    body: '<p>WAL lets readers keep reading while one writer appends.</p>',
    state: 'answered', answer: { kind: 'approve', note: 'Yes. Keep the path configurable.', at: 5880 } }
];

// Handcrafted histories. Each event: {t, by, at, ...}
const HIST = {
  'ZIR-12': [
    { t: 'created', by: 'u1', at: 2880 },
    { t: 'epic', by: 'u1', at: 2880, to: 'e1' },
    { t: 'assign', by: 'u1', at: 2870, to: 'a2' },
    { t: 'status', by: 'a2', at: 1500, from: 'todo', to: 'in_progress' },
    { t: 'comment', by: 'a2', at: 1490, text: '<p>Starting from ZIR-3. The open question is whether feeds are stored per actor or filtered on read. I will try filter-on-read first: it keeps each write to one insert.</p>' },
    { t: 'comment', by: 'u2', at: 900, text: '<p>Filter-on-read sounds right for v1, @{a2}. Make sure <code>seq</code> has no gaps under concurrent writes, because clients use it as their cursor.</p>' },
    { t: 'comment', by: 'a2', at: 120, text: '<p>No gaps with one writer: SQLite serializes writes, and on Postgres <code>seq</code> comes from one sequence inside the same transaction. With 10k changes, reading one actor\u2019s feed takes 4 ms.</p>' },
    { t: 'status', by: 'a2', at: 30, from: 'in_progress', to: 'in_review' },
    { t: 'request', by: 'a2', at: 24, req: 'r1' }
  ],
  'ZIR-9': [
    { t: 'created', by: 'u1', at: 4300 },
    { t: 'assign', by: 'u1', at: 4290, to: 'a3' },
    { t: 'status', by: 'a3', at: 1400, from: 'backlog', to: 'todo' },
    { t: 'comment', by: 'a3', at: 300, text: '<p>I can start as soon as the REST routes for issues and comments are stable.</p>' },
    { t: 'paused', by: 'u1', at: 180 },
    { t: 'comment', by: 'u1', at: 179, text: '<p>Pausing until ZIR-8 lands. @{a3}, the MCP tools should mirror the final event types.</p>' }
  ],
  'ZIR-15': [
    { t: 'created', by: 'u1', at: 1500 },
    { t: 'assign', by: 'u1', at: 1490, to: 'a1' },
    { t: 'status', by: 'a1', at: 300, from: 'todo', to: 'in_progress' },
    { t: 'comment', by: 'a1', at: 90, text: '<p>I drafted three orders and asked @{u1} which one to build.</p>' },
    { t: 'request', by: 'a1', at: 58, req: 'r2' }
  ],
  'REF-21': [
    { t: 'created', by: 'u1', at: 2000 },
    { t: 'assign', by: 'u1', at: 1990, to: 'a3' },
    { t: 'status', by: 'a3', at: 600, from: 'todo', to: 'in_progress' },
    { t: 'request', by: 'a3', at: 175, req: 'r3' }
  ],
  'REF-25': [
    { t: 'created', by: 'u2', at: 900 },
    { t: 'label', by: 'u2', at: 900, to: 'bug' },
    { t: 'assign', by: 'u2', at: 890, to: 'a1' },
    { t: 'status', by: 'a1', at: 400, from: 'todo', to: 'in_progress' },
    { t: 'status', by: 'a1', at: 41, from: 'in_progress', to: 'in_review' },
    { t: 'request', by: 'a1', at: 38, req: 'r4' }
  ],
  'ZIR-3': [
    { t: 'created', by: 'u1', at: 7000 },
    { t: 'assign', by: 'u1', at: 6990, to: 'a2' },
    { t: 'status', by: 'a2', at: 6000, from: 'todo', to: 'in_progress' },
    { t: 'request', by: 'a2', at: 5900, req: 'r5' },
    { t: 'status', by: 'a2', at: 5760, from: 'in_progress', to: 'done' }
  ]
};

const ISSUES = RAW.map(([key, project, epic, title, status, assignee, labels, updated, creator]) => {
  let history = HIST[key];
  if (!history) {
    const c = updated + 600 + (key.length * 97) % 900;
    history = [{ t: 'created', by: creator, at: c }];
    if (assignee) history.push({ t: 'assign', by: creator, at: c - 5, to: assignee });
    const idx = STATUS_FLOW.indexOf(status);
    if (idx > 1 && status !== 'canceled') history.push({ t: 'status', by: assignee || creator, at: updated, from: 'todo', to: status });
    if (status === 'canceled') history.push({ t: 'status', by: creator, at: updated, from: 'backlog', to: 'canceled' });
  }
  return {
    key, project, epic, title, status, assignee, labels, updated, creator,
    paused: key === 'ZIR-9' ? { by: 'u1', at: 180 } : null,
    desc: DESCS[key] || '',
    history
  };
});
