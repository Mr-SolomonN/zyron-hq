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
  const PRIORITIES = [['high', 'Urgent'], ['medium', 'Medium'], ['low', 'Low']];
  const ROLES = ['Creative director', 'Graphic designer', 'Web developer', 'App developer', 'Social media', 'Photo and video', 'Sales and clients', 'Admin and finance', 'Marketing'];
  const VIEWS = [['board', 'Tasks'], ['chat', 'Chat'], ['files', 'Files'], ['team', 'Crew'], ['leads', 'Leads'], ['arcade', 'Arcade'], ['me', 'My character']];
  const TAG_COLORS = [['blue', 'Blue'], ['red', 'Red'], ['yellow', 'Yellow'], ['green', 'Green'], ['pink', 'Pink'], ['silver', 'Chrome']];
  // Street cred earned from work: starting a task, sending it to review and finishing it all pay out.
  // Urgent tasks pay double. Points come from the live board, so they can't be farmed by dragging cards back and forth.
  const TASK_PTS = { doing: 3, review: 6, done: 10 };
  const MAX_VOICE_SECS = 180;
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  };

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
    leads: svgIcon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/>'),
    arcade: svgIcon('<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r="1"/><circle cx="18" cy="13.5" r="1"/>'),
    clip: svgIcon('<path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7-7L13 4.5a3.4 3.4 0 0 1 4.8 4.8l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>'),
    plus: svgIcon('<path d="M12 5v14M5 12h14"/>'),
    send: svgIcon('<path d="M4 12l16-8-6 16-2.5-6.5z"/>'),
    upload: svgIcon('<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'),
    out: svgIcon('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'),
    dice: svgIcon('<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>'),
    mic: svgIcon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>')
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
    profiles: new Map(), tasks: new Map(), files: new Map(), msgs: [], scores: new Map(), tags: new Map(), isTagAdmin: false, leads: new Map(), leadEmails: new Map(), leadTab: 'find', leadResults: [], leadQuery: { what: '', where: 'Gqeberha' }, leadFilter: 'all', leadNext: null, leadBusy: false,
    online: new Set(), typing: new Map(), unread: { important: 0, general: 0, clients: 0, ideas: 0 },
    view: 'board', channel: 'general', filter: 'all', q: '', live: false, pendingFile: null, draft: null, slot: 0
  };
  const nameOf = (id) => (S.profiles.get(id) || {}).display_name || 'Someone';
  const isAudio = (f) => /^audio\//i.test(f.mime || '');
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Street cred = what your character's look is worth + what you've earned on the board.
  function work(id) {
    const w = { done: 0, doing: 0, urgentDone: 0, pts: 0 };
    for (const t of S.tasks.values()) {
      if (t.assignee !== id || !TASK_PTS[t.status]) continue;
      const urgent = t.priority === 'high';
      w.pts += TASK_PTS[t.status] * (urgent ? 2 : 1);
      if (t.status === 'done') { w.done++; if (urgent) w.urgentDone++; } else w.doing++;
    }
    return w;
  }
  const credOf = (id) => { const p = S.profiles.get(id); return A.stats((p && p.avatar) || {}).cred + work(id).pts; };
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
      async isTagAdmin() { const r = await sb.rpc('is_tag_admin'); return !r.error && !!r.data; },
      async loadAll() {
        const [p, t, f, m, sc, tg, ld] = await Promise.all([
          sb.from('profiles').select('*'),
          sb.from('tasks').select('*').order('created_at'),
          sb.from('files').select('*').order('created_at', { ascending: false }).limit(500),
          sb.from('messages').select('*').order('created_at', { ascending: false }).limit(400),
          sb.from('scores').select('*'),
          sb.from('member_tags').select('*').order('created_at'),
          sb.from('leads').select('*').order('updated_at', { ascending: false }).limit(500)
        ]);
        return { profiles: must(p), tasks: must(t), files: must(f), messages: must(m).reverse(), scores: sc.error ? [] : sc.data, tags: tg.error ? [] : tg.data, leads: ld.error ? [] : ld.data };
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
      async submitScore(game, score) { return Number(must(await sb.rpc('submit_score', { p_game: game, p_score: score }))); },
      async addTag(user_id, label, color) { return must(await sb.from('member_tags').insert({ user_id, label, color, created_by: uid }).select().single()); },
      async removeTag(id) { must(await sb.from('member_tags').delete().eq('id', id)); },
      async savePush(sub) {
        const k = sub && sub.keys;
        if (!sub || !sub.endpoint || !k) return;
        must(await sb.from('push_subscriptions').upsert({ user_id: uid, endpoint: sub.endpoint, p256dh: k.p256dh, auth: k.auth }, { onConflict: 'endpoint' }));
      },
      async scout(body) {
        const { data, error } = await sb.functions.invoke('lead-scout', { body });
        if (error) { let msg = error.message; try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (e) { /* keep message */ } throw new Error(msg); }
        if (data && data.error) throw new Error(data.error);
        return data;
      },
      async saveLead(row) {
        const r = await sb.from('leads').insert({ ...row, created_by: uid }).select().single();
        if (r.error && r.error.code === '23505') return must(await sb.from('leads').select('*').eq('place_id', row.place_id).single());
        return must(r);
      },
      async updateLead(id, patch) { return must(await sb.from('leads').update(patch).eq('id', id).select().single()); },
      async deleteLead(id) { const r = await sb.from('leads').delete({ count: 'exact' }).eq('id', id); if (r.error) throw r.error; if (r.count === 0) throw new Error('Only the person who saved or owns this lead can delete it.'); },
      async deleteFile(row) {
        const s = await sb.storage.from('team-files').remove([row.path]);
        if (s.error) throw s.error;
        must(await sb.from('files').delete().eq('id', row.id));
      },
      subscribe(onRow, onLive) {
        dbch = sb.channel('hq-db');
        for (const table of ['tasks', 'messages', 'files', 'profiles', 'scores', 'member_tags', 'leads']) dbch.on('postgres_changes', { event: '*', schema: 'public', table }, (p) => onRow(table, p.eventType, p.new, p.old));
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
    const db = { profiles: new Map(sample.map((p) => [p.id, p])), tasks: new Map(), files: new Map(), messages: [], scores: [
      { user_id: 'demo-t', game: 'stars', best: 84 }, { user_id: 'demo-l', game: 'stars', best: 121 }, { user_id: 'demo-n', game: 'stars', best: 57 },
      { user_id: 'demo-t', game: 'snake', best: 230 }, { user_id: 'demo-n', game: 'snake', best: 140 }], tags: [
      { id: 'tg1', user_id: 'demo-l', label: 'Logo queen', color: 'pink' }, { id: 'tg2', user_id: 'demo-t', label: 'Lead dev', color: 'blue' }] };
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
      async isTagAdmin() { return true; },
      async loadAll() { return { profiles: [...db.profiles.values()], tasks: [...db.tasks.values()], files: [...db.files.values()], messages: [...db.messages], scores: [...db.scores], tags: [...db.tags] }; },
      async submitScore(game, score) { let r = db.scores.find((x) => x.user_id === uid && x.game === game); if (!r) { r = { user_id: uid, game, best: 0 }; db.scores.push(r); } r.best = Math.max(r.best, score); emit('scores', 'UPDATE', { ...r }); return r.best; },
      async addTag(user_id, label, color) { const r = { id: nid(), user_id, label, color, created_by: uid, created_at: stamp() }; db.tags.push(r); emit('member_tags', 'INSERT', r); return r; },
      async removeTag(id) { db.tags = db.tags.filter((t) => t.id !== id); emit('member_tags', 'DELETE', {}, { id }); },
      async savePush() {},
      async scout(body) {
        await new Promise((r) => setTimeout(r, 500));
        if (body.action === 'contacts') return { results: Object.fromEntries(body.urls.map((u) => [u, /example\.com/.test(u) ? { emails: ['info@example.com', 'owner@gmail.com'] } : { emails: [], facebook: 'https://www.facebook.com/example' }])) };
        if (body.action === 'search') return { nextPageToken: null, places: [
          { place_id: 'sp1', name: 'Sample: Mama T Kota Spot', category: 'Restaurant', address: 'Sample address, Summerstrand', phone: '041 000 0001', website: '', maps_url: 'https://www.google.com/maps/search/?api=1&query=Mama+T+Kota+Summerstrand', rating: null, reviews: null },
          { place_id: 'sp2', name: 'Sample: Fade Kings Barbers', category: 'Barber shop', address: 'Sample address, Newton Park', phone: '041 000 0002', website: '', maps_url: '', rating: null, reviews: null },
          { place_id: 'sp3', name: 'Sample: Coastal Plumbing', category: 'Plumber', address: 'Sample address, Walmer', phone: '041 000 0003', website: 'https://example.com', maps_url: '', rating: null, reviews: null },
          { place_id: 'sp4', name: 'Sample: Bloom Nail Studio', category: 'Nail salon', address: 'Sample address, Central', phone: '041 000 0004', website: 'http://example.org', maps_url: '', rating: null, reviews: null }] };
        return { url: body.url, finalUrl: body.url, reachable: true, status: 200, ok: true, ms: 2300, kb: 880, https: body.url.startsWith('https'), mixedContent: false, title: 'Home', titleLength: 4, metaDescription: '',
          viewport: false, h1: 0, images: 14, imagesMissingAlt: 11, ogImage: false, structuredData: false, favicon: true, phoneLink: true, whatsapp: false, emailLink: true, form: false, facebook: true, instagram: false,
          mapEmbed: false, lang: false, noindex: false, copyrightYear: 2019, builder: 'Wix', emails: /example\.com/.test(body.url) ? ['info@example.com'] : [], psi: { performance: 31, seo: 68, accessibility: 72, bestPractices: 78, lcp: '7.9 s', fcp: '3.1 s', cls: '0.21' }, checkedAt: stamp() };
      },
      async saveLead(row) { const r = { id: nid(), status: 'new', notes: '', owner: null, audit: null, ...row, created_by: uid, created_at: stamp(), updated_at: stamp() }; db.leads = db.leads || []; db.leads.push(r); emit('leads', 'INSERT', r); return r; },
      async updateLead(id, patch) { db.leads = db.leads || []; const i = db.leads.findIndex((l) => l.id === id); const r = { ...db.leads[i], ...patch, updated_at: stamp() }; db.leads[i] = r; emit('leads', 'UPDATE', r); return r; },
      async deleteLead(id) { db.leads = (db.leads || []).filter((l) => l.id !== id); emit('leads', 'DELETE', {}, { id }); },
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
    onRowExtra(table, type, row, old);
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
        if (row.user_id !== api.me()) incoming(row);
      }
      if (S.view === 'chat') { renderMsgs(); renderChannels(); }
    }
  }
  function onRowExtra(table, type, row, old) {
    if (table === 'scores' && row && row.user_id) { S.scores.set(row.user_id + ':' + row.game, row); renderLeaderboard(); }
    if (table === 'leads') { if (type === 'DELETE') S.leads.delete(old.id); else if (row && row.id) S.leads.set(row.id, row); if (S.view === 'leads' && !(leadDlg && leadDlg.open) && !(document.activeElement && document.activeElement.closest('.lead-search'))) renderView(); }
    if (table === 'member_tags') { if (type === 'DELETE') S.tags.delete(old.id); else if (row && row.id) S.tags.set(row.id, row); refresh(['team', 'chat']); }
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
      S.scores = new Map((d.scores || []).map((r) => [r.user_id + ':' + r.game, r]));
      S.tags = new Map((d.tags || []).map((r) => [r.id, r]));
      S.leads = new Map((d.leads || []).map((r) => [r.id, r]));
      S.isTagAdmin = await api.isTagAdmin();
      S.me = S.profiles.get(api.me()) || null;
      api.subscribe(onRow, setLive);
      api.presence(onOnline, onTyping);
      S.ready = true;
      S.onboarding = !S.me;
      S.view = S.onboarding ? 'me' : viewFromHash() || 'board';
      renderShell();
      afterEnter();
    } catch (e) { fatal(e); } finally { S.entering = false; }
  }
  const viewFromHash = () => { const v = location.hash.slice(1); return VIEWS.some(([id]) => id === v) ? v : ''; };
  window.addEventListener('hashchange', () => { const v = viewFromHash(); if (S.ready && !S.onboarding && v && v !== S.view) { S.view = v; renderShell(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.view === 'chat') { clearUnread(); renderChrome(); } });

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
    const main = h('div', { class: 'main' }, top, h('div', { class: 'notify-bar hidden', id: 'notify-bar' }), h('div', { class: 'view', id: 'view' }));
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
    try { if (navigator.setAppBadge) { if (total) navigator.setAppBadge(total).catch(() => {}); else navigator.clearAppBadge().catch(() => {}); } } catch (e) { /* badge not supported */ }
    tick();
  }
  function tick() { const c = $('#clock'); if (c) c.textContent = new Date().toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' }); }
  setInterval(tick, 20000);

  function renderView() {
    const v = $('#view');
    if (!v) return;
    stopArcade();
    recStop(true);
    const fn = { board: viewBoard, chat: viewChat, files: viewFiles, team: viewTeam, leads: viewLeads, arcade: viewArcade, me: viewCreator }[S.view] || viewBoard;
    v.replaceChildren(fn());
    if (S.view === 'chat') { renderMsgs(true); clearUnread(); renderChrome(); }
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
    return h('div', null, toolbar, board, leaderboard());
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
    mention.items = [];
    const ta = h('textarea', { id: 'composer', rows: 1, maxlength: 4000, placeholder: "Message · @ to tag", 'aria-label': 'Message',
      oninput: (e) => { e.target.style.height = 'auto'; e.target.style.height = Math.min(160, e.target.scrollHeight) + 'px'; typingPing(); mentionUpdate(); },
      onclick: () => mentionUpdate(),
      onblur: () => setTimeout(mentionClose, 150),
      onkeydown: (e) => {
        if (mention.items.length && !e.isComposing) {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mention.idx = (mention.idx + (e.key === 'ArrowDown' ? 1 : -1) + mention.items.length) % mention.items.length; mentionRender(); return; }
          if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); mentionPick(mention.items[mention.idx]); return; }
          if (e.key === 'Escape') { e.preventDefault(); mentionClose(); return; }
        }
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
      } });
    const fileIn = h('input', { type: 'file', class: 'sr', id: 'c-file', onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > MAX_FILE) return toast('Files must be under 25 MB.', 'err'); S.pendingFile = f; renderPending(); } });
    const sub = { important: 'Announcements and must-reads (also shown in #general)', clients: 'Client work and updates', ideas: 'Ideas, inspo and experiments', general: 'Everything else, plus important posts in blue' }[S.channel];
    return h('div', { class: 'chat' },
      h('nav', { class: 'channels panel', id: 'channels', 'aria-label': 'Channels' }),
      h('section', { class: 'convo panel', 'aria-label': 'Messages' },
        h('div', { class: 'convo-head' }, h('b', { text: '#' + S.channel }), h('small', { text: sub })),
        h('div', { class: 'msgs', id: 'msgs', tabindex: '0', 'aria-live': 'polite' }),
        h('div', { class: 'typing', id: 'typing' }),
        h('div', { class: 'pending hidden', id: 'pending' }),
        h('div', { class: 'recbar hidden', id: 'recbar' }),
        h('div', { class: 'composer' },
          h('div', { class: 'mention-pop hidden', id: 'mention-pop', role: 'listbox', 'aria-label': 'Tag a crew member' }),
          fileIn, h('button', { class: 'btn icon', type: 'button', title: 'Attach a file', 'aria-label': 'Attach a file', onclick: () => fileIn.click() }, h('span', { svg: ICON.clip })), ta,
          h('button', { class: 'btn icon', type: 'button', id: 'mic', title: 'Record a voice note', 'aria-label': 'Record a voice note', onclick: recStart }, h('span', { svg: ICON.mic })),
          h('button', { class: 'btn blue icon', type: 'button', 'aria-label': 'Send', id: 'send', onclick: send }, h('span', { svg: ICON.send })))),
      h('aside', { class: 'people panel', id: 'people', 'aria-label': 'Crew' }));
  }
  function renderChannels() {
    const box = $('#channels'); if (!box) return;
    box.replaceChildren(h('p', { class: 'lbl', text: 'Channels' }), ...CHANNELS.map(([id, label]) => h('button', { class: 'chan' + (id === 'important' ? ' chan-important' : ''), type: 'button', 'aria-current': String(S.channel === id), onclick: () => { S.channel = id; clearUnread(); renderView(); } },
      '# ' + label, S.unread[id] && S.channel !== id ? h('span', { class: 'badge', text: String(S.unread[id]) }) : null)));
  }
  function renderPeople() {
    const box = $('#people'); if (!box) return;
    const list = [...S.profiles.values()].sort((a, b) => (S.online.has(b.id) - S.online.has(a.id)) || a.display_name.localeCompare(b.display_name));
    box.replaceChildren(h('p', { class: 'lbl', text: 'Crew' }), ...list.map((p) => h('div', { class: 'person' }, headEl(p.id), h('span', null, h('b', { text: p.display_name }), h('small', { text: S.online.has(p.id) ? 'Online' : p.role || 'Offline' }), tagChips(p.id, 2)), h('span', { class: 'dot' + (S.online.has(p.id) ? ' on' : '') }))));
  }
  function renderMsgs(first) {
    renderChannels(); renderPeople(); renderTyping(); renderPending();
    const box = $('#msgs'); if (!box) return;
    const nearBottom = first || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    // #general also shows everything posted in #important, in a dark blue box.
    const list = S.msgs.filter((m) => m.channel === S.channel || (S.channel === 'general' && m.channel === 'important'));
    const re = mentionRe(), meRe = myMentionRe();
    const out = [];
    let lastDay = '';
    for (const m of list) {
      const d = fmtDay(m.created_at);
      if (d !== lastDay) { out.push(h('p', { class: 'day', text: d })); lastDay = d; }
      const f = m.file_id ? S.files.get(m.file_id) : null;
      let att = null;
      if (f) {
        if (isImage(f)) { att = h('img', { class: 'm-img', alt: f.name, loading: 'lazy' }); api.fileUrl(f).then((u) => { if (u) att.src = u; }).catch(() => {}); }
        else if (isAudio(f)) att = audioEl(f);
        else { att = h('a', { class: 'm-file', href: '#', target: '_blank', rel: 'noopener noreferrer' }, h('span', { svg: ICON.clip }), f.name + ' · ' + fmtSize(f.size)); api.fileUrl(f).then((u) => { if (u) att.href = u; }).catch(() => {}); }
      }
      const imp = m.channel === 'important';
      const tagged = m.user_id !== api.me() && !!meRe && meRe.test(m.body || '');
      out.push(h('article', { class: 'm' + (imp ? ' important' : '') + (tagged ? ' tagged' : '') }, headEl(m.user_id),
        h('div', null,
          h('div', { class: 'm-top' }, h('b', { text: nameOf(m.user_id) }), tagChips(m.user_id), imp ? h('span', { class: 'imp-tag', text: 'IMPORTANT' }) : null, h('time', { datetime: m.created_at, text: fmtTime(m.created_at) }),
            m.user_id === api.me() ? h('button', { class: 'del', type: 'button', text: 'Delete', 'aria-label': 'Delete message', onclick: async (e) => { if (!confirmInline(e.currentTarget, 'Delete this message?')) return; try { await api.deleteMessage(m.id); S.msgs = S.msgs.filter((x) => x.id !== m.id); renderMsgs(); } catch (err) { toast(errText(err), 'err'); } } }) : null),
          m.body ? h('p', { class: 'm-body' }, bodyNodes(m.body, re)) : null, att)));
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
    if (!ta || sending || rec) return;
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

  // ---------- tagging (@name) ----------
  const mention = { items: [], idx: 0, start: 0, q: null };
  function mentionRe() {
    const names = [...S.profiles.values()].map((p) => p.display_name).filter(Boolean).sort((a, b) => b.length - a.length);
    return names.length ? new RegExp('(^|[^\\w@])@(' + names.map(escRe).join('|') + ')(?![\\p{L}\\p{N}_])', 'giu') : null;
  }
  function myMentionRe() {
    return S.me && S.me.display_name ? new RegExp('(^|[^\\w@])@' + escRe(S.me.display_name) + '(?![\\p{L}\\p{N}_])', 'iu') : null;
  }
  const mentionsMe = (body) => { const r = myMentionRe(); return !!r && r.test(body || ''); };
  // Returns text and <span> nodes only, so nothing a person types is ever treated as HTML.
  function bodyNodes(text, re) {
    if (!re || !text.includes('@')) return [text];
    const out = []; let last = 0;
    for (const m of text.matchAll(re)) {
      const at = m.index + m[1].length;
      out.push(text.slice(last, at));
      out.push(h('span', { class: 'mention' + (S.me && m[2].toLowerCase() === S.me.display_name.toLowerCase() ? ' me' : ''), text: '@' + m[2] }));
      last = at + 1 + m[2].length;
    }
    out.push(text.slice(last));
    return out;
  }
  function mentionClose() { mention.items = []; mention.q = null; const pop = $('#mention-pop'); if (pop) pop.classList.add('hidden'); }
  function mentionUpdate() {
    const ta = $('#composer'), pop = $('#mention-pop');
    if (!ta || !pop) return;
    const pos = ta.selectionStart;
    const m = /(^|\s)@([^\n@]{0,30})$/.exec(ta.value.slice(0, pos));
    if (!m) return mentionClose();
    const q = m[2].toLowerCase(), me = api.me();
    const items = [...S.profiles.values()].filter((p) => p.id !== me && p.display_name.toLowerCase().includes(q))
      .sort((a, b) => (b.display_name.toLowerCase().startsWith(q) - a.display_name.toLowerCase().startsWith(q)) || (S.online.has(b.id) - S.online.has(a.id)) || a.display_name.localeCompare(b.display_name)).slice(0, 6);
    if (!items.length) return mentionClose();
    if (mention.q !== q) mention.idx = 0;
    mention.q = q; mention.items = items; mention.start = pos - m[2].length - 1;
    mentionRender();
  }
  function mentionRender() {
    const pop = $('#mention-pop'); if (!pop) return;
    pop.replaceChildren(...mention.items.map((p, i) => h('button', { type: 'button', class: 'mp-item', role: 'option', 'aria-selected': String(i === mention.idx), onmousedown: (e) => e.preventDefault(), onclick: () => mentionPick(p) },
      headEl(p.id, 'xs'), h('span', null, h('b', { text: p.display_name }), h('small', { text: S.online.has(p.id) ? 'Online' : p.role || 'Crew' })))));
    pop.classList.remove('hidden');
  }
  function mentionPick(p) {
    const ta = $('#composer'); if (!ta || !p) return;
    const pos = ta.selectionStart, ins = '@' + p.display_name + ' ';
    ta.value = ta.value.slice(0, mention.start) + ins + ta.value.slice(pos);
    const c = mention.start + ins.length;
    ta.focus(); ta.setSelectionRange(c, c);
    ta.dispatchEvent(new Event('input'));
  }

  // ---------- voice notes ----------
  let rec = null;
  const audioCache = new Map();
  // Reused between re-renders so a playing voice note isn't cut off when a new message arrives.
  function audioEl(f) {
    let box = audioCache.get(f.id);
    if (!box) {
      const a = h('audio', { controls: true, preload: 'metadata' });
      api.fileUrl(f).then((u) => { if (u) a.src = u; }).catch(() => {});
      box = h('div', { class: 'm-voice' }, h('span', { svg: ICON.mic }), a);
      audioCache.set(f.id, box);
    }
    return box;
  }
  function recUI() {
    const bar = $('#recbar'), mic = $('#mic'), snd = $('#send');
    if (mic) mic.disabled = !!rec;
    if (snd) snd.disabled = !!rec;
    if (!bar) return;
    bar.classList.toggle('hidden', !rec);
    if (!rec) { bar.replaceChildren(); return; }
    bar.replaceChildren(h('span', { class: 'rec-dot' }), h('b', { id: 'rec-time', text: 'Recording 0:00' }), h('span', { class: 'grow' }),
      h('button', { class: 'btn sm', type: 'button', text: 'Cancel', onclick: () => recStop(true) }),
      h('button', { class: 'btn sm blue', type: 'button', text: 'Send', onclick: () => recStop(false) }));
  }
  async function recStart() {
    if (rec || sending) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return toast('Voice notes are not supported on this browser.', 'err');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { return toast('Allow microphone access to record voice notes.', 'err'); }
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    let mr;
    try { mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined); }
    catch (e) { stream.getTracks().forEach((t) => t.stop()); return toast('Voice notes are not supported on this browser.', 'err'); }
    const r = { mr, stream, chunks: [], t0: Date.now(), cancel: false, channel: S.channel, timer: 0 };
    rec = r;
    mr.ondataavailable = (e) => { if (e.data && e.data.size) r.chunks.push(e.data); };
    mr.onstop = () => finishRec(r, type);
    mr.start();
    r.timer = setInterval(() => {
      const s = Math.floor((Date.now() - r.t0) / 1000), t = $('#rec-time');
      if (t) t.textContent = `Recording ${Math.floor(s / 60)}:${pad(s % 60)}`;
      if (s >= MAX_VOICE_SECS) recStop(false);
    }, 250);
    recUI();
  }
  function recStop(cancel) {
    if (!rec) return;
    rec.cancel = !!cancel;
    if (rec.mr.state !== 'inactive') rec.mr.stop(); else finishRec(rec, '');
  }
  async function finishRec(r, type) {
    clearInterval(r.timer); r.stream.getTracks().forEach((t) => t.stop());
    if (rec === r) rec = null;
    recUI();
    if (r.cancel) return;
    if ((Date.now() - r.t0) < 1000 || !r.chunks.length) return toast('Voice note too short. Hold on a little longer.', 'err');
    const mime = (r.mr.mimeType || type || 'audio/webm').split(';')[0];
    const ex = /mp4|aac/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm';
    const now = new Date();
    const file = new File([new Blob(r.chunks, { type: mime })], `Voice note ${pad(now.getHours())}-${pad(now.getMinutes())}.${ex}`, { type: mime });
    if (file.size > MAX_FILE) return toast('That voice note is too big.', 'err');
    sending = true;
    try {
      const f = await api.uploadFile(file, null); S.files.set(f.id, f);
      const msg = await api.sendMessage(r.channel, '', f.id);
      if (!S.msgs.some((m) => m.id === msg.id)) S.msgs.push(msg);
      if (S.view === 'chat') renderMsgs(true);
    } catch (e) { toast(errText(e), 'err'); } finally { sending = false; }
  }

  // ---------- notifications, important popups, daily nudge ----------
  const imp = { queue: [], showing: null, ids: new Set() };
  let swReg = null;
  const notifOK = () => 'Notification' in window;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  function clearUnread() { S.unread[S.channel] = 0; if (S.channel === 'general') S.unread.important = 0; }
  function viewingChannel(ch) { return S.view === 'chat' && document.visibilityState === 'visible' && (S.channel === ch || (S.channel === 'general' && ch === 'important')); }

  async function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    try {
      swReg = await navigator.serviceWorker.register('sw.js');
      navigator.serviceWorker.addEventListener('message', (e) => {
        const d = e.data || {};
        if (d.type !== 'zyron-open' || !S.ready || S.onboarding) return;
        if (d.channel && CHANNELS.some(([id]) => id === d.channel)) S.channel = d.channel;
        go(VIEWS.some(([id]) => id === d.view) ? d.view : 'chat');
      });
    } catch (e) { /* needs https; the app still works without it */ }
  }
  async function notify(title, body, o = {}) {
    if (!notifOK() || Notification.permission !== 'granted') return;
    const opts = { body, icon: 'assets/icon-192.png', tag: o.tag, requireInteraction: !!o.sticky, data: { view: o.view || 'chat', channel: o.channel || '' } };
    try {
      const reg = swReg || (navigator.serviceWorker && await navigator.serviceWorker.getRegistration());
      if (reg && reg.showNotification) await reg.showNotification(title, opts);
      else { const n = new Notification(title, opts); n.onclick = () => { window.focus(); n.close(); }; }
    } catch (e) { /* ignore */ }
  }
  function incoming(m) {
    const seen = viewingChannel(m.channel);
    if (!seen) { S.unread[m.channel] = (S.unread[m.channel] || 0) + 1; renderChrome(); }
    const who = nameOf(m.user_id);
    const f = m.file_id ? S.files.get(m.file_id) : null;
    const text = m.body || (f && isAudio(f) ? 'Sent a voice note' : 'Sent an attachment');
    const hidden = document.visibilityState !== 'visible';
    if (m.channel === 'important') {
      if (seen) markImportantSeen(m); else showImportant(m);
      if (hidden) notify(`Important from ${who}`, text, { tag: 'msg-' + m.id, sticky: true, view: 'chat', channel: 'general' });
      return;
    }
    if (seen) return;
    const tagged = mentionsMe(m.body);
    const title = tagged ? `${who} tagged you in #${m.channel}` : `${who} · #${m.channel}`;
    if (hidden) notify(title, text, { tag: 'msg-' + m.id, view: 'chat', channel: m.channel });
    else toast(`${title}: ${text.slice(0, 80)}`);
  }
  function markImportantSeen(m) {
    const t = Date.parse(m.created_at);
    if (t > (Number(ls.get('zyron.impSeen')) || 0)) ls.set('zyron.impSeen', String(t));
  }
  function showImportant(m) {
    if (imp.ids.has(m.id)) return;
    imp.ids.add(m.id); imp.queue.push(m); nextImportant();
  }
  function nextImportant() {
    if (imp.showing || !imp.queue.length) return;
    const m = imp.queue.shift(); imp.showing = m;
    let pop;
    const close = (open) => { markImportantSeen(m); pop.remove(); imp.showing = null; if (open) { S.channel = 'general'; go('chat'); } nextImportant(); };
    const ok = h('button', { class: 'btn', type: 'button', text: imp.queue.length ? `Got it (${imp.queue.length} more)` : 'Got it', onclick: () => close(false) });
    pop = h('div', { class: 'alert-pop', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'Important message' },
      h('div', { class: 'alert-card' },
        h('span', { class: 'imp-tag', text: 'IMPORTANT' }),
        h('div', { class: 'alert-from' }, headEl(m.user_id), h('span', null, h('b', { text: nameOf(m.user_id) }), h('small', { text: fmtDay(m.created_at) + ' · ' + fmtTime(m.created_at) }))),
        h('p', { class: 'alert-body' }, m.body ? bodyNodes(m.body, mentionRe()) : 'Sent a file or voice note.'),
        h('div', { class: 'alert-foot' }, h('button', { class: 'btn ghost', type: 'button', text: 'Open chat', onclick: () => close(true) }), ok)));
    document.body.append(pop);
    ok.focus();
  }
  // Anyone who was offline when something important was posted sees it the next time they open HQ.
  function catchUpImportant() {
    const seen = Number(ls.get('zyron.impSeen')) || (Date.now() - 864e5);
    S.msgs.filter((m) => m.channel === 'important' && m.user_id !== api.me() && Date.parse(m.created_at) > seen).slice(-3).forEach(showImportant);
  }

  function renderNotifyBar() {
    const bar = $('#notify-bar'); if (!bar) return;
    let kids = null;
    if (!notifOK()) {
      if (isIOS() && !isStandalone() && !ls.get('zyron.iosTip')) {
        kids = [h('p', { text: 'To get notifications on iPhone: tap Share, then Add to Home Screen, then open Zyron HQ from your Home Screen.' }),
          h('button', { class: 'btn sm ghost', type: 'button', text: 'Got it', onclick: () => { ls.set('zyron.iosTip', '1'); renderNotifyBar(); } })];
      }
    } else if (Notification.permission === 'default' && !S.nbHide) {
      kids = [h('p', { text: 'Turn on notifications so messages, @tags and important posts reach you.' }),
        h('button', { class: 'btn sm blue', type: 'button', text: 'Turn on', onclick: enableNotifications }),
        h('button', { class: 'btn sm ghost', type: 'button', text: 'Not now', onclick: () => { S.nbHide = true; renderNotifyBar(); } })];
    }
    bar.classList.toggle('hidden', !kids);
    bar.replaceChildren(...(kids || []));
  }
  async function enableNotifications() {
    try {
      const p = await Notification.requestPermission();
      if (p === 'granted') {
        toast('Notifications are on', 'ok');
        notify('Zyron HQ', 'Notifications are on. Messages, @tags and important posts will show up here.', { tag: 'zyron-welcome' });
        subscribePush();
      } else toast('Notifications are blocked. Switch them on in your browser or phone settings.', 'err');
    } catch (e) { toast(errText(e), 'err'); }
    renderNotifyBar();
  }
  const b64u = (s) => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
  // Optional: real push for when the app is closed. Needs the setup in README ("Notifications when HQ is closed").
  async function subscribePush() {
    if (!cfg.vapidPublicKey || !('PushManager' in window) || !('serviceWorker' in navigator) || !notifOK() || Notification.permission !== 'granted') return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(cfg.vapidPublicKey) }));
      await api.savePush(sub.toJSON());
    } catch (e) { /* push is optional */ }
  }
  function dailyCheck() {
    if (!S.ready || S.onboarding) return;
    const now = new Date();
    if (now.getHours() < 8 || S.dailyDone === today() || ls.get('zyron.daily') === today()) return;
    S.dailyDone = today(); ls.set('zyron.daily', today());
    toast("Let's make some money", 'ok');
    notify('Zyron HQ', "Let's make some money", { tag: 'zyron-daily', view: 'board' });
  }
  setInterval(dailyCheck, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') dailyCheck(); });
  function afterEnter() {
    renderNotifyBar();
    subscribePush();
    if (!S.onboarding) { catchUpImportant(); dailyCheck(); }
  }

  // ---------- leaderboard (under the task board) ----------
  function leaderboard() {
    const rows = [...S.profiles.values()].map((p) => ({ p, w: work(p.id), cred: credOf(p.id) }));
    const panel = (title, sorted, right, sub) => h('section', { class: 'leader panel', 'aria-label': title },
      h('div', { class: 'inv-head' }, h('h2', { text: title })),
      h('ol', { class: 'lb' }, sorted.length ? sorted.slice(0, 10).map(({ p, w, cred }, i) => h('li', { class: p.id === api.me() ? 'me' : '' },
        h('span', { class: 'rank', text: String(i + 1) }), headEl(p.id, 'xs'),
        h('span', { class: 'who' }, p.display_name, h('small', { class: 'sub', text: sub(w) })), h('b', { text: right(w, cred) }))) : [h('li', { class: 'empty', text: 'No crew yet.' })]));
    const byCred = [...rows].sort((a, b) => b.cred - a.cred || a.p.display_name.localeCompare(b.p.display_name));
    const byWork = [...rows].sort((a, b) => b.w.done - a.w.done || b.w.urgentDone - a.w.urgentDone || b.w.doing - a.w.doing || b.cred - a.cred);
    return h('div', { class: 'lead' },
      panel('Street cred', byCred, (w, c) => String(c), (w) => `${w.done} done · ${w.doing} in progress`),
      panel('Hardest workers', byWork, (w) => `${w.done} done`, (w) => `${w.urgentDone} urgent · ${w.doing} in progress`),
      h('p', { class: 'fine lead-note', text: 'Start a task +3, send it to review +6, finish it +10 street cred. Urgent tasks pay double.' }));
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
      const w = work(p.id);
      return h('article', { class: 'member panel' }, miniStage(p.avatar, p.display_name),
        h('div', { class: 'info' },
          h('div', { class: 'name' }, h('span', { class: 'dot' + (S.online.has(p.id) ? ' on' : ''), title: S.online.has(p.id) ? 'Online' : 'Offline' }), h('h3', { text: p.display_name })),
          h('p', { class: 'fine', text: `${p.role || 'Crew'} · ${open} open task${open === 1 ? '' : 's'} · ${w.done} done` }),
          tagRow(p),
          h('div', { class: 'statrow' }, [['Style', st.style], ['Drip', st.drip], ['Street cred', credOf(p.id)]].map(([l, n]) => h('div', { class: 'stat' }, h('b', { text: String(n) }), h('small', { text: l })))),
          p.id === api.me() ? h('button', { class: 'btn sm', type: 'button', text: 'Edit my character', onclick: () => go('me') }) : null));
    }));
  }

  function tagChips(userId, max = 3) {
    const tags = [...S.tags.values()].filter((t) => t.user_id === userId).slice(0, max);
    if (!tags.length) return null;
    return h('span', { class: 'mtags mini' }, tags.map((t) => h('span', { class: 'mtag mini ' + (TAG_COLORS.some(([c]) => c === t.color) ? t.color : 'blue'), text: t.label })));
  }
  function tagRow(p) {
    const tags = [...S.tags.values()].filter((t) => t.user_id === p.id);
    const row = h('div', { class: 'mtags' }, tags.map((t) => h('span', { class: 'mtag ' + (TAG_COLORS.some(([c]) => c === t.color) ? t.color : 'blue') }, t.label,
      S.isTagAdmin ? h('button', { type: 'button', class: 'mtag-x', 'aria-label': `Remove tag ${t.label}`, text: '×', onclick: async () => { try { await api.removeTag(t.id); S.tags.delete(t.id); renderView(); } catch (e) { toast(errText(e), 'err'); } } }) : null)));
    if (S.isTagAdmin) {
      const add = h('button', { type: 'button', class: 'mtag add', text: '+ Tag', onclick: () => {
        const label = h('input', { type: 'text', maxlength: 24, placeholder: 'e.g. Lead dev', 'aria-label': 'Tag name' });
        const color = h('select', { 'aria-label': 'Tag colour' }, TAG_COLORS.map(([v, l]) => h('option', { value: v, text: l })));
        const form = h('form', { class: 'tag-form', onsubmit: async (e) => {
          e.preventDefault();
          const v = label.value.trim().slice(0, 24);
          if (!v) { label.classList.remove('bad'); void label.offsetWidth; label.classList.add('bad'); return; }
          try { const r = await api.addTag(p.id, v, color.value); S.tags.set(r.id, r); renderView(); toast('Tag added', 'ok'); } catch (err) { toast(errText(err), 'err'); }
        } }, label, color, h('button', { class: 'btn sm blue', type: 'submit', text: 'Add' }), h('button', { class: 'btn sm ghost', type: 'button', text: 'Cancel', onclick: () => form.replaceWith(add) }));
        add.replaceWith(form); label.focus();
      } });
      row.append(add);
    }
    return row;
  }

  // ---------- leads ----------
  const LEAD_STATUS = [['new', 'New'], ['contacted', 'Contacted'], ['proposal', 'Proposal sent'], ['won', 'Won'], ['lost', 'Lost']];
  const safeHref = (u) => (/^https?:\/\//i.test(u || '') ? u : null);
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u || ''; } };
  const leadByPlace = (pid) => [...S.leads.values()].find((l) => l.place_id === pid);
  const EMAIL_RE = /^[^\s@<>()",;:]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$/i;
  const emailsFor = (site) => { const e = site && S.leadEmails.get(site); return e && e.emails ? e.emails : []; };
  async function scanEmails(places) {
    const urls = [...new Set(places.map((p) => p.website).filter((u) => u && !S.leadEmails.has(u)))];
    urls.forEach((u) => S.leadEmails.set(u, { state: 'loading' }));
    paintEmails();
    for (let i = 0; i < urls.length; i += 8) {
      const batch = urls.slice(i, i + 8);
      try {
        const r = await api.scout({ action: 'contacts', urls: batch });
        batch.forEach((u) => { const x = (r.results || {})[u] || {}; S.leadEmails.set(u, { state: x.error ? 'error' : x.blocked ? 'blocked' : 'done', emails: x.emails || [], facebook: safeHref(x.facebook), instagram: safeHref(x.instagram) }); });
      } catch (e) { batch.forEach((u) => S.leadEmails.set(u, { state: 'error', emails: [] })); }
      paintEmails();
    }
  }
  function emailLine(site) {
    const el = h('p', { class: 'lead-email fine' });
    el.dataset.site = site;
    fillEmail(el);
    return el;
  }
  function fillEmail(el) {
    const st = S.leadEmails.get(el.dataset.site);
    const em = st && st.emails ? st.emails : [];
    if (!st || st.state === 'loading') el.replaceChildren('✉ Looking for an email…');
    else if (em.length) el.replaceChildren('✉ ', h('a', { href: 'mailto:' + em[0], text: em[0] }), em.length > 1 ? h('span', { text: ` +${em.length - 1} more`, title: em.slice(1).join(', ') }) : null);
    else {
      const socials = [st.facebook && h('a', { href: st.facebook, target: '_blank', rel: 'noopener noreferrer', text: 'Facebook' }), st.instagram && h('a', { href: st.instagram, target: '_blank', rel: 'noopener noreferrer', text: 'Instagram' })].filter(Boolean);
      const msg = st.state === 'error' ? "✉ Couldn't open their website" : st.state === 'blocked' ? '✉ Their site blocks automatic checks. Open it to look' : '✉ No email on their website';
      el.replaceChildren(msg, socials.length ? ' · try ' : '', ...socials.flatMap((a, i) => (i ? [' or ', a] : [a])));
    }
  }
  function paintEmails() { document.querySelectorAll('.lead-email').forEach(fillEmail); }
  const googleUrl = (p) => safeHref(p.maps_url) || 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: `${p.name} ${p.address || ''}`.trim() });
  const normUrl = (u) => { u = String(u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u.replace(/^\/+/, ''); try { const x = new URL(u); return /\./.test(x.hostname) ? x.toString() : null; } catch (e) { return null; } };
  const FOOD_BEAUTY = /restaurant|food|kota|take ?away|cafe|coffee|bakery|catering|salon|barber|hair|nail|beauty|spa|lash/i;

  function analyze(lead) {
    const a = lead.audit, issues = [], notes = [];
    const add = (w, title, why) => issues.push({ w, title, why });
    if (!lead.website) {
      add(60, 'No website found', "When people search for you there's nowhere to see your prices, menu or work, or to book. Many will pick a competitor who has one.");
    } else if (!a) {
      return { score: null, issues: [], notes: ['Run the website check to see what to improve.'], pkg: null };
    } else if (!a.reachable) {
      add(60, "Website doesn't load", 'Customers who click the link on Google get an error or a blank page.');
    } else {
      const p = a.psi || {};
      if (a.status >= 400) add(50, `Website shows an error (${a.status})`, 'Visitors see an error page instead of the business.');
      if (a.noindex) add(25, 'Hidden from Google', 'The site tells Google not to list it, so it never shows up in searches.');
      if (!a.viewport) add(20, 'Not built for phones', 'Most customers browse on their phone, and this site shows the desktop layout shrunk down, which is hard to read and tap.');
      const testNote = (lcp) => `In Google's mobile speed test, which copies a budget phone on slow mobile data, the main content took ${lcp} to finish loading${p.fcp ? ` (something first appears after ${p.fcp})` : ''}. On fast Wi-Fi it feels quicker, but many customers browse on mobile data.`;
      if (p.performance != null && p.performance < 50) add(20, `Slow on phones (${p.performance}/100 in Google's test)`, p.lcp ? testNote(p.lcp) : "Google's mobile speed test rates it as slow, so many visitors on mobile data may give up before it loads.");
      else if (p.performance != null && p.performance < 90) add(8, `Could be faster on phones (${p.performance}/100 in Google's test)`, p.lcp ? testNote(p.lcp) : "Google's mobile speed test says there's room to speed it up.");
      if (p.cls != null && parseFloat(p.cls) > 0.25) add(10, 'Page jumps around while loading', 'Text and buttons shift as images load, so people lose their place or tap the wrong thing.');
      if (!a.https) add(15, 'Not secure', 'There is no padlock, so browsers warn visitors the site is "Not secure", which scares off customers.');
      if (a.mixedContent) add(5, 'Mixed secure and insecure files', 'Parts of the page load insecurely, which can trigger browser warnings.');
      if ((p.seo != null && p.seo < 80) || !a.title || !a.metaDescription) {
        const why = [!a.metaDescription && 'there is no search description', (!a.title || a.titleLength < 15) && 'the page title is missing or too short'].filter(Boolean).join(' and ');
        add(10, 'Hard to find on Google' + (p.seo != null ? ` (SEO ${p.seo}/100)` : ''), (why ? why[0].toUpperCase() + why.slice(1) + ', so ' : '') + 'Google has little to show people searching for this kind of business.');
      }
      if (!a.whatsapp && !a.phoneLink) add(10, 'No one-tap WhatsApp or call button', 'Customers have to copy numbers by hand. A tap-to-WhatsApp button turns visitors into enquiries.');
      else if (!a.whatsapp) add(6, 'No WhatsApp button', 'Most local customers prefer WhatsApp to calling. A one-tap button gets more enquiries.');
      if (a.copyrightYear && a.copyrightYear < new Date().getFullYear() - 1) add(6, `Looks out of date (© ${a.copyrightYear})`, 'An old year in the footer makes people wonder if the business is still open.');
      if (p.accessibility != null && p.accessibility < 70) add(6, `Hard for some people to use (${p.accessibility}/100)`, 'Small text, low contrast or missing labels make it harder to read, especially on phones.');
      if (!a.ogImage) add(4, 'Plain link previews', 'When the link is shared on WhatsApp or Facebook it shows up without an image.');
      if (a.images > 3 && a.imagesMissingAlt / a.images > 0.5) add(3, 'Images missing descriptions', 'Google and screen readers can\'t tell what the photos show.');
      if (!a.structuredData) add(3, "Google can't read the business details", 'Hours, address and reviews aren\'t marked up, so Google shows less in search results.');
      if (!a.favicon) add(2, 'No tab icon', 'The browser tab shows a blank icon instead of the logo.');
      if (a.builder && /Wix|GoDaddy|Weebly|Google Sites|Jimdo/.test(a.builder)) notes.push(`Built with ${a.builder}. These builders are often slower and harder to customise.`);
      if (a.ms > 3000) notes.push(`The page took ${(a.ms / 1000).toFixed(1)} s to download.`);
    }
    issues.sort((x, y) => y.w - x.w);
    const score = Math.max(0, 100 - issues.reduce((t, i) => t + i.w, 0));
    let pkg;
    if (!lead.website) pkg = FOOD_BEAUTY.test(lead.category + ' ' + lead.name) ? 'WhatsApp glow-up + Launch' : 'Launch';
    else if (score < 55) pkg = 'Launch (website rebuild)';
    else if (issues.some((i) => /WhatsApp/.test(i.title))) pkg = 'WhatsApp glow-up';
    else pkg = 'Website care and improvements';
    return { score, issues, notes, pkg };
  }

  function proposal(lead) {
    const r = analyze(lead);
    const me = (S.me && S.me.display_name) || 'the Zyron team';
    const trust = lead.rating ? ` You've already earned ${lead.rating}★ from ${lead.reviews || 'your'} reviews on Google, so people clearly like what you do.` : '';
    const lines = [`Hi ${lead.name} team,`, '', `My name is ${me} from Zyron Studios, a local studio that designs and builds websites, apps and graphics.`];
    if (!lead.website) {
      lines.push('', `We came across ${lead.name} and couldn't find a website for you.${trust} Right now, when someone looks you up online, there's nowhere for them to see what you offer, check prices or get in touch in one tap.`);
    } else {
      lines.push('', `We had a look at your website (${hostOf(lead.website)}) and noticed a few things that could be costing you customers:`);
      r.issues.slice(0, 5).forEach((i) => lines.push(`• ${i.title}: ${i.why}`));
    }
    lines.push('', 'What we would do:');
    const fix = {
      'No website found': 'Build a fast, mobile-first website with your services, prices and photos',
      'Not built for phones': 'Rebuild the site so it looks and works great on phones',
      'Not secure': 'Move the site to secure hosting with the padlock (HTTPS)',
      'Hard to find on Google': 'Set up your titles, descriptions and Google Business Profile so you show up in local searches',
      'No one-tap WhatsApp or call button': 'Add one-tap WhatsApp and call buttons on every page',
      'No WhatsApp button': 'Add a one-tap WhatsApp button and a simple order or booking page'
    };
    const todo = new Set();
    r.issues.forEach((i) => { const k = Object.keys(fix).find((f) => i.title.startsWith(f)); if (k) todo.add(fix[k]); else if (/Slow|faster/.test(i.title)) todo.add('Make the site load in under 3 seconds on a phone'); else if (/jumps around/.test(i.title)) todo.add('Stop the page jumping around while it loads'); else if (/out of date/.test(i.title)) todo.add('Refresh the design and content so it looks current'); });
    if (!lead.website) { todo.add('Add one-tap WhatsApp and call buttons'); todo.add('Set up or update your Google Business Profile so the website shows up when people search for you'); }
    [...todo].slice(0, 5).forEach((t) => lines.push(`• ${t}`));
    lines.push('', `We'd suggest our ${r.pkg} package. We'd love to show you a quick free mock-up first. Would you be open to a 10-minute chat this week?`, '', "If you'd rather not hear from us, just reply \"no thanks\" and we won't contact you again.", '', `${me}`, 'Zyron Studios', 'zyron-studios.netlify.app · wearezyronstudios@gmail.com');
    return lines.join('\n');
  }

  async function runSearch(more) {
    if (S.leadBusy) return;
    const what = S.leadQuery.what.trim();
    if (!what) { const i = $('#l-what'); if (i) { i.classList.remove('bad'); void i.offsetWidth; i.classList.add('bad'); i.focus(); } return; }
    S.leadBusy = true; renderView();
    try {
      const r = await api.scout({ action: 'search', what, where: S.leadQuery.where.trim(), pageToken: more ? S.leadNext : '' });
      S.leadResults = more ? S.leadResults.concat(r.places || []) : (r.places || []);
      S.leadNext = r.nextPageToken || null;
      setTimeout(() => scanEmails(S.leadResults), 0);
      if (!S.leadResults.length) toast('No businesses found. Try a different search.');
    } catch (e) { toast(errText(e), 'err'); } finally { S.leadBusy = false; renderView(); }
  }
  async function saveLead(place) {
    const have = leadByPlace(place.place_id);
    if (have) return have;
    const row = { place_id: place.place_id, name: String(place.name).slice(0, 200), address: String(place.address || '').slice(0, 300), phone: String(place.phone || '').slice(0, 40), website: String(place.website || '').slice(0, 500), maps_url: String(place.maps_url || '').slice(0, 500), category: String(place.category || '').slice(0, 80), rating: place.rating, reviews: place.reviews, email: String(place.email || emailsFor(place.website)[0] || '').slice(0, 200) };
    const r = await api.saveLead(row); S.leads.set(r.id, r); return r;
  }
  async function auditLead(lead) {
    if (!lead.website) return lead;
    toast('Checking the website. This can take up to a minute…');
    const a = await api.scout({ action: 'audit', url: lead.website });
    const patch = { audit: a, audited_at: new Date().toISOString() };
    if (!lead.email && a.emails && a.emails.length) patch.email = a.emails[0];
    const r = await api.updateLead(lead.id, patch);
    S.leads.set(r.id, r); return r;
  }

  function viewLeads() {
    const tabs = h('div', { class: 'seg', role: 'group', 'aria-label': 'Leads' },
      h('button', { type: 'button', 'aria-pressed': String(S.leadTab === 'find'), text: 'Find businesses', onclick: () => { S.leadTab = 'find'; renderView(); } }),
      h('button', { type: 'button', 'aria-pressed': String(S.leadTab === 'pipeline'), text: `Pipeline (${S.leads.size})`, onclick: () => { S.leadTab = 'pipeline'; renderView(); } }));
    return h('div', { class: 'leads' }, h('div', { class: 'toolbar' }, tabs), S.leadTab === 'find' ? leadFind() : leadPipeline());
  }
  function leadFind() {
    const what = h('input', { type: 'search', id: 'l-what', placeholder: 'e.g. salons, kota, plumbers, dentists', maxlength: 80, value: S.leadQuery.what, oninput: (e) => { S.leadQuery.what = e.target.value; } });
    const where = h('input', { type: 'search', id: 'l-where', placeholder: 'Area or city', maxlength: 80, value: S.leadQuery.where, oninput: (e) => { S.leadQuery.where = e.target.value; } });
    const form = h('form', { class: 'lead-search panel', onsubmit: (e) => { e.preventDefault(); runSearch(false); } },
      h('label', { class: 'field', for: 'l-what' }, h('span', { text: 'What kind of business' }), what),
      h('label', { class: 'field', for: 'l-where' }, h('span', { text: 'Where' }), where),
      h('button', { class: 'btn blue', type: 'submit', disabled: S.leadBusy }, h('span', { svg: ICON.leads }), S.leadBusy ? 'Searching…' : 'Find businesses'));
    const res = S.leadResults;
    const none = res.filter((p) => !p.website).length;
    const filt = h('div', { class: 'seg', role: 'group', 'aria-label': 'Filter' }, [['all', `All (${res.length})`], ['none', `No website listed (${none})`], ['has', `Has website (${res.length - none})`]].map(([k, l]) =>
      h('button', { type: 'button', 'aria-pressed': String(S.leadFilter === k), text: l, onclick: () => { S.leadFilter = k; renderView(); } })));
    const shown = res.filter((p) => S.leadFilter === 'all' || (S.leadFilter === 'none' ? !p.website : !!p.website));
    const list = h('div', { class: 'lead-list' }, shown.map((p) => {
      const saved = leadByPlace(p.place_id);
      const site = safeHref(p.website);
      return h('article', { class: 'lcard panel' + (p.website ? '' : ' hot') },
        h('div', { class: 'lead-top' }, h('h3', { text: p.name }), p.website ? h('span', { class: 'tag low', text: 'Has website' }) : h('span', { class: 'tag high', text: 'No website listed' })),
        h('p', { class: 'fine', text: [p.category, p.rating ? `${p.rating}★ (${p.reviews || 0})` : ''].filter(Boolean).join(' · ') }),
        h('p', { class: 'fine', text: [p.address, p.phone].filter(Boolean).join(' · ') }),
        site ? h('a', { class: 'lead-site', href: site, target: '_blank', rel: 'noopener noreferrer', text: hostOf(site) }) : null,
        site ? emailLine(p.website) : null,
        h('div', { class: 'lead-acts' },
          h('button', { class: 'btn sm' + (saved ? '' : ' blue'), type: 'button', text: saved ? 'Open lead' : 'Save lead', onclick: async () => { try { const l = await saveLead(p); openLead(l.id); } catch (e) { toast(errText(e), 'err'); } } }),
          p.website ? h('button', { class: 'btn sm', type: 'button', text: 'Check website', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Checking…'; try { let l = await saveLead(p); l = await auditLead(l); openLead(l.id); } catch (err) { toast(errText(err), 'err'); b.disabled = false; b.textContent = 'Check website'; } } }) : null,
          h('a', { class: 'btn sm ghost', href: googleUrl(p), target: '_blank', rel: 'noopener noreferrer', text: 'Check on Google', title: p.website ? 'See their Google listing' : 'Make sure they really have no website before you pitch' })));
    }));
    const mName = h('input', { type: 'text', id: 'm-name', maxlength: 200, required: true, placeholder: 'Business name' });
    const mSite = h('input', { type: 'text', inputmode: 'url', autocapitalize: 'off', spellcheck: 'false', id: 'm-site', maxlength: 500, placeholder: 'Website, if they have one' });
    const mEmail = h('input', { type: 'text', inputmode: 'email', autocapitalize: 'off', spellcheck: 'false', id: 'm-email', maxlength: 200, placeholder: 'Email, if you have one' });
    const mPhone = h('input', { type: 'text', inputmode: 'tel', id: 'm-phone', maxlength: 40, placeholder: 'Phone or WhatsApp' });
    const mArea = h('input', { type: 'text', id: 'm-area', maxlength: 300, placeholder: 'Area, e.g. Newton Park' });
    const mCat = h('input', { type: 'text', id: 'm-cat', maxlength: 80, placeholder: 'Type, e.g. Salon' });
    const manual = h('details', { class: 'manual panel' }, h('summary', { text: 'Add a business yourself' }),
      h('p', { class: 'fine', text: 'Spotted a business on Google Maps, Instagram or the street? Add it here to check its website and get a proposal.' }),
      h('form', { class: 'manual-form', onsubmit: async (e) => {
        e.preventDefault();
        const website = normUrl(mSite.value);
        if (website === null) { mSite.classList.add('bad'); mSite.focus(); return toast("That website address doesn't look right.", 'err'); }
        if (!mName.value.trim()) { mName.focus(); return; }
        if (mEmail.value.trim() && !EMAIL_RE.test(mEmail.value.trim())) { mEmail.classList.add('bad'); mEmail.focus(); return toast("That email doesn't look right.", 'err'); }
        const b = e.submitter; if (b) b.disabled = true;
        try {
          let l = await saveLead({ place_id: 'manual:' + crypto.randomUUID(), name: mName.value.trim(), address: mArea.value.trim(), phone: mPhone.value.trim(), website, maps_url: '', category: mCat.value.trim(), rating: null, reviews: null, email: mEmail.value.trim().toLowerCase() });
          [mName, mSite, mEmail, mPhone, mArea, mCat].forEach((i) => { i.value = ''; });
          openLead(l.id);
          if (l.website) { l = await auditLead(l); openLead(l.id); }
        } catch (err) { toast(errText(err), 'err'); } finally { if (b) b.disabled = false; }
      } },
        h('label', { class: 'field', for: 'm-name' }, h('span', { text: 'Name' }), mName),
        h('label', { class: 'field', for: 'm-site' }, h('span', { text: 'Website' }), mSite),
        h('label', { class: 'field', for: 'm-email' }, h('span', { text: 'Email' }), mEmail),
        h('label', { class: 'field', for: 'm-phone' }, h('span', { text: 'Phone' }), mPhone),
        h('label', { class: 'field', for: 'm-area' }, h('span', { text: 'Area' }), mArea),
        h('label', { class: 'field', for: 'm-cat' }, h('span', { text: 'Type' }), mCat),
        h('button', { class: 'btn blue', type: 'submit', text: 'Add lead' })));
    return h('div', null, form, manual,
      res.length ? h('div', { class: 'toolbar' }, filt, h('span', { class: 'fine', text: 'Business data © TomTom' })) : h('p', { class: 'empty', text: 'Search for a type of business and an area. Businesses with no website listed get a red border. Tap "Check on Google" to make sure before you pitch, because those are your easiest wins.' }),
      list,
      S.leadNext ? h('button', { class: 'btn', type: 'button', text: 'Load more', disabled: S.leadBusy, onclick: () => runSearch(true) }) : null);
  }
  function leadPipeline() {
    const leads = [...S.leads.values()].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    if (!leads.length) return h('p', { class: 'empty', text: 'No saved leads yet. Find businesses and save the ones you want to pitch.' });
    return h('div', { class: 'pipe' }, LEAD_STATUS.map(([st, label]) => {
      const list = leads.filter((l) => l.status === st);
      return h('section', { class: 'col', 'aria-label': label }, h('div', { class: 'col-head' }, label, h('span', { class: 'count', text: String(list.length) })),
        h('div', { class: 'col-list' }, list.length ? list.map((l) => { const r = analyze(l); return h('button', { class: 'card', type: 'button', onclick: () => openLead(l.id) },
          h('h3', { text: l.name }),
          h('span', { class: 'meta' }, l.website ? h('span', { class: 'tag low', text: hostOf(l.website) }) : h('span', { class: 'tag high', text: 'No website listed' }),
            r.score != null ? h('span', { class: 'tag ' + (r.score < 50 ? 'high' : r.score < 80 ? 'medium' : 'low'), text: `Health ${r.score}` }) : null,
            l.owner ? headEl(l.owner, 'xs') : null)); }) : h('p', { class: 'empty', text: '—' })));
    }));
  }

  let leadDlg = null;
  function openLead(id) {
    const l = S.leads.get(id);
    if (!l) return;
    if (leadDlg) leadDlg.remove();
    const r = analyze(l), a = l.audit;
    const status = h('select', { id: 'ld-status', 'aria-label': 'Status' }, LEAD_STATUS.map(([v, t]) => h('option', { value: v, text: t, selected: l.status === v })));
    const owner = h('select', { id: 'ld-owner', 'aria-label': 'Owner' }, h('option', { value: '', text: 'Nobody yet' }), [...S.profiles.values()].map((p) => h('option', { value: p.id, text: p.display_name, selected: l.owner === p.id })));
    const webIn = h('input', { type: 'text', inputmode: 'url', autocapitalize: 'off', spellcheck: 'false', id: 'ld-web', maxlength: 500, value: l.website || '', placeholder: 'Paste their website if you find one' });
    const mailIn = h('input', { type: 'text', inputmode: 'email', autocapitalize: 'off', spellcheck: 'false', id: 'ld-email', maxlength: 200, value: l.email || '', placeholder: 'Their email address' });
    const otherMails = (a && a.emails ? a.emails : emailsFor(l.website)).filter((e) => e !== (l.email || ''));
    const notes = h('textarea', { id: 'ld-notes', maxlength: 4000, value: l.notes || '', placeholder: 'Who you spoke to, what they said, next step…' });
    const prop = h('textarea', { id: 'ld-prop', class: 'prop', value: proposal(l), 'aria-label': 'Proposal draft' });
    const ring = (label, v) => h('div', { class: 'ring ' + (v == null ? '' : v < 50 ? 'bad' : v < 90 ? 'mid' : 'good') }, h('b', { text: v == null ? '–' : String(v) }), h('small', { text: label }));
    const site = safeHref(l.website);
    const checks = a && a.reachable ? [['Secure (HTTPS)', a.https], ['Works on phones', a.viewport], ['WhatsApp button', a.whatsapp], ['Call button', a.phoneLink], ['Search description', !!a.metaDescription], ['Link preview image', a.ogImage], ['Business details for Google', a.structuredData], ['Up to date', !(a.copyrightYear && a.copyrightYear < new Date().getFullYear() - 1)]] : [];
    const body = h('form', { method: 'dialog', onsubmit: async (e) => {
      e.preventDefault();
      try { const w = normUrl(webIn.value); if (w === null) { webIn.classList.add('bad'); webIn.focus(); return toast("That website address doesn't look right.", 'err'); }
      const em = mailIn.value.trim().toLowerCase(); if (em && !EMAIL_RE.test(em)) { mailIn.classList.add('bad'); mailIn.focus(); return toast("That email doesn't look right.", 'err'); }
      const patch = { status: status.value, owner: owner.value || null, notes: notes.value.slice(0, 4000), email: em }; if (w !== (l.website || '')) Object.assign(patch, { website: w, audit: null, audited_at: null });
      const u = await api.updateLead(l.id, patch); S.leads.set(u.id, u); leadDlg.close(); renderView(); toast('Lead saved', 'ok'); } catch (err) { toast(errText(err), 'err'); }
    } },
      h('div', { class: 'modal-head' }, h('h2', { text: l.name }), h('button', { class: 'btn icon ghost', type: 'button', 'aria-label': 'Close', text: '✕', onclick: () => leadDlg.close() })),
      h('p', { class: 'fine', text: [l.category, l.rating ? `${l.rating}★ from ${l.reviews || 0} Google reviews` : '', l.address, l.phone].filter(Boolean).join(' · ') }),
      h('p', { class: 'lead-links' }, site ? h('a', { href: site, target: '_blank', rel: 'noopener noreferrer', text: 'Website: ' + hostOf(site) }) : h('span', { class: 'tag high', text: 'No website listed' }), h('a', { href: googleUrl(l), target: '_blank', rel: 'noopener noreferrer', text: 'Check on Google' })),
      h('label', { class: 'field', for: 'ld-web' }, h('span', { text: 'Website' }), h('div', { class: 'web-row' }, webIn,
        h('button', { class: 'btn sm', type: 'button', text: l.audit ? 'Check again' : 'Check website', onclick: async (e) => {
          const b = e.currentTarget, w = normUrl(webIn.value);
          if (!w) { webIn.classList.add('bad'); webIn.focus(); return toast(w === null ? "That website address doesn't look right." : 'Add their website first.', 'err'); }
          b.disabled = true; b.textContent = 'Checking…';
          try { let cur = S.leads.get(l.id); if (cur.website !== w) { cur = await api.updateLead(l.id, { website: w, audit: null, audited_at: null }); S.leads.set(cur.id, cur); } await auditLead(cur); openLead(l.id); } catch (err) { toast(errText(err), 'err'); b.disabled = false; b.textContent = 'Check website'; }
        } }))),
      h('label', { class: 'field', for: 'ld-email' }, h('span', { text: 'Email' }), mailIn,
        !l.email && !otherMails.length && (safeHref(a && a.facebookUrl) || safeHref(a && a.instagramUrl) || (S.leadEmails.get(l.website) || {}).facebook)
          ? h('span', { class: 'fine' }, 'No email on their website. Try ', [safeHref(a && a.facebookUrl) || (S.leadEmails.get(l.website) || {}).facebook, safeHref(a && a.instagramUrl) || (S.leadEmails.get(l.website) || {}).instagram].map((u, i) => u ? [i ? 'or ' : null, h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: i ? 'Instagram ' : 'Facebook ' })] : null), 'and paste it here.') : null,
        otherMails.length ? h('span', { class: 'fine' }, 'Also on their website: ', otherMails.map((e, i) => [i ? ', ' : '', h('button', { class: 'linkish', type: 'button', text: e, onclick: () => { mailIn.value = e; } })])) : null),
      h('div', { class: 'grid2' }, h('label', { class: 'field', for: 'ld-status' }, h('span', { text: 'Status' }), status), h('label', { class: 'field', for: 'ld-owner' }, h('span', { text: 'Owner' }), owner)),
      l.website ? h('section', { class: 'audit' },
        h('div', { class: 'audit-head' }, h('h3', { text: 'Website check' }), a && a.checkedAt ? h('span', { class: 'fine', text: 'Checked ' + fmtDay(a.checkedAt).replace(/^(Today|Yesterday)$/, (m) => m.toLowerCase()) }) : null),
        a ? h('div', { class: 'rings' }, ring('Health', r.score), ring('Speed test', a.psi && a.psi.performance), ring('Google SEO', a.psi && a.psi.seo), ring('Access', a.psi && a.psi.accessibility)) : h('p', { class: 'fine', text: 'Not checked yet.' }),
        a && !a.psi && a.reachable ? h('p', { class: 'fine', text: "Google's speed test didn't respond this time, so speed scores are missing." }) : null,
        checks.length ? h('ul', { class: 'checks' }, checks.map(([t, ok]) => h('li', { class: ok ? 'ok' : 'no' }, h('span', { text: ok ? '✓' : '✗' }), t))) : null) : null,
      r.issues.length ? h('section', { class: 'issues' }, h('h3', { text: 'What to pitch' }), h('ol', null, r.issues.slice(0, 6).map((i) => h('li', null, h('b', { text: i.title }), h('span', { text: ' ' + i.why })))), r.notes.map((n) => h('p', { class: 'fine', text: n }))) : null,
      r.pkg ? h('p', { class: 'pkg' }, 'Suggested package: ', h('b', { text: r.pkg })) : null,
      h('div', { class: 'field' }, h('span', { text: 'Proposal draft (edit before sending)' }), prop,
        h('div', { class: 'lead-acts' }, h('button', { class: 'btn sm blue', type: 'button', text: 'Email proposal', onclick: async (e) => {
            const to = mailIn.value.trim();
            if (!EMAIL_RE.test(to)) { mailIn.classList.add('bad'); mailIn.focus(); return toast(to ? "That email doesn't look right." : 'Add their email first.', 'err'); }
            const cur = S.leads.get(l.id) || l;
            const btn = e.currentTarget;
            if ((cur.status !== 'new' || /Emailed proposal/.test(cur.notes || '')) && btn.dataset.armed !== '1') {
              btn.dataset.armed = '1'; setTimeout(() => { btn.dataset.armed = ''; }, 5000);
              return toast("This lead has already been contacted. Only send a first cold email once (POPIA). Click again if they replied and asked for it.");
            }
            btn.dataset.armed = '';
            const link = h('a', { href: `mailto:${to}?subject=${encodeURIComponent('A few ideas for ' + l.name + "'s website")}&body=${encodeURIComponent(prop.value)}` });
            link.click();
            try {
              const line = `Emailed proposal to ${to} on ${new Date().toLocaleDateString('en-ZA')}`;
              const patch = { email: to.toLowerCase(), notes: ((notes.value ? notes.value + '\n' : '') + line).slice(0, 4000) };
              if (cur.status === 'new') patch.status = 'contacted';
              const u = await api.updateLead(l.id, patch); S.leads.set(u.id, u);
              notes.value = u.notes; status.value = u.status;
            } catch (err) { toast(errText(err), 'err'); }
          } }),
          h('button', { class: 'btn sm', type: 'button', text: 'Copy proposal', onclick: async () => { try { await navigator.clipboard.writeText(prop.value); toast('Proposal copied', 'ok'); } catch (e) { prop.select(); toast('Press Ctrl+C to copy'); } } }),
          h('button', { class: 'btn sm ghost', type: 'button', text: 'Rewrite from latest check', onclick: () => { prop.value = proposal(S.leads.get(l.id)); } }))),
      h('label', { class: 'field', for: 'ld-notes' }, h('span', { text: 'Notes' }), notes),
      h('div', { class: 'modal-foot' },
        h('button', { class: 'btn danger left', type: 'button', text: 'Delete', onclick: async () => { if (!confirmInline(body, 'Delete this lead?')) return; try { await api.deleteLead(l.id); S.leads.delete(l.id); leadDlg.close(); renderView(); } catch (err) { toast(errText(err), 'err'); } } }),
        h('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => leadDlg.close() }), h('button', { class: 'btn blue', type: 'submit', text: 'Save' })));
    leadDlg = h('dialog', { class: 'modal wide' }, body);
    document.body.append(leadDlg);
    leadDlg.showModal();
  }

  // ---------- arcade ----------
  const GAMES = [
    { id: 'stars', name: 'Star Catch', blurb: 'Catch the stars, dodge the bugs. Gold stars are worth 5.', controls: 'Arrow keys, or drag on the screen' },
    { id: 'snake', name: 'Chrome Snake', blurb: "Eat stars and grow. Don't hit the walls or yourself.", controls: 'Arrow keys, WASD, swipe or the pad' }
  ];
  const arcade = { game: 'stars', raf: 0, cleanup: null };
  function stopArcade() { cancelAnimationFrame(arcade.raf); arcade.raf = 0; if (arcade.cleanup) { arcade.cleanup(); arcade.cleanup = null; } }
  const myBest = (g) => ((S.scores.get(api.me() + ':' + g) || {}).best || 0);
  function viewArcade() {
    const g = GAMES.find((x) => x.id === arcade.game);
    const canvas = h('canvas', { id: 'game', width: '360', height: '480', 'aria-label': g.name + ' game', tabindex: '0' });
    const overlay = h('div', { class: 'overlay', id: 'overlay' });
    const pad = arcade.game === 'snake' ? h('div', { class: 'dpad', 'aria-label': 'Controls' }, [['up', '▲'], ['left', '◀'], ['down', '▼'], ['right', '▶']].map(([d, t]) => h('button', { type: 'button', class: 'd-' + d, 'data-dir': d, 'aria-label': d, text: t }))) : null;
    const wrap = h('div', { class: 'arcade' },
      h('nav', { class: 'games panel', 'aria-label': 'Games' }, h('p', { class: 'lbl', text: 'Games' }), GAMES.map((x) => h('button', { class: 'game-pick', type: 'button', 'aria-pressed': String(arcade.game === x.id), onclick: () => { arcade.game = x.id; renderView(); } },
        h('b', { text: x.name }), h('small', { text: x.blurb }), h('span', { class: 'best', text: 'Your best: ' + myBest(x.id) })))),
      h('section', { class: 'console panel' }, h('div', { class: 'screen stage', svg: GLOBE }, canvas, overlay), pad, h('p', { class: 'fine center', text: 'Controls: ' + g.controls })),
      h('aside', { class: 'leader panel', 'aria-label': 'High scores' }, h('div', { class: 'inv-head' }, h('h2', { text: 'High scores' })), h('ol', { class: 'lb', id: 'lb' })));
    queueMicrotask(() => { setupGame(); renderLeaderboard(); });
    return wrap;
  }
  function renderLeaderboard() {
    const ol = $('#lb'); if (!ol) return;
    const rows = [...S.scores.values()].filter((r) => r.game === arcade.game && r.best > 0 && S.profiles.has(r.user_id)).sort((a, b) => b.best - a.best).slice(0, 10);
    ol.replaceChildren(...(rows.length ? rows.map((r, i) => h('li', { class: r.user_id === api.me() ? 'me' : '' }, h('span', { class: 'rank', text: String(i + 1) }), headEl(r.user_id, 'xs'), h('span', { class: 'who', text: nameOf(r.user_id) }), h('b', { text: String(r.best) })))
      : [h('li', { class: 'empty', text: 'No scores yet. Be the first.' })]));
  }
  function spark(ctx, x, y, s, fill, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(0.6, -4.3, 3, -1, 7.1, 0); ctx.bezierCurveTo(3, 1, 0.6, 4.3, 0, 10); ctx.bezierCurveTo(-0.6, 4.3, -3, 1, -7.1, 0); ctx.bezierCurveTo(-3, -1, -0.6, -4.3, 0, -10);
    ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  }
  function setupGame() {
    const canvas = $('#game'), overlay = $('#overlay');
    if (!canvas) return;
    const W = 360, H = 480, dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
    const head = new Image();
    head.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(A.svg(S.me ? S.me.avatar : null, { mode: 'head' }).replace('<svg ', '<svg width="120" height="120" '));
    let game = null;
    const keys = new Set();
    const make = () => (arcade.game === 'snake' ? snakeGame(ctx, W, H) : starGame(ctx, W, H, head, keys));
    const showMenu = (title, sub, btnText, extra) => {
      overlay.replaceChildren(h('h3', { text: title }), sub ? h('p', { text: sub }) : null, extra || null, h('button', { class: 'btn blue', type: 'button', text: btnText, onclick: start }));
      overlay.classList.remove('hidden');
    };
    function start() {
      game = make(); overlay.classList.add('hidden'); canvas.focus({ preventScroll: true });
      let last = performance.now();
      const frame = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        game.step(dt); game.draw();
        if (game.over) return finish(game.score);
        arcade.raf = requestAnimationFrame(frame);
      };
      arcade.raf = requestAnimationFrame(frame);
    }
    async function finish(score) {
      arcade.raf = 0;
      const prev = myBest(arcade.game);
      const beat = score > prev;
      showMenu('Game over', `Score: ${score}`, 'Play again', beat && score > 0 ? h('p', { class: 'newbest', text: 'New personal best!' }) : h('p', { text: 'Your best: ' + prev }));
      if (beat && score > 0) {
        S.scores.set(api.me() + ':' + arcade.game, { user_id: api.me(), game: arcade.game, best: score });
        renderLeaderboard();
        try { const b = await api.submitScore(arcade.game, Math.min(1000000, Math.floor(score))); S.scores.set(api.me() + ':' + arcade.game, { user_id: api.me(), game: arcade.game, best: b }); renderLeaderboard(); }
        catch (e) { toast(errText(e), 'err'); }
      }
    }
    const kd = (e) => {
      if (!game || game.over || !arcade.raf) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', ' '].includes(k)) {
        if (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
        e.preventDefault(); keys.add(k); if (game.key) game.key(k);
      }
    };
    const ku = (e) => keys.delete(e.key.toLowerCase());
    let sx = 0, sy = 0, dragging = false;
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; };
    const pd = (e) => { dragging = true; [sx, sy] = pos(e); if (game && game.point) game.point(sx); };
    const pm = (e) => { if (dragging && game && game.point) game.point(pos(e)[0]); };
    const pu = (e) => {
      if (!dragging) return; dragging = false;
      const [x, y] = pos(e), dx = x - sx, dy = y - sy;
      if (game && game.key && Math.max(Math.abs(dx), Math.abs(dy)) > 24) game.key(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'arrowright' : 'arrowleft') : (dy > 0 ? 'arrowdown' : 'arrowup'));
    };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu);
    for (const b of document.querySelectorAll('.dpad button')) b.addEventListener('click', () => { if (game && game.key) game.key('arrow' + b.dataset.dir); });
    arcade.cleanup = () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('pointerup', pu); };
    const g = GAMES.find((x) => x.id === arcade.game);
    ctx.clearRect(0, 0, W, H);
    showMenu(g.name, g.blurb, 'Start', h('p', { text: 'Your best: ' + myBest(g.id) }));
  }
  function hud(ctx, W, score, right) {
    ctx.fillStyle = 'rgba(5,0,60,.45)'; ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = '#FFFAEE'; ctx.font = 'italic 15px Michroma, Inter Tight, sans-serif'; ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillText('SCORE ' + score, 12, 18);
    ctx.textAlign = 'right'; ctx.fillText(right, W - 12, 18);
  }
  function starGame(ctx, W, H, head, keys) {
    const st = { over: false, score: 0 };
    let px = W / 2, target = null, lives = 3, t = 0, spawn = 0, items = [], hit = 0;
    st.point = (x) => { target = Math.max(34, Math.min(W - 34, x)); };
    st.step = (dt) => {
      t += dt; spawn -= dt; hit = Math.max(0, hit - dt);
      const dir = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      if (dir) { px += dir * 320 * dt; target = null; } else if (target != null) px += (target - px) * Math.min(1, dt * 14);
      px = Math.max(34, Math.min(W - 34, px));
      if (spawn <= 0) {
        spawn = Math.max(0.28, 0.85 - t * 0.012);
        const r = Math.random();
        items.push({ x: 20 + Math.random() * (W - 40), y: -16, vy: 120 + t * 5 + Math.random() * 70, kind: r < 0.1 ? 'gold' : r < 0.32 ? 'bug' : 'star', rot: Math.random() * 6 });
      }
      for (const it of items) { it.y += it.vy * dt; it.rot += dt * 2; }
      items = items.filter((it) => {
        if (it.y > H - 74 && it.y < H - 34 && Math.abs(it.x - px) < 38) {
          if (it.kind === 'bug') { lives -= 1; hit = 0.4; if (lives <= 0) st.over = true; } else st.score += it.kind === 'gold' ? 5 : 1;
          return false;
        }
        return it.y < H + 20;
      });
    };
    st.draw = () => {
      ctx.clearRect(0, 0, W, H);
      for (const it of items) {
        if (it.kind === 'bug') {
          ctx.fillStyle = '#E5383B'; ctx.beginPath(); ctx.arc(it.x, it.y, 11, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#0B0A2E'; ctx.lineWidth = 2; ctx.stroke();
          ctx.beginPath(); for (const s of [-1, 1]) for (const k of [-6, 0, 6]) { ctx.moveTo(it.x + s * 10, it.y + k); ctx.lineTo(it.x + s * 17, it.y + k - 3); } ctx.stroke();
        } else spark(ctx, it.x, it.y, it.kind === 'gold' ? 1.9 : 1.4, it.kind === 'gold' ? '#FFC93C' : '#FFFAEE', it.rot);
      }
      ctx.fillStyle = hit ? '#E5383B' : '#D9DCE4';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px - 38, H - 46, 76, 14, 7) : ctx.rect(px - 38, H - 46, 76, 14); ctx.fill();
      if (head.complete && head.naturalWidth) ctx.drawImage(head, px - 30, H - 104, 60, 60);
      hud(ctx, W, st.score, '♥'.repeat(Math.max(0, lives)));
    };
    return st;
  }
  function snakeGame(ctx, W, H) {
    const st = { over: false, score: 0 };
    const C = 24, cols = W / C, rows = (H - 34) / C | 0, top = 34;
    let snake = [{ x: 7, y: 12 }, { x: 7, y: 13 }, { x: 7, y: 14 }], dir = { x: 0, y: -1 }, next = dir, acc = 0, food = null;
    const place = () => { do { food = { x: Math.random() * cols | 0, y: Math.random() * rows | 0 }; } while (snake.some((p) => p.x === food.x && p.y === food.y)); };
    place();
    st.key = (k) => {
      const m = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
      if (m && !(m[0] === -dir.x && m[1] === -dir.y)) next = { x: m[0], y: m[1] };
    };
    st.step = (dt) => {
      acc += dt;
      const tick = Math.max(0.065, 0.16 - st.score / 2500);
      while (acc >= tick && !st.over) {
        acc -= tick; dir = next;
        const hd = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        if (hd.x < 0 || hd.y < 0 || hd.x >= cols || hd.y >= rows || snake.some((p) => p.x === hd.x && p.y === hd.y)) { st.over = true; break; }
        snake.unshift(hd);
        if (hd.x === food.x && hd.y === food.y) { st.score += 10; place(); } else snake.pop();
      }
    };
    st.draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(159,211,255,.12)'; ctx.lineWidth = 1;
      for (let x = 0; x <= cols; x++) { ctx.beginPath(); ctx.moveTo(x * C, top); ctx.lineTo(x * C, top + rows * C); ctx.stroke(); }
      for (let y = 0; y <= rows; y++) { ctx.beginPath(); ctx.moveTo(0, top + y * C); ctx.lineTo(W, top + y * C); ctx.stroke(); }
      spark(ctx, food.x * C + C / 2, top + food.y * C + C / 2, 1.1, '#FFC93C', performance.now() / 400);
      snake.forEach((p, i) => {
        const g = ctx.createLinearGradient(0, top + p.y * C, 0, top + p.y * C + C);
        g.addColorStop(0, i === 0 ? '#FFFFFF' : '#F2F3F8'); g.addColorStop(0.5, '#D9DCE4'); g.addColorStop(1, '#9AA0B4');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(p.x * C + 2, top + p.y * C + 2, C - 4, C - 4, 6) : ctx.rect(p.x * C + 2, top + p.y * C + 2, C - 4, C - 4); ctx.fill();
        if (i === 0) { ctx.fillStyle = '#0B0A2E'; ctx.beginPath(); ctx.arc(p.x * C + C / 2 - 4 + dir.x * 3, top + p.y * C + C / 2 - 3 + dir.y * 3, 2.2, 0, 7); ctx.arc(p.x * C + C / 2 + 4 + dir.x * 3, top + p.y * C + C / 2 - 3 + dir.y * 3, 2.2, 0, 7); ctx.fill(); }
      });
      hud(ctx, W, st.score, 'LENGTH ' + snake.length);
    };
    return st;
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
      const earned = S.me ? work(S.me.id).pts : 0;
      $('#c-bars').replaceChildren(...[['Style', st.style], ['Drip', st.drip], ['Street cred', st.cred + earned]].map(([l, n]) => {
        const u = h('u'); u.style.width = Math.min(100, (n / 20) * 100) + '%';
        return h('div', { class: 'bar' }, h('span', { text: l }), h('i', null, u), h('span', { text: String(n) }));
      }), ...(earned ? [h('p', { class: 'fine', text: `Includes +${earned} street cred earned from tasks.` })] : []));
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
      if (S.onboarding) { S.onboarding = false; S.view = 'board'; history.replaceState(null, '', '#board'); renderShell(); afterEnter(); }
      else renderChrome();
    } catch (e) { toast(errText(e), 'err'); } finally { btn.disabled = false; }
  }

  // ---------- boot ----------
  async function boot() {
    registerSW();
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
