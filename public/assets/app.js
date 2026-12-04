// Zyron HQ: team board, chat, files and character profiles.
// Live data comes from Supabase (see README). With no Supabase settings in
// config.js it runs as a local demo so you can try everything first.
{
  'use strict';
  const cfg = window.ZYRON_CONFIG || {};
  const DEMO = !cfg.supabaseUrl || !cfg.supabaseKey || /YOUR-/.test(String(cfg.supabaseUrl) + String(cfg.supabaseKey));
  const A = window.Avatar;
  const root = document.getElementById('app');
  const toastBox = document.getElementById('toasts');
  const MAX_FILE = 25 * 1024 * 1024;
  const CHANNELS = [['important', 'Important'], ['general', 'General'], ['clients', 'Clients'], ['ideas', 'Ideas']];
  const STATUSES = [['todo', 'To do'], ['doing', 'In progress'], ['review', 'Review'], ['done', 'Done']];
  const PRIORITIES = [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
  const ROLES = ['Creative director', 'Graphic designer', 'Web developer', 'App developer', 'Social media', 'Photo and video', 'Sales and clients', 'Admin and finance', 'Marketing'];
  const VIEWS = [['board', 'Tasks'], ['chat', 'Chat'], ['files', 'Files'], ['team', 'Crew'], ['me', 'My character']];

  // ---------- helpers ----------
  // Every string passed to h() becomes TEXT, never HTML. Only `svg` takes
  // markup, and it is only ever fed Avatar.svg() or the fixed icons below.
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'svg') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
    return el;
  }
  const $ = (s, r = document) => r.querySelector(s);
  const pad = (n) => String(n).padStart(2, '0');
  const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => localDate(new Date());
  const fmtTime = (iso) => new Date(iso).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
  const fmtDay = (iso) => {
    const ld = localDate(new Date(iso));
    if (ld === today()) return 'Today';
    const y = new Date(); y.setDate(y.getDate() - 1);
    if (ld === localDate(y)) return 'Yesterday';
    return new Date(iso).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' });
  };
  const fmtDue = (s) => { if (!s) return ''; const [Y, M, D] = s.split('-').map(Number); return new Date(Y, M - 1, D).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' }); };
  const fmtSize = (b) => (b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1) + ' MB');
  const isImage = (f) => /^image\/(png|jpe?g|gif|webp)$/i.test(f.mime || '');
  const ext = (name) => ((name.split('.').pop() || 'file').slice(0, 4)).toUpperCase();
  function toast(text, kind = '') {
    const t = h('div', { class: 'toast ' + kind, text });
    toastBox.append(t);
    setTimeout(() => t.remove(), kind === 'err' ? 6000 : 3200);
  }
  const errText = (e) => (e && (e.message || e.error_description)) || 'Something went wrong. Please try again.';

  const svgIcon = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  const ICON = {
    board: svgIcon('<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>'),
    chat: svgIcon('<path d="M4 5h16v11H9l-5 4z"/>'),
    files: svgIcon('<path d="M4 6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>'),
    team: svgIcon('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/>'),
    me: svgIcon('<path d="M12 2.5l2.6 6.2 6.6.5-5 4.4 1.6 6.6L12 16.6l-5.8 3.6 1.6-6.6-5-4.4 6.6-.5z"/>'),
    clip: svgIcon('<path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7-7L13 4.5a3.4 3.4 0 0 1 4.8 4.8l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>'),
    plus: svgIcon('<path d="M12 5v14M5 12h14"/>'),
    send: svgIcon('<path d="M4 12l16-8-6 16-2.5-6.5z"/>'),
    upload: svgIcon('<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'),
    out: svgIcon('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'),
    dice: svgIcon('<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>')
  };
  const LOGO = '<svg viewBox="-70 -70 140 140" aria-hidden="true"><g fill="currentColor">' + [
    'matrix(0.345116,0.16093,-0.16093,0.345116,0,-44.099)', 'matrix(-0.046407,0.377955,-0.377955,-0.046407,39.232,-15.592)',
    'matrix(-0.373797,0.0726587,-0.0726587,-0.373797,24.244,30.526)', 'matrix(-0.184612,-0.333049,0.333049,-0.184612,-24.244,30.526)',
    'matrix(0.2597,-0.278494,0.278494,0.2597,-39.232,-15.592)'
  ].map((m) => `<path d="M0,-56 C3.33,-24 16.67,-5.33 40,0 C16.67,5.33 3.33,24 0,56 C-3.33,24 -16.67,5.33 -40,0 C-16.67,-5.33 -3.33,-24 0,-56Z" transform="${m}"/>`).join('') + '</g></svg>';
  const GLOBE = '<svg class="globe" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="#9FD3FF" stroke-opacity=".3" stroke-width="1.2"><circle cx="200" cy="180" r="150"/><ellipse cx="200" cy="180" rx="70" ry="150"/><ellipse cx="200" cy="180" rx="120" ry="150"/><ellipse cx="200" cy="180" rx="150" ry="55"/><ellipse cx="200" cy="180" rx="150" ry="105"/><path d="M50 180h300"/></g><path d="M-20 330 C120 290 240 300 420 230" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none"/><path d="M-20 352 C140 312 260 332 420 262" stroke="#9FD3FF" stroke-opacity=".35" stroke-width="1.2" fill="none"/><path d="M-20 370 C160 340 280 350 420 300" stroke="#fff" stroke-opacity=".18" stroke-width="3" fill="none"/></svg>';
  const chromeArrow = (dir, id) => `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".48" stop-color="#E3E6EE"/><stop offset=".52" stop-color="#AEB4C6"/><stop offset="1" stop-color="#F2F3F8"/></linearGradient></defs><path d="${dir === 'l' ? 'M34 6 L10 24 L34 42 Q28 24 34 6Z' : 'M14 6 L38 24 L14 42 Q20 24 14 6Z'}" fill="url(#${id})" stroke="#6E7591" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

  // ---------- state ----------
  const S = {
    user: null, me: null, ready: false, entering: false, onboarding: false,
    profiles: new Map(), tasks: new Map(), files: new Map(), msgs: [],
    online: new Set(), typing: new Map(), unread: { important: 0, general: 0, clients: 0, ideas: 0 },
    view: 'board', channel: 'general', filter: 'all', q: '', live: false, pendingFile: null, draft: null, slot: 0
  };
  const nameOf = (id) => (S.profiles.get(id) || {}).display_name || 'Someone';
  const headEl = (id, cls = '') => {
    const p = S.profiles.get(id);
    return h('span', { class: 'head ' + cls, svg: A.svg(p ? p.avatar : null, { mode: 'head', label: p ? p.display_name : 'Someone' }) });
  };

  // ---------- data layer: Supabase ----------
  function supaApi() {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    let uid = null, pres = null, dbch = null;
    const urls = new Map();
    const must = (r) => { if (r.error) throw r.error; return r.data; };
    const back = location.origin + location.pathname;
    return {
      demo: false,
      me: () => uid,
      async init() { const { data } = await sb.auth.getSession(); uid = data.session ? data.session.user.id : null; return data.session ? data.session.user : null; },
      onAuth(cb) { sb.auth.onAuthStateChange((ev, session) => { uid = session ? session.user.id : null; setTimeout(() => cb(ev, session ? session.user : null), 0); }); },
      async signIn(email, password) { must(await sb.auth.signInWithPassword({ email, password })); },
      async signUp(email, password, name) { return must(await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: back } })); },
      async signOut() { if (pres) sb.removeChannel(pres); if (dbch) sb.removeChannel(dbch); await sb.auth.signOut(); },
      async resetPassword(email) { must(await sb.auth.resetPasswordForEmail(email, { redirectTo: back })); },
      async updatePassword(password) { must(await sb.auth.updateUser({ password })); },
      async isMember() { return !!must(await sb.rpc('is_member')); },
      async loadAll() {
        const [p, t, f, m] = await Promise.all([
          sb.from('profiles').select('*'),
          sb.from('tasks').select('*').order('created_at'),
          sb.from('files').select('*').order('created_at', { ascending: false }).limit(500),
          sb.from('messages').select('*').order('created_at', { ascending: false }).limit(400)
        ]);
        return { profiles: must(p), tasks: must(t), files: must(f), messages: must(m).reverse() };
      },
      async saveProfile(row) { return must(await sb.from('profiles').upsert({ id: uid, ...row }).select().single()); },
      async createTask(t) { return must(await sb.from('tasks').insert({ ...t, created_by: uid }).select().single()); },
      async updateTask(id, patch) { return must(await sb.from('tasks').update(patch).eq('id', id).select().single()); },
      async deleteTask(id) {
        const r = await sb.from('tasks').delete({ count: 'exact' }).eq('id', id);
        if (r.error) throw r.error;
        if (r.count === 0) throw new Error('Only the person who created or is assigned this task can delete it.');
      },
      async sendMessage(channel, body, file_id) { return must(await sb.from('messages').insert({ channel, body, file_id: file_id || null, user_id: uid }).select().single()); },
      async deleteMessage(id) { must(await sb.from('messages').delete().eq('id', id)); },
      async uploadFile(file, task_id) {
        const safe = (file.name || 'file').replace(/[^\w.\-]+/g, '_').slice(-80) || 'file';
        const path = `${uid}/${crypto.randomUUID()}-${safe}`;
        const up = await sb.storage.from('team-files').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
        if (up.error) throw up.error;
        const r = await sb.from('files').insert({ path, name: (file.name || 'file').slice(0, 200), size: file.size, mime: (file.type || '').slice(0, 120), task_id: task_id || null, uploaded_by: uid }).select().single();
        if (r.error) { await sb.storage.from('team-files').remove([path]); throw r.error; }
        return r.data;
      },
      async fileUrl(row) {
        const c = urls.get(row.path);
        if (c && c.exp > Date.now()) return c.url;
        const d = must(await sb.storage.from('team-files').createSignedUrl(row.path, 3600));
        urls.set(row.path, { url: d.signedUrl, exp: Date.now() + 3300e3 });
        return d.signedUrl;
      },
      async linkFile(id, task_id) { return must(await sb.from('files').update({ task_id: task_id || null }).eq('id', id).select().single()); },
      async deleteFile(row) {
        const s = await sb.storage.from('team-files').remove([row.path]);
        if (s.error) throw s.error;
        must(await sb.from('files').delete().eq('id', row.id));
      },
      subscribe(onRow, onLive) {
        dbch = sb.channel('hq-db');
        for (const table of ['tasks', 'messages', 'files', 'profiles']) dbch.on('postgres_changes', { event: '*', schema: 'public', table }, (p) => onRow(table, p.eventType, p.new, p.old));
        dbch.subscribe((st) => onLive(st === 'SUBSCRIBED'));
      },
      presence(onOnline, onTyping) {
        pres = sb.channel('hq-presence', { config: { private: true, presence: { key: uid } } });
        pres.on('presence', { event: 'sync' }, () => onOnline(new Set(Object.keys(pres.presenceState()))));
        pres.on('broadcast', { event: 'typing' }, ({ payload }) => onTyping(payload));
        pres.subscribe(async (st) => { if (st === 'SUBSCRIBED') await pres.track({ at: Date.now() }); });
      },
      typing(channel) { if (pres) pres.send({ type: 'broadcast', event: 'typing', payload: { uid, channel } }); }
    };
  }

  // ---------- data layer: local demo ----------
  function demoApi() {
    const uid = 'demo-me';
    const t0 = Date.now();
    const iso = (msAgo) => new Date(t0 - msAgo).toISOString();
    const day = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return localDate(x); };
    const sample = [
      { id: 'demo-t', display_name: 'Thabo (sample)', role: 'Web developer', avatar: { hat: 'backwards', hatColor: 'blue', hair: 'waves', skin: 's2', mood: 'smirk', top: 'jersey', topColor: 'black', bottom: 'jorts', bottomColor: 'denim', shoes: 'lows', shoeColor: 'white', neck: 'chain', ears: 'studs', eyes: 'none', extra: 'bands' } },
      { id: 'demo-l', display_name: 'Lerato (sample)', role: 'Graphic designer', avatar: { hat: 'none', hair: 'braids', hairColor: 'burgundy', skin: 's5', mood: 'grin', top: 'velour', topColor: 'pink', bottom: 'trackpants', bottomColor: 'pink', shoes: 'skate', shoeColor: 'white', eyes: 'tinted', ears: 'hoops', neck: 'phone' } },
      { id: 'demo-n', display_name: 'Naledi (sample)', role: 'Social media', avatar: { hat: 'jester', hatColor: 'black', hair: 'twists', hairColor: 'frosted', skin: 's3', mood: 'chill', top: 'layered', topColor: 'white', bottom: 'jeans', bottomColor: 'lightwash', shoes: 'hightops', shoeColor: 'red', eyes: 'shield', extra: 'grillz' } }
    ];
    const db = { profiles: new Map(sample.map((p) => [p.id, p])), tasks: new Map(), files: new Map(), messages: [] };
    [['Logo concepts for the bakery client', 'todo', 'high', 'demo-l', day(2)], ['Build the Launch website template', 'doing', 'high', 'demo-t', day(5)],
     ['December content calendar', 'doing', 'medium', 'demo-n', day(3)], ['Print-ready business cards', 'review', 'medium', 'demo-l', day(-1)],
     ['Set up our Google Business Profile', 'done', 'low', 'demo-n', null]]
      .forEach(([title, status, priority, assignee, due_date], i) => db.tasks.set('dt' + i, { id: 'dt' + i, title, description: '', status, priority, assignee, due_date, created_by: assignee, created_at: iso((5 - i) * 864e5), updated_at: iso(0) }));
    db.messages.push(
      { id: 'dm1', channel: 'general', user_id: 'demo-l', body: 'Morning crew! Bakery logo concepts are on the board.', file_id: null, created_at: iso(3 * 36e5) },
      { id: 'dm2', channel: 'general', user_id: 'demo-t', body: "Nice. I'll start the site once the colours are locked.", file_id: null, created_at: iso(2.5 * 36e5) },
      { id: 'dm3', channel: 'ideas', user_id: 'demo-n', body: 'What if we post a before-and-after every Friday?', file_id: null, created_at: iso(20 * 36e5) }
    );
    let onRow = () => {};
    const emit = (t, type, row, old) => setTimeout(() => onRow(t, type, row, old || {}), 50);
    const nid = () => 'd' + Math.random().toString(36).slice(2, 10);
    const stamp = () => new Date().toISOString();
    return {
      demo: true,
      me: () => uid,
      async init() { return null; },
      onAuth() {},
      async signIn() { throw new Error('Demo mode: connect Supabase to sign in for real.'); },
      async signUp() { throw new Error('Demo mode: connect Supabase to create accounts.'); },
      async signOut() { location.reload(); },
      async resetPassword() { throw new Error('Demo mode.'); },
      async updatePassword() { throw new Error('Demo mode.'); },
      async isMember() { return true; },
      async loadAll() { return { profiles: [...db.profiles.values()], tasks: [...db.tasks.values()], files: [...db.files.values()], messages: [...db.messages] }; },
      async saveProfile(row) { const had = db.profiles.has(uid); const p = { id: uid, ...row, updated_at: stamp() }; db.profiles.set(uid, p); emit('profiles', had ? 'UPDATE' : 'INSERT', p); return p; },
      async createTask(t) { const r = { id: nid(), description: '', status: 'todo', priority: 'medium', assignee: null, due_date: null, ...t, created_by: uid, created_at: stamp(), updated_at: stamp() }; db.tasks.set(r.id, r); emit('tasks', 'INSERT', r); return r; },
      async updateTask(id, patch) { const r = { ...db.tasks.get(id), ...patch, updated_at: stamp() }; db.tasks.set(id, r); emit('tasks', 'UPDATE', r); return r; },
      async deleteTask(id) { const r = db.tasks.get(id); if (r && r.created_by !== uid && r.assignee !== uid) throw new Error('Only the person who created or is assigned this task can delete it.'); db.tasks.delete(id); emit('tasks', 'DELETE', {}, { id }); },
      async sendMessage(channel, body, file_id) { const r = { id: nid(), channel, user_id: uid, body, file_id: file_id || null, created_at: stamp() }; db.messages.push(r); emit('messages', 'INSERT', r); return r; },
      async deleteMessage(id) { db.messages = db.messages.filter((m) => m.id !== id); emit('messages', 'DELETE', {}, { id }); },
      async uploadFile(file, task_id) { const r = { id: nid(), path: 'demo/' + file.name, name: file.name, size: file.size, mime: file.type || '', task_id: task_id || null, uploaded_by: uid, created_at: stamp(), _url: URL.createObjectURL(file) }; db.files.set(r.id, r); emit('files', 'INSERT', r); return r; },
      async fileUrl(row) { const r = db.files.get(row.id) || row; return r._url || ''; },
      async linkFile(id, task_id) { const r = { ...db.files.get(id), task_id: task_id || null }; db.files.set(id, r); emit('files', 'UPDATE', r); return r; },
      async deleteFile(row) { db.files.delete(row.id); emit('files', 'DELETE', {}, { id: row.id }); },
      subscribe(fn, onLive) { onRow = fn; onLive(true); },
      presence(onOnline) { onOnline(new Set([uid, 'demo-l', 'demo-t'])); },
      typing() {}
    };
  }

  const api = DEMO ? demoApi() : supaApi();

  // ---------- realtime ----------
  function onRow(table, type, row, old) {
    if (table === 'profiles' && row && row.id) {
      S.profiles.set(row.id, row);
      if (row.id === api.me()) S.me = row;
      refresh(['team', 'board', 'chat', 'files'], true);
      renderChrome();
    }
    if (table === 'tasks') {
      if (type === 'DELETE') S.tasks.delete(old.id); else if (row && row.id) S.tasks.set(row.id, row);
      refresh(['board', 'team', 'files']);
    }
    if (table === 'files') {
      if (type === 'DELETE') S.files.delete(old.id); else if (row && row.id) S.files.set(row.id, { ...(S.files.get(row.id) || {}), ...row });
      refresh(['files', 'board']);
      refreshTaskDialog();
      if (S.view === 'chat') renderMsgs();
    }
    if (table === 'messages') {
      if (type === 'DELETE') S.msgs = S.msgs.filter((m) => m.id !== old.id);
      else if (row && row.id && !S.msgs.some((m) => m.id === row.id)) {
        S.msgs.push(row);
        S.msgs.sort((a, b) => a.created_at.localeCompare(b.created_at));
        if (row.user_id !== api.me() && !(S.view === 'chat' && S.channel === row.channel && document.visibilityState === 'visible')) {
          S.unread[row.channel] = (S.unread[row.channel] || 0) + 1;
          renderChrome();
        }
      }
      if (S.view === 'chat') { renderMsgs(); renderChannels(); }
    }
  }
  function onOnline(set) { S.online = set; renderChrome(); refresh(['team']); if (S.view === 'chat') renderPeople(); }
  function onTyping(p) {
    if (!p || typeof p.uid !== 'string' || p.uid === api.me()) return;
    S.typing.set(p.uid, { channel: String(p.channel), at: Date.now() });
    renderTyping();
    setTimeout(renderTyping, 4200);
  }
  function setLive(on) { S.live = on; const el = $('#live'); if (el) { el.classList.toggle('on', on); el.title = on ? 'Live' : 'Reconnecting…'; } }
  function refresh(views, soft) {
    if (!S.ready || !views.includes(S.view) || (soft && S.view === 'me')) return;
    if (S.view === 'chat') renderMsgs(); else renderView();
  }

  // ---------- auth screens ----------
  function lineup() {
    const looks = [A.random(), A.random(), A.random()];
    return h('div', { class: 'lineup' }, h('span', { svg: A.svg(looks[0]) }), h('span', { class: 'mid', svg: A.svg(looks[1]) }), h('span', { svg: A.svg(looks[2]) }));
  }
  function authArt() {
    return h('div', { class: 'auth-art stage', svg: GLOBE },
    );
  }
  function renderAuth(mode = 'signin', note) {
    S.ready = false;
    root.className = '';
    const art = authArt();
    art.append(h('div', { class: 'copy' }, h('h1', { text: 'Zyron HQ' }), h('p', { text: 'Tasks, chat and files for the crew, all in one place. Pick your character and get to work.' })), lineup());
    const msg = h('p', { class: 'msg hidden', role: 'status' });
    const say = (kind, text) => { msg.className = 'msg ' + kind; msg.textContent = text; };
    let form;
    if (DEMO) {
      form = h('div', { class: 'auth-form' },
        h('h2', { text: 'Demo mode' }),
        h('p', { class: 'msg info', text: "Supabase isn't connected yet, so nothing you do here is saved or shared. Follow the README to go live, then everyone signs in here." }),
        h('button', { class: 'btn blue', type: 'button', text: 'Enter the demo', onclick: () => { S.user = { id: api.me(), email: 'you@demo' }; enter(); } }));
    } else {
      const email = h('input', { type: 'email', id: 'a-email', autocomplete: 'email', required: true, maxlength: 120 });
      const pass = h('input', { type: 'password', id: 'a-pass', autocomplete: mode === 'signup' || mode === 'newpass' ? 'new-password' : 'current-password', required: true, minlength: 8, maxlength: 72 });
      const name = h('input', { type: 'text', id: 'a-name', autocomplete: 'nickname', required: true, maxlength: 40 });
      const busy = (b) => { submit.disabled = b; };
      const submit = h('button', { class: 'btn blue', type: 'submit', text: { signin: 'Sign in', signup: 'Create account', reset: 'Send reset link', newpass: 'Save new password' }[mode] });
      const tabs = h('div', { class: 'tabs', role: 'tablist' },
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(mode !== 'signup'), text: 'Sign in', onclick: () => renderAuth('signin') }),
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(mode === 'signup'), text: 'Create account', onclick: () => renderAuth('signup') }));
      form = h('form', { class: 'auth-form', novalidate: true, onsubmit: async (e) => {
        e.preventDefault();
        const em = email.value.trim(), pw = pass.value;
        if (mode !== 'newpass' && !email.checkValidity()) { email.classList.add('bad'); return say('err', 'Enter a valid email address.'); }
        if ((mode === 'signin' || mode === 'signup' || mode === 'newpass') && pw.length < 8) { pass.classList.add('bad'); return say('err', 'Passwords need at least 8 characters.'); }
        if (mode === 'signup' && !name.value.trim()) { name.classList.add('bad'); return say('err', 'Add the name your crew knows you by.'); }
        busy(true); say('info', 'One moment…');
        try {
          if (mode === 'signin') { await api.signIn(em, pw); say('ok', 'Signed in.'); }
          if (mode === 'signup') { await api.signUp(em, pw, name.value.trim()); say('ok', 'Check your email and tap the link to confirm, then sign in here.'); }
          if (mode === 'reset') { await api.resetPassword(em); say('ok', 'If that email has an account, a reset link is on its way.'); }
          if (mode === 'newpass') { await api.updatePassword(pw); say('ok', 'Password updated.'); setTimeout(() => location.replace(location.pathname), 900); }
        } catch (err) { say('err', errText(err)); } finally { busy(false); }
      } },
        mode === 'reset' || mode === 'newpass' ? h('h2', { text: mode === 'reset' ? 'Reset your password' : 'Choose a new password' }) : tabs,
        note ? h('p', { class: 'msg info', text: note }) : null,
        mode === 'signup' ? h('label', { class: 'field', for: 'a-name' }, h('span', { text: 'Your name' }), name) : null,
        mode !== 'newpass' ? h('label', { class: 'field', for: 'a-email' }, h('span', { text: 'Email' }), email) : null,
        mode !== 'reset' ? h('label', { class: 'field', for: 'a-pass' }, h('span', { text: mode === 'signin' ? 'Password' : 'New password (8+ characters)' }), pass) : null,
        msg, submit,
        mode === 'signin' ? h('button', { class: 'linkbtn', type: 'button', text: 'Forgot your password?', onclick: () => renderAuth('reset') }) : null,
        mode === 'reset' ? h('button', { class: 'linkbtn', type: 'button', text: 'Back to sign in', onclick: () => renderAuth('signin') }) : null);
    }
    root.replaceChildren(DEMO ? h('div', { class: 'demo-bar', text: 'Demo mode: sample data only, nothing is saved.' }) : '', h('main', { class: 'auth' }, h('div', { class: 'auth-box panel' }, art, form)));
  }
  function renderBlocked() {
    root.className = '';
    root.replaceChildren(h('main', { class: 'auth' }, h('div', { class: 'panel auth-form', style: null },
      h('h2', { text: "You're not on the crew list yet" }),
      h('p', { text: `You're signed in as ${S.user && S.user.email ? S.user.email : 'this account'}, but that email isn't on Zyron HQ's team list. Ask whoever set it up to add it in Supabase, then sign in again.` }),
      h('button', { class: 'btn', type: 'button', text: 'Sign out', onclick: () => api.signOut() }))));
  }
  function fatal(e) {
    const hint = /is_member|PGRST202|relation .* does not exist|schema cache/i.test(errText(e)) ? ' The database is not set up yet: run supabase/schema.sql in Supabase (see README).' : '';
    root.className = '';
    root.replaceChildren(h('main', { class: 'auth' }, h('div', { class: 'panel auth-form' },
      h('h2', { text: "Zyron HQ couldn't load" }), h('p', { class: 'msg err', text: errText(e) + hint }),
      h('button', { class: 'btn blue', type: 'button', text: 'Try again', onclick: () => location.reload() }))));
  }

  // ---------- enter the app ----------
  async function enter() {
    if (S.entering) return;
    S.entering = true;
    root.className = 'boot';
    root.replaceChildren(h('p', { class: 'boot-msg', text: 'Loading Zyron HQ…' }));
    try {
      if (!(await api.isMember())) return renderBlocked();
      const d = await api.loadAll();
      S.profiles = new Map(d.profiles.map((p) => [p.id, p]));
      S.tasks = new Map(d.tasks.map((t) => [t.id, t]));
      S.files = new Map(d.files.map((f) => [f.id, f]));
      S.msgs = d.messages;
      S.me = S.profiles.get(api.me()) || null;
      api.subscribe(onRow, setLive);
      api.presence(onOnline, onTyping);
      S.ready = true;
      S.onboarding = !S.me;
      S.view = S.onboarding ? 'me' : viewFromHash() || 'board';
      renderShell();
    } catch (e) { fatal(e); } finally { S.entering = false; }
  }
  const viewFromHash = () => { const v = location.hash.slice(1); return VIEWS.some(([id]) => id === v) ? v : ''; };
  window.addEventListener('hashchange', () => { const v = viewFromHash(); if (S.ready && !S.onboarding && v && v !== S.view) { S.view = v; renderShell(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.view === 'chat') { S.unread[S.channel] = 0; renderChrome(); } });

  // ---------- shell ----------
  function go(v) { if (S.onboarding) return; S.view = v; if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v); renderShell(); }
  function renderShell() {
    root.className = '';
    const nav = h('nav', { class: 'side', 'aria-label': 'Zyron HQ' },
      h('a', { class: 'logo', href: '#board', svg: LOGO }, 'Zyron HQ'),
      VIEWS.map(([id, label]) => h('button', { class: 'nav-btn', type: 'button', 'data-view': id, 'aria-current': S.view === id ? 'page' : 'false', disabled: S.onboarding && id !== 'me', onclick: () => go(id) },
        h('span', { svg: ICON[id] }), label, id === 'chat' ? h('span', { class: 'badge hidden', id: 'chat-badge' }) : null)),
      h('span', { class: 'spacer' }),
      h('button', { class: 'me-chip', type: 'button', id: 'me-chip', onclick: () => go('me') }),
      h('button', { class: 'nav-btn', type: 'button', onclick: () => api.signOut() }, h('span', { svg: ICON.out }), DEMO ? 'Leave demo' : 'Sign out'));
    const title = S.onboarding ? 'Create your character' : (VIEWS.find(([id]) => id === S.view) || [0, ''])[1];
    const top = h('header', { class: 'topbar' },
      h('div', { class: 'status' }, h('span', { id: 'status-head' }), h('span', { id: 'status-name' }), h('span', { class: 'dot', id: 'live' }), h('time', { id: 'clock' })),
      h('h1', { text: title }),
      h('div', { class: 'stack', id: 'online', 'aria-label': 'Online now' }));
    const main = h('div', { class: 'main' }, top, h('div', { class: 'view', id: 'view' }));
    root.replaceChildren(DEMO ? h('div', { class: 'demo-bar', text: 'Demo mode: sample crew and tasks, nothing is saved. See the README to go live.' }) : '', h('div', { class: 'shell' }, nav, main));
    setLive(S.live);
    renderChrome();
    renderView();
  }
  function renderChrome() {
    const chip = $('#me-chip');
    const meName = S.me ? S.me.display_name : 'New player';
    if (chip) chip.replaceChildren(headEl(api.me(), 'xs'), h('span', null, h('b', { text: meName }), h('small', { text: S.me && S.me.role ? S.me.role : 'Edit character' })));
    const sh = $('#status-head'); if (sh) sh.replaceChildren(headEl(api.me(), 'xs'));
    const sn = $('#status-name'); if (sn) sn.textContent = meName;
    const on = $('#online');
    if (on) on.replaceChildren(...[...S.online].filter((id) => S.profiles.has(id)).slice(0, 6).map((id) => { const e = headEl(id); e.title = nameOf(id) + ' is online'; return e; }));
    const total = Object.values(S.unread).reduce((a, b) => a + b, 0);
    const b = $('#chat-badge'); if (b) { b.textContent = String(total); b.classList.toggle('hidden', !total); }
    document.title = (total ? `(${total}) ` : '') + 'Zyron HQ';
    tick();
  }
  function tick() { const c = $('#clock'); if (c) c.textContent = new Date().toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' }); }
  setInterval(tick, 20000);

  function renderView() {
    const v = $('#view');
    if (!v) return;
    const fn = { board: viewBoard, chat: viewChat, files: viewFiles, team: viewTeam, me: viewCreator }[S.view] || viewBoard;
    v.replaceChildren(fn());
    if (S.view === 'chat') { renderMsgs(true); S.unread[S.channel] = 0; renderChrome(); }
  }

  // ---------- board ----------
  function viewBoard() {
    const me = api.me();
    const q = S.q.toLowerCase();
    const tasks = [...S.tasks.values()].filter((t) => (S.filter === 'mine' ? t.assignee === me : true) && (!q || (t.title + ' ' + (t.description || '')).toLowerCase().includes(q)));
    const rank = { high: 0, medium: 1, low: 2 };
    tasks.sort((a, b) => (rank[a.priority] - rank[b.priority]) || String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')) || a.created_at.localeCompare(b.created_at));
    const search = h('input', { type: 'search', placeholder: 'Search tasks', 'aria-label': 'Search tasks', value: S.q, oninput: (e) => { S.q = e.target.value; const pos = e.target.selectionStart; renderView(); const s = $('#view input[type=search]'); if (s) { s.focus(); s.setSelectionRange(pos, pos); } } });
    const toolbar = h('div', { class: 'toolbar' },
      h('button', { class: 'btn blue', type: 'button', onclick: () => openTask(null) }, h('span', { svg: ICON.plus }), 'New task'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Show' },
        h('button', { type: 'button', 'aria-pressed': String(S.filter === 'all'), text: 'Everyone', onclick: () => { S.filter = 'all'; renderView(); } }),
        h('button', { type: 'button', 'aria-pressed': String(S.filter === 'mine'), text: 'Mine', onclick: () => { S.filter = 'mine'; renderView(); } })),
      search);
    const board = h('div', { class: 'board' }, STATUSES.map(([st, label]) => {
      const list = tasks.filter((t) => t.status === st);
      const col = h('section', { class: 'col', 'data-status': st, 'aria-label': label },
        h('div', { class: 'col-head' }, label, h('span', { class: 'count', text: String(list.length) })),
        h('div', { class: 'col-list' }, list.length ? list.map(card) : h('p', { class: 'empty', text: st === 'todo' ? 'Nothing waiting. Add a task.' : 'Drop tasks here' })));
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', () => col.classList.remove('over'));
      col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'); moveTask(id, st); });
      return col;
    }));
    return h('div', null, toolbar, board);
  }
  function card(t) {
    const late = t.due_date && t.status !== 'done' && t.due_date < today();
    const n = [...S.files.values()].filter((f) => f.task_id === t.id).length;
    const c = h('button', { class: 'card', type: 'button', draggable: 'true', onclick: () => openTask(t.id), ondragstart: (e) => { e.dataTransfer.setData('text/plain', t.id); c.classList.add('dragging'); }, ondragend: () => c.classList.remove('dragging') },
      h('h3', { text: t.title }),
      h('span', { class: 'meta' },
        h('span', { class: 'tag ' + t.priority, text: (PRIORITIES.find(([p]) => p === t.priority) || [0, ''])[1] }),
        t.due_date ? h('span', { class: 'tag' + (late ? ' late' : ''), text: (late ? 'Late: ' : 'Due ') + fmtDue(t.due_date) }) : null,
        n ? h('span', { class: 'clip' }, h('span', { svg: ICON.clip }), String(n)) : null,
        t.assignee ? headEl(t.assignee, 'xs') : null));
    return c;
  }
  async function moveTask(id, status) {
    const t = S.tasks.get(id);
    if (!t || t.status === status) return;
    const prev = t.status;
    S.tasks.set(id, { ...t, status }); renderView();
    try { const r = await api.updateTask(id, { status }); S.tasks.set(id, r); }
    catch (e) { S.tasks.set(id, { ...t, status: prev }); renderView(); toast(errText(e), 'err'); }
  }

  // ---------- task dialog ----------
  let dlg = null, dlgTask = null;
  function openTask(id) {
    const t = id ? S.tasks.get(id) : null;
    dlgTask = t ? t.id : null;
    if (dlg) dlg.remove();
    const me = api.me();
    const title = h('input', { type: 'text', id: 't-title', maxlength: 140, required: true, value: t ? t.title : '' });
    const desc = h('textarea', { id: 't-desc', maxlength: 5000, value: t ? t.description || '' : '' });
    const sel = (id2, opts, val) => h('select', { id: id2 }, opts.map(([v, l]) => h('option', { value: v, text: l, selected: v === val })));
    const status = sel('t-status', STATUSES, t ? t.status : 'todo');
    const prio = sel('t-prio', PRIORITIES, t ? t.priority : 'medium');
    const who = sel('t-who', [['', 'Nobody yet'], ...[...S.profiles.values()].map((p) => [p.id, p.display_name])], t ? t.assignee || '' : me);
    const due = h('input', { type: 'date', id: 't-due', value: t && t.due_date ? t.due_date : '' });
    const canDelete = t && (t.created_by === me || t.assignee === me);
    const save = h('button', { class: 'btn blue', type: 'submit', text: t ? 'Save' : 'Add task' });
    const form = h('form', { method: 'dialog', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      if (!title.value.trim()) { title.classList.remove('bad'); void title.offsetWidth; title.classList.add('bad'); title.focus(); return; }
      const row = { title: title.value.trim().slice(0, 140), description: desc.value.slice(0, 5000), status: status.value, priority: prio.value, assignee: who.value || null, due_date: due.value || null };
      save.disabled = true;
      try {
        const r = t ? await api.updateTask(t.id, row) : await api.createTask(row);
        S.tasks.set(r.id, r);
        dlg.close(); renderView();
        toast(t ? 'Task saved' : 'Task added', 'ok');
      } catch (err) { toast(errText(err), 'err'); } finally { save.disabled = false; }
    } },
      h('div', { class: 'modal-head' }, h('h2', { text: t ? 'Task' : 'New task' }), h('button', { class: 'btn icon ghost', type: 'button', 'aria-label': 'Close', text: '✕', onclick: () => dlg.close() })),
      h('label', { class: 'field', for: 't-title' }, h('span', { text: 'Title' }), title),
      h('label', { class: 'field', for: 't-desc' }, h('span', { text: 'Details' }), desc),
      h('div', { class: 'grid2' },
        h('label', { class: 'field', for: 't-status' }, h('span', { text: 'Status' }), status),
        h('label', { class: 'field', for: 't-prio' }, h('span', { text: 'Priority' }), prio),
        h('label', { class: 'field', for: 't-who' }, h('span', { text: 'Assigned to' }), who),
        h('label', { class: 'field', for: 't-due' }, h('span', { text: 'Due date' }), due)),
      h('div', { class: 'field' }, h('span', { text: 'Files' }), h('div', { class: 'att-list', id: 't-files' })),
      t ? h('p', { class: 'fine', text: `Added by ${nameOf(t.created_by)} on ${fmtDay(t.created_at)}` }) : null,
      h('div', { class: 'modal-foot' },
        canDelete ? h('button', { class: 'btn danger left', type: 'button', text: 'Delete', onclick: async () => {
          if (!confirmInline(form, 'Delete this task for everyone?')) return;
          try { await api.deleteTask(t.id); S.tasks.delete(t.id); dlg.close(); renderView(); toast('Task deleted', 'ok'); } catch (err) { toast(errText(err), 'err'); }
        } }) : null,
        h('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => dlg.close() }), save));
    dlg = h('dialog', { class: 'modal', 'aria-labelledby': 't-title' }, form);
    dlg.addEventListener('close', () => { dlgTask = null; });
    document.body.append(dlg);
    refreshTaskDialog();
    dlg.showModal();
    if (!t) title.focus();
  }
  // Two-step confirm without window.confirm(): first press arms, second press within 4 s acts.
  function confirmInline(scope, text) {
    if (scope.dataset.armed === '1') { scope.dataset.armed = ''; return true; }
    scope.dataset.armed = '1';
    toast(text + ' Press Delete again to confirm.');
    setTimeout(() => { scope.dataset.armed = ''; }, 4000);
    return false;
  }
  function refreshTaskDialog() {
    const box = dlg && dlg.open !== undefined ? $('#t-files', dlg) : null;
    if (!box) return;
    if (!dlgTask) { box.replaceChildren(h('p', { class: 'fine', text: 'Save the task first, then attach files to it.' })); return; }
    const list = [...S.files.values()].filter((f) => f.task_id === dlgTask);
    const input = h('input', { type: 'file', class: 'sr', id: 't-up', multiple: true, onchange: async (e) => { await uploadMany([...e.target.files], dlgTask); e.target.value = ''; } });
    box.replaceChildren(...list.map(fileRow), h('div', null, input, h('button', { class: 'btn sm', type: 'button', onclick: () => input.click() }, h('span', { svg: ICON.upload }), 'Attach files')));
  }
  function fileRow(f) {
    const a = h('a', { href: '#', target: '_blank', rel: 'noopener noreferrer', text: f.name });
    api.fileUrl(f).then((u) => { if (u) a.href = u; }).catch(() => {});
    return h('div', { class: 'att' }, h('span', { svg: ICON.clip }), a, h('small', { text: fmtSize(f.size) }));
  }
  async function uploadMany(files, taskId) {
    for (const file of files) {
      if (file.size > MAX_FILE) { toast(`${file.name} is over 25 MB.`, 'err'); continue; }
      try { const r = await api.uploadFile(file, taskId); S.files.set(r.id, r); toast(`${file.name} uploaded`, 'ok'); }
      catch (e) { toast(errText(e), 'err'); }
    }
    refresh(['files', 'board']); refreshTaskDialog();
  }

  // ---------- chat ----------
  function viewChat() {
    const ta = h('textarea', { id: 'composer', rows: 1, maxlength: 4000, placeholder: `Message #${S.channel}`, 'aria-label': 'Message',
      oninput: (e) => { e.target.style.height = 'auto'; e.target.style.height = Math.min(160, e.target.scrollHeight) + 'px'; typingPing(); },
      onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } } });
    const fileIn = h('input', { type: 'file', class: 'sr', id: 'c-file', onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > MAX_FILE) return toast('Files must be under 25 MB.', 'err'); S.pendingFile = f; renderPending(); } });
    return h('div', { class: 'chat' },
      h('nav', { class: 'channels panel', id: 'channels', 'aria-label': 'Channels' }),
      h('section', { class: 'convo panel', 'aria-label': 'Messages' },
        h('div', { class: 'convo-head' }, h('b', { text: '#' + S.channel }), h('small', { text: { important: 'Announcements and must-reads', clients: 'Client work and updates', ideas: 'Ideas, inspo and experiments' }[S.channel] || 'Everything else' })),
        h('div', { class: 'msgs', id: 'msgs', tabindex: '0', 'aria-live': 'polite' }),
        h('div', { class: 'typing', id: 'typing' }),
        h('div', { class: 'pending hidden', id: 'pending' }),
        h('div', { class: 'composer' }, fileIn, h('button', { class: 'btn icon', type: 'button', title: 'Attach a file', 'aria-label': 'Attach a file', onclick: () => fileIn.click() }, h('span', { svg: ICON.clip })), ta,
          h('button', { class: 'btn blue icon', type: 'button', 'aria-label': 'Send', id: 'send', onclick: send }, h('span', { svg: ICON.send })))),
      h('aside', { class: 'people panel', id: 'people', 'aria-label': 'Crew' }));
  }
  function renderChannels() {
    const box = $('#channels'); if (!box) return;
    box.replaceChildren(h('p', { class: 'lbl', text: 'Channels' }), ...CHANNELS.map(([id, label]) => h('button', { class: 'chan' + (id === 'important' ? ' chan-important' : ''), type: 'button', 'aria-current': String(S.channel === id), onclick: () => { S.channel = id; S.unread[id] = 0; renderView(); } },
      '# ' + label, S.unread[id] && S.channel !== id ? h('span', { class: 'badge', text: String(S.unread[id]) }) : null)));
  }
  function renderPeople() {
    const box = $('#people'); if (!box) return;
    const list = [...S.profiles.values()].sort((a, b) => (S.online.has(b.id) - S.online.has(a.id)) || a.display_name.localeCompare(b.display_name));
    box.replaceChildren(h('p', { class: 'lbl', text: 'Crew' }), ...list.map((p) => h('div', { class: 'person' }, headEl(p.id), h('span', null, h('b', { text: p.display_name }), h('small', { text: S.online.has(p.id) ? 'Online' : p.role || 'Offline' })), h('span', { class: 'dot' + (S.online.has(p.id) ? ' on' : '') }))));
  }
  function renderMsgs(first) {
    renderChannels(); renderPeople(); renderTyping(); renderPending();
    const box = $('#msgs'); if (!box) return;
    const nearBottom = first || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    const list = S.msgs.filter((m) => m.channel === S.channel);
    const out = [];
    let lastDay = '';
    for (const m of list) {
      const d = fmtDay(m.created_at);
      if (d !== lastDay) { out.push(h('p', { class: 'day', text: d })); lastDay = d; }
      const f = m.file_id ? S.files.get(m.file_id) : null;
      let att = null;
      if (f) {
        if (isImage(f)) { att = h('img', { class: 'm-img', alt: f.name, loading: 'lazy' }); api.fileUrl(f).then((u) => { if (u) att.src = u; }).catch(() => {}); }
        else { att = h('a', { class: 'm-file', href: '#', target: '_blank', rel: 'noopener noreferrer' }, h('span', { svg: ICON.clip }), f.name + ' · ' + fmtSize(f.size)); api.fileUrl(f).then((u) => { if (u) att.href = u; }).catch(() => {}); }
      }
      out.push(h('article', { class: 'm' }, headEl(m.user_id),
        h('div', null,
          h('div', { class: 'm-top' }, h('b', { text: nameOf(m.user_id) }), h('time', { datetime: m.created_at, text: fmtTime(m.created_at) }),
            m.user_id === api.me() ? h('button', { class: 'del', type: 'button', text: 'Delete', 'aria-label': 'Delete message', onclick: async (e) => { if (!confirmInline(e.currentTarget, 'Delete this message?')) return; try { await api.deleteMessage(m.id); S.msgs = S.msgs.filter((x) => x.id !== m.id); renderMsgs(); } catch (err) { toast(errText(err), 'err'); } } }) : null),
          m.body ? h('p', { class: 'm-body', text: m.body }) : null, att)));
    }
    if (!list.length) out.push(h('p', { class: 'empty', text: `No messages in #${S.channel} yet. Say hi.` }));
    box.replaceChildren(...out);
    if (nearBottom) box.scrollTop = box.scrollHeight;
  }
  function renderTyping() {
    const el = $('#typing'); if (!el) return;
    const now = Date.now();
    const who = [...S.typing.entries()].filter(([, v]) => v.channel === S.channel && now - v.at < 4000).map(([id]) => nameOf(id));
    el.textContent = who.length ? `${who.join(', ')} ${who.length > 1 ? 'are' : 'is'} typing…` : '';
  }
  function renderPending() {
    const el = $('#pending'); if (!el) return;
    el.classList.toggle('hidden', !S.pendingFile);
    if (S.pendingFile) el.replaceChildren(h('span', { svg: ICON.clip }), h('span', { text: S.pendingFile.name + ' · ' + fmtSize(S.pendingFile.size) }), h('button', { class: 'btn sm ghost', type: 'button', text: 'Remove', onclick: () => { S.pendingFile = null; renderPending(); } }));
  }
  let lastPing = 0;
  function typingPing() { const n = Date.now(); if (n - lastPing > 2500) { lastPing = n; api.typing(S.channel); } }
  let sending = false;
  async function send() {
    const ta = $('#composer'); const btn = $('#send');
    if (!ta || sending) return;
    const body = ta.value.trim().slice(0, 4000);
    if (!body && !S.pendingFile) return;
    sending = true; btn.disabled = true;
    try {
      let fileId = null;
      if (S.pendingFile) { const f = await api.uploadFile(S.pendingFile, null); S.files.set(f.id, f); fileId = f.id; }
      const r = await api.sendMessage(S.channel, body, fileId);
      if (!S.msgs.some((m) => m.id === r.id)) S.msgs.push(r);
      ta.value = ''; ta.style.height = 'auto'; S.pendingFile = null;
      renderMsgs(true);
    } catch (e) { toast(errText(e), 'err'); } finally { sending = false; btn.disabled = false; ta.focus(); }
  }

  // ---------- files ----------
  function viewFiles() {
    const input = h('input', { type: 'file', class: 'sr', id: 'f-up', multiple: true, onchange: (e) => { uploadMany([...e.target.files], null); e.target.value = ''; } });
    const drop = h('div', { class: 'drop' }, h('span', { svg: ICON.upload }), h('b', { text: 'Drop files here to share them with the crew' }), h('span', { class: 'fine', text: 'Images, PDFs, docs and videos up to 25 MB each.' }), input, h('button', { class: 'btn blue', type: 'button', text: 'Choose files', onclick: () => input.click() }));
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); uploadMany([...e.dataTransfer.files], null); });
    const files = [...S.files.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
    const taskOpts = [['', 'Not linked to a task'], ...[...S.tasks.values()].map((t) => [t.id, t.title])];
    const grid = h('div', { class: 'files' }, files.length ? files.map((f) => {
      const thumb = h('div', { class: 'thumb' });
      if (isImage(f)) { const img = h('img', { alt: '', loading: 'lazy' }); thumb.append(img); api.fileUrl(f).then((u) => { if (u) img.src = u; }).catch(() => {}); }
      else thumb.append(h('span', { text: ext(f.name) }));
      const open = h('a', { class: 'btn sm', href: '#', target: '_blank', rel: 'noopener noreferrer', text: 'Open' });
      api.fileUrl(f).then((u) => { if (u) open.href = u; }).catch(() => {});
      const link = h('select', { 'aria-label': 'Linked task', onchange: async (e) => { try { const r = await api.linkFile(f.id, e.target.value); S.files.set(f.id, { ...f, ...r }); toast('File linked', 'ok'); } catch (err) { toast(errText(err), 'err'); renderView(); } } },
        taskOpts.map(([v, l]) => h('option', { value: v, text: l, selected: (f.task_id || '') === v })));
      return h('article', { class: 'file panel' }, thumb, h('b', { text: f.name, title: f.name }),
        h('div', { class: 'row' }, headEl(f.uploaded_by, 'xs'), h('span', { text: `${nameOf(f.uploaded_by)} · ${fmtSize(f.size)} · ${fmtDay(f.created_at)}` })),
        link,
        h('div', { class: 'acts' }, open, f.uploaded_by === api.me() ? h('button', { class: 'btn sm danger', type: 'button', text: 'Delete', onclick: async (e) => {
          if (!confirmInline(e.currentTarget, 'Delete this file for everyone?')) return;
          try { await api.deleteFile(f); S.files.delete(f.id); renderView(); toast('File deleted', 'ok'); } catch (err) { toast(errText(err), 'err'); }
        } }) : null));
    }) : h('p', { class: 'empty', text: 'No files yet.' }));
    return h('div', null, drop, grid);
  }

  // ---------- crew ----------
  function miniStage(av, label) {
    const st = h('div', { class: 'stage', svg: GLOBE });
    st.append(h('div', { class: 'figure' }, h('span', { svg: A.svg(av, { label }) }), h('span', { class: 'podium' })));
    return st;
  }
  function viewTeam() {
    const people = [...S.profiles.values()].sort((a, b) => (S.online.has(b.id) - S.online.has(a.id)) || a.display_name.localeCompare(b.display_name));
    return h('div', { class: 'team' }, people.map((p) => {
      const st = A.stats(p.avatar);
      const open = [...S.tasks.values()].filter((t) => t.assignee === p.id && t.status !== 'done').length;
      return h('article', { class: 'member panel' }, miniStage(p.avatar, p.display_name),
        h('div', { class: 'info' },
          h('div', { class: 'name' }, h('span', { class: 'dot' + (S.online.has(p.id) ? ' on' : ''), title: S.online.has(p.id) ? 'Online' : 'Offline' }), h('h3', { text: p.display_name })),
          h('p', { class: 'fine', text: `${p.role || 'Crew'} · ${open} open task${open === 1 ? '' : 's'}` }),
          h('div', { class: 'statrow' }, [['Style', st.style], ['Drip', st.drip], ['Street cred', st.cred]].map(([l, n]) => h('div', { class: 'stat' }, h('b', { text: String(n) }), h('small', { text: l })))),
          p.id === api.me() ? h('button', { class: 'btn sm', type: 'button', text: 'Edit my character', onclick: () => go('me') }) : null));
    }));
  }

  // ---------- character creator ----------
  function viewCreator() {
    if (!S.draft) S.draft = A.normalize(S.me ? S.me.avatar : A.random());
    const name = h('input', { type: 'text', id: 'c-name', maxlength: 40, autocomplete: 'nickname', value: S.me ? S.me.display_name : (S.user && S.user.user_metadata && S.user.user_metadata.name) || '', oninput: () => updateCreator(false) });
    const role = h('select', { id: 'c-role' }, h('option', { value: '', text: 'Pick your role' }), ROLES.map((r) => h('option', { value: r, text: r, selected: S.me && S.me.role === r })));
    const left = h('section', { class: 'c-left panel' },
      h('div', { class: 'portrait', id: 'c-portrait' }),
      h('div', { style: null }, h('label', { class: 'field', for: 'c-name' }, h('span', { text: 'Player name' }), name)),
      h('label', { class: 'field', for: 'c-role' }, h('span', { text: 'Role' }), role),
      h('div', { class: 'bars', id: 'c-bars' }));
    const stage = h('div', { class: 'stage', svg: GLOBE, tabindex: '0', 'aria-label': 'Character stage. Left and right arrow keys change the selected item, up and down pick the item to change.',
      onkeydown: (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); S.slot = (S.slot + (e.key === 'ArrowUp' ? -1 : 1) + A.SLOTS.length) % A.SLOTS.length; updateCreator(true); }
      } });
    stage.append(
      h('div', { class: 'pill-head' }, h('span', { class: 'who' }, h('span', { id: 'c-head' }), h('span', { id: 'c-nm' })), h('time', { id: 'c-clock', text: new Date().toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' }) })),
      h('button', { class: 'arrow prev', type: 'button', 'aria-label': 'Previous option', svg: chromeArrow('l', 'cgL'), onclick: () => step(-1) }),
      h('button', { class: 'arrow next', type: 'button', 'aria-label': 'Next option', svg: chromeArrow('r', 'cgR'), onclick: () => step(1) }),
      h('div', { class: 'figure', id: 'c-figure' }),
      h('div', { class: 'now', id: 'c-now' }));
    const saveBtn = h('button', { class: 'btn blue', type: 'button', id: 'c-save', text: S.onboarding ? 'Save and enter HQ' : 'Save character', onclick: saveCharacter });
    const center = h('section', { class: 'c-stage panel' }, stage,
      h('div', { class: 'c-actions' },
        h('button', { class: 'btn', type: 'button', onclick: () => { S.draft = A.random(); updateCreator(true); } }, h('span', { svg: ICON.dice }), 'Randomise'),
        S.me ? h('button', { class: 'btn ghost', type: 'button', text: 'Undo changes', onclick: () => { S.draft = A.normalize(S.me.avatar); updateCreator(true); } }) : null,
        saveBtn));
    const inv = h('section', { class: 'inv panel', 'aria-label': 'Swag and accessories' }, h('div', { class: 'inv-head' }, h('h2', { text: 'Swag + Accessories' })), h('div', { class: 'inv-body', id: 'c-inv' }));
    const wrap = h('div', { class: 'creator' }, left, center, inv);
    queueMicrotask(() => updateCreator(true));
    return wrap;
  }
  function step(dir) {
    const s = A.SLOTS[S.slot];
    const i = s.opts.findIndex((o) => o.id === S.draft[s.key]);
    S.draft = { ...S.draft, [s.key]: s.opts[(i + dir + s.opts.length) % s.opts.length].id };
    updateCreator(true);
  }
  function updateCreator(full) {
    const a = A.normalize(S.draft);
    const nm = ($('#c-name') || {}).value || 'New player';
    const fig = $('#c-figure');
    if (!fig) return;
    if (full) {
      fig.replaceChildren(h('span', { svg: A.svg(a, { label: 'Your character' }) }), h('span', { class: 'podium' }));
      $('#c-portrait').innerHTML = A.svg(a, { mode: 'head' });
      $('#c-head').replaceChildren(h('span', { class: 'head xs', svg: A.svg(a, { mode: 'head' }) }));
      const st = A.stats(a);
      $('#c-bars').replaceChildren(...[['Style', st.style], ['Drip', st.drip], ['Street cred', st.cred]].map(([l, n]) => {
        const u = h('u'); u.style.width = (n / 20) * 100 + '%';
        return h('div', { class: 'bar' }, h('span', { text: l }), h('i', null, u), h('span', { text: String(n) }));
      }));
      const s = A.SLOTS[S.slot];
      $('#c-now').replaceChildren(h('span', null, h('small', { text: 'Changing: ' + s.label }), h('b', { text: s.opts.find((o) => o.id === a[s.key]).name })), h('small', { text: '← → to change · ↑ ↓ to pick' }));
      const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : '';
      const groups = {};
      A.SLOTS.forEach((sl, i) => { (groups[sl.group] = groups[sl.group] || []).push([sl, i]); });
      $('#c-inv').replaceChildren(...Object.entries(groups).map(([g, list]) => h('div', { class: 'group' }, h('p', { class: 'lbl', text: g }), list.map(([sl, i]) => {
        const cur = sl.opts.find((o) => o.id === a[sl.key]);
        const pick = () => { S.slot = i; updateCreator(true); };
        const mv = (d) => { S.slot = i; step(d); };
        return h('div', { class: 'slot' + (i === S.slot ? ' on' : '') },
          h('button', { type: 'button', class: 'slot-pick', 'data-f': 'p' + i, 'aria-pressed': String(i === S.slot), onclick: pick }, h('small', { text: sl.label }), h('b', { text: cur.name })),
          h('span', { class: 'steps' },
            h('button', { type: 'button', 'data-f': 'l' + i, 'aria-label': `Previous ${sl.label.toLowerCase()}`, text: '‹', onclick: () => mv(-1) }),
            h('button', { type: 'button', 'data-f': 'r' + i, 'aria-label': `Next ${sl.label.toLowerCase()}`, text: '›', onclick: () => mv(1) })),
          sl.swatch ? h('span', { class: 'swatches', role: 'radiogroup', 'aria-label': sl.label }, sl.opts.map((o) => {
            const b = h('button', { type: 'button', class: 'sw', role: 'radio', 'aria-checked': String(o.id === a[sl.key]), 'aria-label': o.name, title: o.name, 'data-f': 's' + i + o.id, onclick: () => { S.slot = i; S.draft = { ...S.draft, [sl.key]: o.id }; updateCreator(true); } });
            b.style.background = o.c;
            return b;
          })) : null);
      }))));
      if (focused) { const el = document.querySelector(`[data-f="${CSS.escape(focused)}"]`); if (el) el.focus(); }
    }
    $('#c-nm').textContent = nm;
  }
  async function saveCharacter() {
    const name = $('#c-name'), btn = $('#c-save');
    const display_name = name.value.trim().slice(0, 40);
    if (!display_name) { name.classList.remove('bad'); void name.offsetWidth; name.classList.add('bad'); name.focus(); return toast('Add your player name first.', 'err'); }
    btn.disabled = true;
    try {
      const r = await api.saveProfile({ display_name, role: $('#c-role').value.slice(0, 40), avatar: A.normalize(S.draft) });
      S.profiles.set(r.id, r); S.me = r;
      toast('Character saved', 'ok');
      if (S.onboarding) { S.onboarding = false; S.view = 'board'; history.replaceState(null, '', '#board'); renderShell(); }
      else renderChrome();
    } catch (e) { toast(errText(e), 'err'); } finally { btn.disabled = false; }
  }

  // ---------- boot ----------
  async function boot() {
    try {
      api.onAuth((ev, user) => {
        if (ev === 'PASSWORD_RECOVERY') return renderAuth('newpass');
        if (ev === 'SIGNED_OUT') { S.user = null; S.ready = false; return renderAuth('signin'); }
        if (user && (!S.user || S.user.id !== user.id || !S.ready) && (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION')) { S.user = user; if (!S.ready) enter(); }
      });
      const user = await api.init();
      if (user) { S.user = user; enter(); } else if (!/type=recovery/.test(location.hash)) renderAuth('signin');
    } catch (e) { fatal(e); }
  }
  boot();
}
