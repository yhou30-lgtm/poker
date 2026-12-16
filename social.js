/* Accounts, rankings, profile, stats, achievements, challenges, hand history, cosmetics.
   The game (index.html) talks to this file only through window.PokerHooks. */
(function(){
'use strict';
const cfg = window.POKER_CONFIG || {};
const configured = !!(cfg.url && cfg.key && window.supabase && window.supabase.createClient);
const hooks = window.PokerHooks = {};
let sb = null, state = null, items = null, defs = null, bootError = '';
let lastStats = null, recovering = false, recoveryError = false;

/* ---------- small helpers ---------- */
function h(tag, attrs, ...kids){
  const e = document.createElement(tag);
  for(const k in (attrs||{})){
    const v = attrs[k];
    if(k === 'class') e.className = v;
    else if(k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if(v === true) e.setAttribute(k, '');
    else if(v !== false && v != null) e.setAttribute(k, v);
  }
  for(const c of kids.flat()){ if(c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
const $ = id => document.getElementById(id);
const fmt = n => Number(n||0).toLocaleString();
const TITLES = [[51,'Legend'],[36,'Shark'],[21,'Pro'],[11,'Regular'],[6,'Amateur'],[1,'Beginner']];
const titleOf = l => TITLES.find(t => l >= t[0])[1];
const xpFor = l => 30*(l-1)*(l-1);
const AVATARS = {spade:'♠',heart:'♥',diamond:'♦',club:'♣',star:'★',knight:'♞',gem:'◆',crown:'♛'};
const PERIODS = [['day','Today'],['week','This week'],['month','This month'],['all','All time']];
const KINDS = [['avatar','Avatar'],['frame','Name frame'],['card_back','Card back'],['table_bg','Table'],['card_design','Card design']];
const okKey = s => /^[a-z_]{2,20}$/.test(s||'') ? s : '';

function avatarEl(avatar, frame, cls){
  const a = okKey(avatar) || 'spade';
  return h('span', {class:'av '+(cls||'')+' fr-'+(okKey(frame)||'none')+(a==='heart'||a==='diamond'?' red':''), 'aria-hidden':'true'}, AVATARS[a] || '♠');
}
function toast(msg, bad){
  let box = $('toasts'); if(!box){ box = h('div', {id:'toasts', 'aria-live':'polite'}); document.body.append(box); }
  const t = h('div', {class:'toast'+(bad?' bad':'')}, msg);
  box.append(t); setTimeout(() => t.remove(), bad ? 7000 : 5500);
}
function rpc(name, args){
  return sb.rpc(name, args || {}).then(r => { if(r.error) throw new Error(r.error.message); return r.data; });
}
function niceError(e){
  const m = String((e && e.message) || e);
  const rl = m.match(/rename limit: next change allowed (.+)$/); if(rl) return 'You can change your username again on '+rl[1]+'.';
  if(/reset limit/.test(m)) return 'You used all 5 resets for today. They return at midnight Pacific time.';
  if(/same password|different from the old/i.test(m)) return 'Choose a password you have not used on this account before.';
  if(/Invalid login/i.test(m)) return 'Wrong email or password.';
  if(/already registered|already been registered/i.test(m)) return 'That email already has an account. Sign in instead.';
  if(/Password should be/i.test(m)) return 'Password must be at least 6 characters.';
  if(/rate limit/i.test(m) && !/too fast/.test(m)) return 'Too many attempts. Wait a few minutes and try again.';
  if(/Email not confirmed/i.test(m)) return 'Confirm your email first. Check your inbox for the link.';
  if(/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Could not reach the server. Check your connection.';
  return m;
}

/* ---------- modal ---------- */
let lastFocus = null;
function openModal(title, body, wide){
  let ov = $('ov');
  if(!ov){
    ov = h('div', {id:'ov', onclick: e => { if(e.target === ov) closeModal(); }});
    document.body.append(ov);
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && ov.classList.contains('on')) closeModal(); });
  }
  if(!ov.classList.contains('on')) lastFocus = document.activeElement;
  const x = h('button', {class:'mx', 'aria-label':'Close', onclick: closeModal}, '×');
  ov.replaceChildren(h('div', {class:'modal'+(wide?' wide':''), role:'dialog', 'aria-modal':'true', 'aria-label':title},
    h('div', {class:'mhead'}, h('h2', null, title), x), h('div', {class:'mbody'}, body)));
  ov.classList.add('on'); document.body.classList.add('modal-open'); x.focus();
}
function closeModal(){
  const ov = $('ov'); if(!ov) return;
  ov.classList.remove('on'); ov.replaceChildren(); document.body.classList.remove('modal-open');
  if(lastFocus && lastFocus.focus) lastFocus.focus();
}
function tabsEl(list, current, onPick){
  return h('div', {class:'tabs', role:'tablist'}, list.map(([k,l]) =>
    h('button', {class:'tab'+(k===current?' on':''), role:'tab', 'aria-selected':k===current, onclick: () => onPick(k)}, l)));
}

/* ---------- cosmetics ---------- */
function applyCosmetics(p){
  const b = document.body;
  [...b.classList].filter(c => /^(cb|tb|cd)-/.test(c)).forEach(c => b.classList.remove(c));
  if(!p) return;
  const set = (pre, v, dflt) => { const k = okKey(v); if(k && k !== dflt) b.classList.add(pre+k); };
  set('cb-', p.card_back, 'crimson'); set('tb-', p.table_bg, 'green'); set('cd-', p.card_design, 'classic');
}
async function loadRefs(){
  if(items) return;
  const [a, b] = await Promise.all([
    sb.from('cosmetic_items').select('*').order('sort'),
    sb.from('achievement_defs').select('*')]);
  if(a.error) throw new Error(a.error.message);
  if(b.error) throw new Error(b.error.message);
  items = a.data; defs = Object.fromEntries(b.data.map(d => [d.key, d]));
}
function unlocked(it, level, achKeys){
  if(it.req_kind === 'none') return true;
  if(it.req_kind === 'level') return level >= Number(it.req_value);
  return achKeys.has(it.req_value);
}
function reqText(it){
  if(it.req_kind === 'level') return 'Level '+it.req_value;
  if(it.req_kind === 'achievement') return (defs && defs[it.req_value] ? defs[it.req_value].label : it.req_value)+' badge';
  return '';
}

/* ---------- session ---------- */
async function refreshState(){
  state = await rpc('get_state');
  lastStats = {hands: state.profile.hands, won: state.profile.wins, biggest: state.profile.biggest_pot};
  applyCosmetics(state.profile); paintHeader();
  return state;
}
function paintHeader(){
  const box = $('hright'); if(!box) return;
  const reset = $('reset');
  const nodes = [];
  nodes.push(h('button', {class:'hbtn', id:'bhelp', onclick: () => showGuide('basics')}, 'How to play'));
  nodes.push(h('button', {class:'hbtn', id:'blb', onclick: () => showLeaderboard('day')}, 'Leaderboard'));
  if(state){
    const l = state.level;
    nodes.push(h('button', {class:'hbtn acct', id:'bacct', onclick: () => showProfile('overview')},
      avatarEl(state.profile.avatar, state.profile.frame, 'sm'), state.profile.username, h('span', {class:'lvl'}, 'Lv '+l)));
    reset.textContent = 'Reset chips ('+state.resets_left+' left today)';
  } else {
    nodes.push(h('button', {class:'hbtn acct', id:'bacct', onclick: showAuth, disabled: !configured, title: configured ? '' : 'Accounts are not set up yet'}, 'Sign in'));
    reset.textContent = 'Reset chips';
  }
  box.replaceChildren(...nodes, reset);
}

/* ---------- sign in / create account ---------- */
function showAuth(mode){
  mode = mode === 'signup' ? 'signup' : 'signin';
  const err = h('div', {class:'err', role:'alert'}), msg = h('div', {class:'okmsg'});
  const user = h('input', {type:'text', autocomplete:'username', maxlength:'16', required:true});
  const email = h('input', {type:'email', autocomplete:'email', required:true});
  const pw = h('input', {type:'password', autocomplete: mode==='signup' ? 'new-password' : 'current-password', minlength:'6', required:true});
  const go = h('button', {class:'btn main', type:'submit'}, mode === 'signup' ? 'Create account' : 'Sign in');
  const form = h('form', {onsubmit: async ev => {
    ev.preventDefault(); err.textContent = ''; msg.textContent = ''; go.disabled = true;
    try{
      if(mode === 'signup'){
        const name = user.value.trim();
        if(!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Error('Username must be 3 to 16 letters, numbers or underscores.');
        if(!(await rpc('username_available', {p_name:name}))) throw new Error('That username is taken.');
        const r = await sb.auth.signUp({email: email.value.trim(), password: pw.value, options:{data:{username:name}}});
        if(r.error) throw r.error;
        if(!r.data.session){ msg.textContent = 'Check your email and click the confirmation link, then sign in here.'; go.disabled = false; return; }
      } else {
        const r = await sb.auth.signInWithPassword({email: email.value.trim(), password: pw.value});
        if(r.error) throw r.error;
      }
      location.reload();
    }catch(e){ err.textContent = niceError(e); go.disabled = false; }
  }},
    mode === 'signup' ? h('label', {class:'field'}, 'Username (shown on the leaderboard)', user) : null,
    h('label', {class:'field'}, 'Email', email),
    h('label', {class:'field'}, 'Password', pw),
    err, msg, go,
    mode === 'signin' ? h('button', {class:'nmbtn', type:'button', style:'margin-left:14px;color:var(--mute);text-decoration:underline', onclick: () => showForgot(email.value.trim())}, 'Forgot password?') : null);
  openModal(mode === 'signup' ? 'Create account' : 'Sign in', [
    tabsEl([['signin','Sign in'],['signup','Create account']], mode, showAuth),
    h('p', {class:'note'}, 'Guests can play and reset chips as often as they like, but guests are never ranked. Accounts get up to 5 resets a day and appear on the leaderboard.'),
    form]);
  (mode === 'signup' ? user : email).focus();
}

/* ---------- forgot / reset password ---------- */
function showForgot(prefill){
  const err = h('div', {class:'err', role:'alert'}), msg = h('div', {class:'okmsg', role:'status'});
  const email = h('input', {type:'email', autocomplete:'email', required:true, value: prefill || ''});
  const go = h('button', {class:'btn main', type:'submit'}, 'Send reset link');
  const form = h('form', {onsubmit: async ev => {
    ev.preventDefault(); err.textContent = ''; msg.textContent = ''; go.disabled = true;
    try{
      const r = await sb.auth.resetPasswordForEmail(email.value.trim(), {redirectTo: new URL('./', location.href).href});
      if(r.error) throw r.error;
      msg.textContent = 'If an account exists for that email, a reset link is on its way. Check your inbox and spam folder. The link works once.';
    }catch(e){ err.textContent = niceError(e); }
    go.disabled = false;
  }}, h('label', {class:'field'}, 'Email for your account', email), err, msg, go,
    h('button', {class:'nmbtn', type:'button', style:'margin-left:14px;color:var(--mute);text-decoration:underline', onclick: () => showAuth('signin')}, 'Back to sign in'));
  openModal('Reset your password', [h('p', {class:'note'}, 'Enter your email and we will send a link to choose a new password.'), form]);
  email.focus();
}
function showNewPassword(){
  const err = h('div', {class:'err', role:'alert'});
  const a = h('input', {type:'password', autocomplete:'new-password', minlength:'6', required:true});
  const b = h('input', {type:'password', autocomplete:'new-password', minlength:'6', required:true});
  const go = h('button', {class:'btn main', type:'submit'}, 'Save new password');
  const form = h('form', {onsubmit: async ev => {
    ev.preventDefault(); err.textContent = '';
    if(a.value !== b.value){ err.textContent = 'The two passwords do not match.'; return; }
    go.disabled = true;
    try{
      const r = await sb.auth.updateUser({password: a.value});
      if(r.error) throw r.error;
      history.replaceState(null, '', location.pathname);
      location.reload();
    }catch(e){ err.textContent = niceError(e); go.disabled = false; }
  }}, h('label', {class:'field'}, 'New password (at least 6 characters)', a), h('label', {class:'field'}, 'Repeat new password', b), err, go);
  openModal('Choose a new password', [h('p', {class:'note'}, 'You are signed in through your reset link. Set a new password to finish.'), form]);
  a.focus();
}

/* ---------- how to play ---------- */
function showGuide(tab){
  if(!window.PokerGuide) return toast('The guide could not be loaded. Refresh the page.', true);
  const g = window.PokerGuide(h);
  const cur = g.tabs.find(t => t[0] === tab) || g.tabs[0];
  openModal('How to play', [
    tabsEl(g.tabs.map(t => [t[0], t[1]]), cur[0], showGuide),
    h('div', {class:'guide'}, cur[2]())], true);
  const ov = $('ov'); if(ov) ov.scrollTop = 0;
}

/* ---------- leaderboard ---------- */
async function showLeaderboard(period){
  const list = h('div', null, h('p', {class:'note'}, 'Loading...'));
  openModal('Leaderboard', [
    tabsEl(PERIODS, period, showLeaderboard),
    h('p', {class:'note'}, 'Ranked by the most chips a player held at any point in the period. Days run on US Pacific time and weeks start on Monday.'),
    list]);
  try{
    if(!configured) throw new Error('Rankings are not set up yet.');
    const d = await rpc('leaderboard', {p:period});
    const rows = d.top.map(r => h('li', {class:'lbrow'+(r.rank===1?' first':'')+(state && r.username===state.profile.username?' me':'')},
      h('div', {class:'rk'}, r.rank===1 ? '1' : r.rank),
      avatarEl(r.avatar, r.frame),
      h('div', null,
        h('button', {class:'nmbtn', onclick: () => showPublic(r.username)}, r.username), r.rank===1 ? h('span', {class:'crown', title:'Number one'}, '♛') : null,
        h('div', {class:'sub'}, 'Lv '+r.level+' '+titleOf(r.level)+'  ·  now '+fmt(r.chips))),
      h('div', {class:'val'}, fmt(r.value), h('small', null, 'peak chips'))));
    const out = [];
    out.push(rows.length ? h('ol', {class:'lb'}, rows) : h('p', {class:'note'}, 'Nobody is ranked for this period yet. Play a hand while signed in to be first.'));
    if(state){
      if(d.me) out.push(h('div', {class:'yourpos'}, d.me.rank <= 5 ? 'You are #'+d.me.rank+' with a peak of '+fmt(d.me.value)+'.'
        : 'Your position: #'+d.me.rank+' of '+d.total+', with a peak of '+fmt(d.me.value)+'.'));
      else out.push(h('div', {class:'yourpos'}, 'You have no ranked hands for this period yet. Play a hand to enter the board.'));
    } else {
      out.push(h('div', {class:'yourpos'}, 'You are playing as a guest, so you are not ranked. ', h('button', {class:'nmbtn', style:'text-decoration:underline', onclick: () => showAuth('signup')}, 'Create an account'), ' to compete.'));
    }
    list.replaceChildren(...out);
  }catch(e){ list.replaceChildren(h('p', {class:'err'}, niceError(e))); }
}

/* ---------- profiles ---------- */
function statGrid(p, extra){
  const wr = p.hands ? Math.round(1000*p.wins/p.hands)/10+'%' : '0%';
  const cells = [
    ['Hands played', fmt(p.hands)], ['Games played', fmt(p.games)], ['Hands won', fmt(p.wins)], ['Win rate', wr],
    ['Biggest pot won', fmt(p.biggest_pot)], ['Highest balance', fmt(p.peak_chips)],
    ['Chips won (total)', fmt(p.won_total)], ['Chips lost (total)', fmt(p.lost_total)], ['Longest win streak', fmt(p.best_streak)]];
  if(extra) cells.push(...extra);
  return h('div', {class:'grid'}, cells.map(([l,v]) => h('div', {class:'stat'}, h('b', null, v), h('span', null, l))));
}
const PLABEL = {day:'daily', week:'weekly', month:'monthly', all:'all-time'};
function badgeGrid(have){
  return h('div', {class:'badges'}, Object.values(defs).map(d => h('div', {class:'badge'+(have.has(d.key)?'':' off')}, h('b', null, (have.has(d.key)?'✓ ':'')+d.label), d.description)));
}
async function showPublic(name){
  openModal(name, h('p', {class:'note'}, 'Loading...'));
  try{
    await loadRefs();
    const p = await rpc('public_profile', {p_name:name});
    if(!p) throw new Error('Player not found.');
    const head = h('div', {class:'phead'}, avatarEl(p.avatar, p.frame, 'big'), h('div', null,
      h('h3', null, p.username), h('div', {class:'sub'}, 'Level '+p.level+' '+titleOf(p.level)+'  ·  joined '+new Date(p.created_at).toLocaleDateString()),
      h('div', {class:'sub'}, 'Current chips '+fmt(p.chips))));
    openModal(p.username, [head,
      statGrid(p, [['Best ranking', p.best_rank ? '#'+p.best_rank+' ('+PLABEL[p.best_rank_period]+')' : 'None yet']]),
      h('div', {class:'h4'}, 'Achievements'), badgeGrid(new Set(p.achievements))]);
  }catch(e){ openModal(name, h('p', {class:'err'}, niceError(e))); }
}
async function showProfile(tab){
  if(!state) return showAuth();
  const p = state.profile;
  const body = h('div', null, h('p', {class:'note'}, 'Loading...'));
  openModal('Your profile', [tabsEl([['overview','Overview'],['challenges','Daily challenges'],['achievements','Achievements'],['history','Hand history'],['custom','Customize']], tab, showProfile), body]);
  try{
    await refreshState(); await loadRefs();
    const q = state.profile, lvl = state.level, have = new Set(state.achievements.map(a => a.key));
    if(tab === 'overview'){
      const lo = xpFor(lvl), hi = xpFor(lvl+1), pct = Math.min(100, Math.round(100*(q.xp-lo)/(hi-lo)));
      body.replaceChildren(
        h('div', {class:'phead'}, avatarEl(q.avatar, q.frame, 'big'), h('div', null,
          h('h3', null, q.username), h('div', {class:'sub'}, 'Level '+lvl+' '+titleOf(lvl)+'  ·  joined '+new Date(q.created_at).toLocaleDateString()),
          h('div', {class:'sub'}, 'Current chips '+fmt(q.chips)+'  ·  '+fmt(q.xp)+' XP'),
          h('div', {class:'xpbar', title: fmt(hi-q.xp)+' XP to level '+(lvl+1)}, h('i', {style:'width:'+pct+'%'})))),
        statGrid(q, [['Best ranking', q.best_rank ? '#'+q.best_rank+' ('+PLABEL[q.best_rank_period]+')' : 'None yet']]),
        h('p', {class:'note'}, 'XP: 10 per hand, 15 more per win, 100 per badge, and the reward for each daily challenge. Titles: Beginner 1-5, Amateur 6-10, Regular 11-20, Pro 21-35, Shark 36-50, Legend 51+.'),
        renameBox(q),
        h('button', {class:'btn', onclick: async () => { await sb.auth.signOut(); location.reload(); }}, 'Sign out'));
    } else if(tab === 'challenges'){
      body.replaceChildren(h('p', {class:'note'}, 'Three new challenges every day (US Pacific time). Rewards are XP.'),
        ...state.challenges.map(c => h('div', {class:'chal'+(c.done?' done':'')},
          h('b', null, c.label), h('span', {class:'sub'}, '  ·  +'+c.xp+' XP'+(c.done?'  ·  done':'')),
          h('div', {class:'sub'}, c.progress+' / '+c.target),
          h('div', {class:'bar'}, h('i', {style:'width:'+Math.round(100*c.progress/c.target)+'%'})))));
    } else if(tab === 'achievements'){
      body.replaceChildren(badgeGrid(have));
    } else if(tab === 'history'){
      const r = await sb.from('hands').select('*').order('id', {ascending:false}).limit(50);
      if(r.error) throw new Error(r.error.message);
      body.replaceChildren(h('p', {class:'note'}, 'Your last 50 hands.'), r.data.length ? h('div', {class:'hist'}, r.data.map(handRow)) : h('p', {class:'note'}, 'No hands saved yet.'));
    } else {
      body.replaceChildren(customizer(q, lvl, have));
    }
  }catch(e){ body.replaceChildren(h('p', {class:'err'}, niceError(e))); }
}
function renameBox(q){
  const next = q.renamed_at ? new Date(new Date(q.renamed_at).getTime() + 7*864e5) : null;
  const locked = next && next > new Date();
  const input = h('input', {type:'text', maxlength:'16', value:q.username, autocomplete:'off', disabled: locked, 'aria-label':'New username'});
  const err = h('div', {class:'err', role:'alert'});
  const btn = h('button', {class:'btn', type:'submit', disabled: locked}, 'Change username');
  return h('form', {style:'margin:14px 0', onsubmit: async ev => {
    ev.preventDefault(); err.textContent = ''; btn.disabled = true;
    const name = input.value.trim();
    if(!/^[A-Za-z0-9_]{3,16}$/.test(name)){ err.textContent = 'Username must be 3 to 16 letters, numbers or underscores.'; btn.disabled = false; return; }
    try{ state = await rpc('rename_user', {p_name:name}); paintHeader(); toast('Username changed to '+state.profile.username+'.'); showProfile('overview'); }
    catch(e){ err.textContent = niceError(e); btn.disabled = false; }
  }}, h('div', {class:'h4'}, 'Username'), h('div', {class:'opts'}, input, btn),
    h('div', {class:'sub', style:'margin-top:6px'}, locked ? 'You can change it again on '+next.toLocaleDateString()+'.' : 'You can change it once every 7 days. 3 to 16 letters, numbers or underscores.'), err);
}
const STREETS = ['Preflop','Flop','Turn','River'];
function handRow(r){
  const when = new Date(r.played_at).toLocaleString([], {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
  const d = Number(r.delta);
  const acts = (r.actions || []).map(a => (STREETS[a.s] || '?')+': '+a.a+(a.n ? ' '+fmt(a.n) : ''));
  return h('details', null,
    h('summary', null, h('span', {class:'sub'}, when), h('span', {class:'cds'}, r.hole.join(' ')),
      h('span', {class:'sub'}, r.board.length ? 'Board '+r.board.join(' ') : 'No board'),
      h('span', {class:d>0?'g':d<0?'r':''}, (d>0?'+':'')+fmt(d)), h('span', {class:'sub'}, r.result+(r.hand_name ? ' ('+r.hand_name.toLowerCase()+')' : ''))),
    h('div', {class:'acts'}, 'Pot '+fmt(r.pot)+'  ·  blinds '+(r.blinds||'')+'  ·  balance after '+fmt(r.chips_after), h('br'),
      acts.length ? acts.join('  ·  ') : 'No decisions recorded.'));
}
function customizer(q, lvl, have){
  const pick = {avatar:q.avatar, frame:q.frame, card_back:q.card_back, table_bg:q.table_bg, card_design:q.card_design};
  const err = h('div', {class:'err', role:'alert'});
  const wrap = h('div', null, h('p', {class:'note'}, 'Items unlock by level or by badge. Nothing is for sale.'));
  const groups = KINDS.map(([kind, label]) => {
    const row = h('div', {class:'opts'});
    const paint = () => row.replaceChildren(...items.filter(i => i.kind === kind).map(it => {
      const open = unlocked(it, lvl, have);
      return h('button', {class:'opt'+(pick[kind]===it.key?' on':'')+(open?'':' lock'), type:'button', disabled: !open, 'aria-pressed': pick[kind]===it.key,
        onclick: () => { pick[kind] = it.key; applyCosmetics(Object.assign({}, state.profile, pick)); groups.forEach(g => g.paint()); }},
        kind==='avatar' ? avatarEl(it.key, 'none', 'sm') : null, it.label, open ? null : h('small', null, 'needs '+reqText(it)));
    }));
    paint();
    return {paint, node: [h('div', {class:'h4'}, label), row]};
  });
  const save = h('button', {class:'btn main', onclick: async () => {
    err.textContent = ''; save.disabled = true;
    try{
      state = await rpc('set_cosmetics', {p_avatar:pick.avatar, p_frame:pick.frame, p_card_back:pick.card_back, p_table_bg:pick.table_bg, p_card_design:pick.card_design});
      applyCosmetics(state.profile); paintHeader(); toast('Saved.');
    }catch(e){ err.textContent = niceError(e); }
    save.disabled = false;
  }}, 'Save');
  wrap.append(...groups.flatMap(g => g.node), err, h('div', {style:'margin-top:14px'}, save));
  return wrap;
}

/* ---------- hooks used by the game ---------- */
function milestone(res){
  if(res.level > res.level_before) toast([h('b', null, 'Level '+res.level), ' · '+titleOf(res.level)]);
  (res.new_achievements || []).forEach(k => toast([h('b', null, 'Badge unlocked: '), defs && defs[k] ? defs[k].label : k]));
  (res.challenges_done || []).forEach(c => toast([h('b', null, 'Challenge done: '), c.label+' (+'+c.xp+' XP)']));
}
const wait = ms => new Promise(r => setTimeout(r, ms));
hooks.loggedIn = () => !!state;
hooks.chips = () => state ? Number(state.profile.chips) : null;
hooks.stats = () => state ? lastStats : null;
hooks.badgeHtml = () => state ? '<span class="av sm fr-'+(okKey(state.profile.frame)||'none')+'">'+(AVATARS[okKey(state.profile.avatar)] || '♠')+'</span>' : '';
hooks.onHand = async rec => {
  if(!state) return null;
  const args = {p_chips:rec.chips, p_pot:rec.pot, p_won:rec.won, p_cat:rec.cat, p_showdown:rec.showdown,
    p_hole:rec.hole, p_board:rec.board, p_actions:rec.actions, p_result:rec.result, p_hand_name:rec.handName, p_blinds:rec.blinds};
  for(let i = 0; i < 2; i++){
    try{
      if(!defs) await loadRefs().catch(() => {});
      const res = await rpc('report_hand', args);
      state = res.state; lastStats = {hands: state.profile.hands, won: state.profile.wins, biggest: state.profile.biggest_pot};
      paintHeader(); milestone(res);
      return res;
    }catch(e){
      if(i === 0 && /too fast/.test(e.message)){ await wait(1200); continue; }
      toast('This hand was not saved: '+niceError(e)+' Your chips will return to your last saved balance.', true);
      try{ await refreshState(); }catch(_){}
      return null;
    }
  }
};
hooks.restart = async () => { if(!state) return; state = await rpc('restart_after_bust'); paintHeader(); };
hooks.reset = async () => {
  if(!state) return true;
  try{ await rpc('reset_chips'); return true; }
  catch(e){ toast(niceError(e), true); return false; }
};
hooks.resetsLeft = () => state ? state.resets_left : null;

/* ---------- start ---------- */
hooks.ready = (async () => {
  const box = $('hright');
  try{
    if(configured){
      const hash = location.hash || '';
      const linkError = /error_code=otp_expired|error_description=.*(expired|invalid)/i.test(hash) ? 'expired' : '';
      recovering = /type=recovery/.test(hash);
      sb = window.supabase.createClient(cfg.url, cfg.key);
      sb.auth.onAuthStateChange(ev => { if(ev === 'PASSWORD_RECOVERY') recovering = true; });
      if(linkError){ history.replaceState(null, '', location.pathname); recoveryError = true; }
      const s = await sb.auth.getSession();
      if(s.data && s.data.session) await refreshState();
    }
  }catch(e){
    bootError = niceError(e); state = null;
  }
  if(box) paintHeader();
  if(bootError){
    const m = document.querySelector('main');
    if(m) m.before(h('div', {class:'banner'}, 'Could not load your account ('+bootError+'). You are playing as a guest, so your chips will not be ranked.'));
  }
  if(!configured && box) $('blb').title = 'Accounts are not set up yet';
  if(recoveryError){ showForgot(''); const n = document.querySelector('.modal .note'); if(n) n.textContent = 'That reset link has expired or was already used. Enter your email to get a new one.'; }
  else if(recovering && sb){ await wait(300); showNewPassword(); }
})();
})();
