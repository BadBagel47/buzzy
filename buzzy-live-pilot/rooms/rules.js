// #408: Buzzy's game rules, run in the room by network-kit (mode 'server').
// They follow docs/GAME_RULES.md and do what src/client.js and database.rules.json
// do on Firebase, so the page (src/bridge.js) sees the same state with either backend.
//
// Messages from the page: {t:'cmd', rid, action, ...input}. The rules answer the sender
// {t:'res', rid, ok, error?, value?} and send everyone the room's view {t:'state', v}.
// The host's own page state (questions, answers) and the round history are kept with
// room.store and only ever sent to the host.

const HOST_ACTIONS = new Set(['configure', 'publish', 'select', 'moderate', 'celebrate', 'adjust', 'archive', 'get', 'start', 'stop', 'expire', 'retry', 'next', 'advance', 'grade']);
const PLAYER_ACTIONS = new Set(['buzz', 'ready']);
const ROUND_ACTIONS = new Set(['buzz', 'grade', 'start', 'stop', 'expire', 'retry', 'next', 'advance']);
const FIELD = /^[A-Za-z][A-Za-z0-9]*$/;
const MAX_BUZZ_CORRECTION_MS = 100;

class RuleError extends Error {}
const fail = (message) => { throw new RuleError(message); };
const emptyAttempt = () => ({n: 0, hits: {}, first: null, judgments: {}});
// #449, #431: names are compared by how they look. Invisible characters (zero-width, direction marks) are removed,
// letters from other alphabets that look like Latin ones count as the same letter, and case and extra spaces do not matter.
const LOOKALIKE = {а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ԛ: 'q', ԝ: 'w', α: 'a', β: 'b', ε: 'e', η: 'n', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', '0': 'o', '1': 'l', '|': 'l'};
/** The name as it is shown: invisible and control characters removed, spaces tidied. */
export const cleanName = (name) => String(name ?? '').normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
const nameKey = (name) => [...cleanName(name).toLocaleLowerCase('sv')].map((c) => LOOKALIKE[c] ?? c).join('').replace(/ /g, '');
export const sameName = (a, b) => nameKey(a) === nameKey(b);
const clamp = (allowNegative, before, requested) => (allowNegative === false && requested < 0 ? (before < 0 ? before : Math.max(0, before + requested)) : before + requested);

export function initialGame(now) {
  return {
    createdAt: now,
    control: {r: 1, a: 1, phase: 'ready', mode: 'timed', startedAt: 0, closedAt: 0, ms: 10000, timer: true, version: 0, commandId: '', resultUid: ''},
    attempt: emptyAttempt(),
    excluded: {r: 1, ids: {}},
    members: {}, scores: {}, moderation: {}, adjustments: {},
    settings: {}, presentation: null, selection: null, celebration: null,
    loads: {key: '', map: {}},
  };
}

/** #427: the question's text reaches players and the viewer only when the host shows the question. The image is sent ahead for preloading. */
function visiblePresentation(g) {
  const p = g.presentation;
  if (!p || p.shown || g.control.phase !== 'ready') return p;
  return {...p, text: ''};
}

/** What every participant may see. The host's own page keeps its question text; nothing secret is sent. */
export function view(room) {
  const g = room.game;
  const online = Object.fromEntries(room.players.map((p) => [p.id, p.status === 'online']));
  const viewers = room.players.filter((p) => p.role === 'viewer' && p.status === 'online').map((p) => p.id);
  return {
    ownerId: room.ownerId, createdAt: g.createdAt, control: g.control, attempt: g.attempt, excluded: g.excluded,
    members: g.members, scores: g.scores, moderation: g.moderation, adjustments: g.adjustments,
    settings: g.settings, presentation: visiblePresentation(g), selection: g.selection, celebration: g.celebration,
    loads: g.loads, online, viewers,
  };
}

function broadcast(room) { room.send('all', {t: 'state', v: view(room)}); }
function reply(room, who, rid, body) { if (rid) room.send([who.id], {t: 'res', rid, ...body}); }

function memberStatus(g, id) {
  const status = g.moderation[id];
  if (status === 'banned' || status === 'kicked') return status;
  const m = g.members[id];
  return m && m.fromRound <= g.control.r ? 'active' : 'waiting';
}

function pending(g) {
  const a = g.attempt;
  const hits = g.control.mode === 'first' ? (a.first ? [[a.first.uid, {i: 1}]] : []) : Object.entries(a.hits);
  // #458: a buzz from a player the host has removed no longer waits for a judgment.
  return hits.filter(([id]) => !a.judgments[id] && !['kicked', 'banned'].includes(g.moderation[id])).sort((x, y) => x[1].i - y[1].i);
}

async function storedObject(room, key) { return (await room.stored(key)) || {}; }

function newAttempt(g, round) {
  g.attempt = emptyAttempt();
  if (g.excluded.r !== round) g.excluded = {r: round, ids: {}};
}

function buzz(room, g, who, at) {
  const c = g.control, a = g.attempt;
  if (a.hits[who.id] || a.first?.uid === who.id) return; // a repeated buzz is counted once, also after the buzzers closed
  if (c.phase !== 'open') fail('The buzzers are not open.');
  if (c.timer !== false && room.now() > c.startedAt + c.ms) fail('Time is up.');
  if (memberStatus(g, who.id) !== 'active') fail('You are not playing this question.');
  if (g.excluded.ids[who.id] && !c.allowRepeat) fail('You cannot buzz again on this question.');
  // Fair order: when the buzz reached the room, less half the response time (at most 100 ms).
  const time = at - Math.min((who.rttMs ?? 0) / 2, MAX_BUZZ_CORRECTION_MS);
  if (c.mode === 'first') {
    if (!a.first) a.first = {uid: who.id, at: time};
    return;
  }
  a.n += 1;
  a.hits[who.id] = {i: a.n, at: time};
  // Until the host has judged anyone, a buzz that came in later but was pressed earlier moves ahead.
  if (!Object.keys(a.judgments).length) {
    Object.entries(a.hits).sort((x, y) => x[1].at - y[1].at || x[1].i - y[1].i).forEach(([, hit], index) => { hit.i = index + 1; });
  }
}

/**
 * #458, #472: when everyone who can buzz has buzzed, the room closes the buzzers. Checked after every change, not only
 * after a buzz: the last one who has not buzzed may also be removed by the host or leave the room.
 */
function closeWhenAllBuzzed(room, g) {
  const c = g.control;
  if (c.phase !== 'open' || c.mode !== 'timed') return;
  const eligible = Object.keys(g.members).filter((id) => memberStatus(g, id) === 'active' && (!g.excluded.ids[id] || c.allowRepeat));
  if (eligible.length && eligible.every((id) => g.attempt.hits[id])) g.control = {...c, phase: 'closed', closedAt: room.now(), version: c.version + 1};
}

function grade(room, g, x) {
  const c = g.control, a = g.attempt;
  const judged = a.judgments[x.playerId];
  if (judged) { if (judged.cmd === x.commandId) return; fail('Already judged.'); }
  if (!pending(g).some(([id]) => id === x.playerId)) fail('Select an ungraded buzz.');
  if (!['correct', 'incorrect'].includes(x.result)) fail('Invalid result.');
  const correct = x.result === 'correct';
  const before = g.scores[x.playerId] ?? 0;
  const after = clamp(c.allowNegative, before, correct ? (c.correct ?? 1) : (c.incorrect ?? 0));
  a.judgments[x.playerId] = {kind: x.result, delta: after - before, cmd: x.commandId, before, after, at: room.now()};
  g.scores[x.playerId] = after;
  if (!correct && !c.allowRepeat) g.excluded.ids[x.playerId] = true;
  if (correct || !['closed', 'finished'].includes(c.phase)) {
    g.control = {...c, phase: correct ? 'finished' : 'closed', version: c.version + 1, commandId: x.commandId, resultUid: correct ? x.playerId : '', closedAt: c.closedAt || room.now()};
  }
}

// #458: numbers from the host stay within sensible limits, so a large or odd value cannot break the room.
const MAX_POINTS = 10000, MIN_MS = 1000, MAX_MS = 600000;
const points = (v, fallback) => { const n = v ?? fallback; if (!Number.isFinite(n) || Math.abs(n) > MAX_POINTS) fail('Invalid points.'); return n; };
function settingsFrom(x) {
  const ms = x.durationMs || 10000;
  if (!Number.isFinite(ms) || ms < MIN_MS || ms > MAX_MS) fail('Invalid timer.');
  if (x.mode !== undefined && !['first', 'timed'].includes(x.mode)) fail('Invalid mode.');
  return {mode: x.mode || 'timed', ms, timer: x.timer !== false, correct: points(x.correct, 1), incorrect: points(x.incorrect, 0), allowNegative: x.allowNegative !== false, allowRepeat: x.allowRepeat === true};
}
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const sizeOf = (v) => JSON.stringify(v ?? null).length;
/** room.store refuses values that are too large; that becomes a refusal instead of an error in the room. */
async function store(room, key, value) {
  try { await room.store(key, value); } catch { fail('Too large to save in the room.'); }
}

function control(room, g, x) {
  const c = g.control;
  if (['retry', 'next'].includes(x.action) && c.phase === 'closed' && pending(g).length) fail('Judge pending buzzes first.');
  const next = {...c, version: c.version + 1, commandId: x.commandId};
  switch (x.action) {
    case 'start':
      if (c.phase !== 'ready') fail('Not ready.');
      Object.assign(next, settingsFrom(x), {phase: 'open', startedAt: room.now(), closedAt: 0});
      if (next.timer) room.setTimer(`expire:${c.r}:${c.a}`, next.ms + 50);
      break;
    case 'stop': case 'expire':
      if (['closed', 'finished'].includes(c.phase)) return; // the room's own timer may have closed it already
      if (c.phase !== 'open') fail('Not open.');
      if (x.action === 'expire' && (c.timer === false || room.now() < c.startedAt + c.ms)) fail('Not expired.');
      Object.assign(next, {phase: 'closed', closedAt: room.now()});
      break;
    case 'retry': case 'next': case 'advance':
      if (!['closed', 'finished'].includes(c.phase) && !(x.action === 'advance' && c.phase === 'ready')) fail('Not closed.');
      Object.assign(next, {r: c.r + (x.action !== 'retry' ? 1 : 0), a: x.action !== 'retry' ? 1 : c.a + 1, phase: 'ready', startedAt: 0, closedAt: 0, resultUid: ''});
      newAttempt(g, next.r);
      break;
    default: fail('Unknown command.');
  }
  g.control = next;
}

async function publish(room, g, x) {
  const patch = {presentation: x.presentationPatch, settings: x.settingsPatch, ui: x.privatePatch};
  for (const changes of Object.values(patch)) if (changes !== undefined && !isObject(changes)) fail('Invalid field.');
  for (const v of [x.presentation, x.settings, x.privateUi]) if (v !== undefined && v !== null && !isObject(v)) fail('Invalid field.');
  for (const changes of Object.values(patch)) for (const key of Object.keys(changes || {})) if (!FIELD.test(key)) fail('Invalid field.');
  if (sizeOf(x.presentation) + sizeOf(x.presentationPatch) + sizeOf(x.settings) + sizeOf(x.settingsPatch) > 64 * 1024) fail('Too large to save in the room.');
  if (x.presentation !== undefined) g.presentation = x.presentation;
  if (x.settings !== undefined) g.settings = x.settings;
  if (patch.presentation) g.presentation = {...(g.presentation || {}), ...patch.presentation};
  // #431: question images only from https addresses (plain http only from this machine, for local tests).
  if (g.presentation?.image && !/^(https:\/\/\S+|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/\S*)$/i.test(String(g.presentation.image))) g.presentation = {...g.presentation, image: ''};
  if (patch.settings) g.settings = {...g.settings, ...patch.settings};
  if (x.privateUi !== undefined || patch.ui) {
    const ui = x.privateUi !== undefined ? x.privateUi : {...(await storedObject(room, 'ui')), ...patch.ui};
    await store(room, 'ui', ui);
  }
}

async function adjust(room, g, x) {
  if (g.adjustments[x.playerId]?.id === x.commandId) return;
  if (!Number.isFinite(x.delta) || Math.abs(x.delta) > 10000) fail('Invalid adjustment.');
  // #458: the same adjustment sent again (an answer lost on the way) is applied once, also after later adjustments.
  if ((await storedObject(room, 'archive'))[`adjust-${x.commandId}`]) return;
  const before = g.scores[x.playerId];
  if (typeof before !== 'number') fail('Player not found.');
  const after = clamp(x.allowNegative, before, x.delta);
  const when = room.now();
  g.scores[x.playerId] = after;
  g.adjustments[x.playerId] = {id: x.commandId, before, after, at: when};
  const archive = await storedObject(room, 'archive');
  archive[`adjust-${x.commandId}`] = {id: `adjust-${x.commandId}`, type: 'adjust', playerId: x.playerId, playerName: x.name || '', delta: after - before, requestedDelta: x.delta, before, after, when};
  await store(room, 'archive', archive);
}

async function get(room, x) {
  if (x.what === 'ui') return (await room.stored('ui')) ?? null;
  const archive = (await room.stored('archive')) ?? null;
  if (x.what === 'archive') return archive;
  if (x.what === 'round') return archive?.[`round-${x.round}`] ?? null;
  fail('Unknown request.');
}

/** Runs one command; returns {value?, changed}. */
async function run(room, who, x) {
  const g = room.game;
  const isHost = who.id === room.ownerId;
  if (HOST_ACTIONS.has(x.action) ? !isHost : !(PLAYER_ACTIONS.has(x.action) && who.role === 'player')) fail('Not allowed.');
  const c = g.control;
  if (ROUND_ACTIONS.has(x.action) && x.action !== 'grade' && c.commandId === x.commandId && x.commandId) return {changed: false};
  if (ROUND_ACTIONS.has(x.action) && (x.roundId !== c.r || x.attempt !== c.a)) fail('Stale round or attempt.');
  switch (x.action) {
    case 'get': return {value: await get(room, x), changed: false};
    case 'configure':
      if (c.phase !== 'ready' && (x.mode !== c.mode || x.durationMs !== c.ms || x.timer !== (c.timer !== false))) fail('Change mode and timer before the round starts.');
      g.control = {...c, ...settingsFrom({...settingsFrom({mode: c.mode, durationMs: c.ms, timer: c.timer}), ...x}), version: c.version + 1, commandId: x.commandId};
      break;
    case 'publish': await publish(room, g, x); break;
    case 'select': g.selection = {r: c.r, a: c.a, uid: x.playerId, order: x.order}; break;
    case 'moderate':
      if (!g.members[x.playerId]) fail('Player not found.');
      if (!['kicked', 'banned', 'active'].includes(x.status)) fail('Invalid status.');
      g.moderation[x.playerId] = x.status;
      break;
    case 'celebrate': g.celebration = {id: x.commandId, at: room.now()}; break;
    case 'adjust': await adjust(room, g, x); break;
    case 'archive': {
      const archive = await storedObject(room, 'archive');
      if (!isObject(x.record) || !/^[A-Za-z0-9_-]{1,80}$/.test(String(x.id))) fail('Invalid field.');
      archive[String(x.id)] = x.record;
      await store(room, 'archive', archive);
      return {changed: false};
    }
    case 'ready': {
      const key = String(x.key || '');
      if (!g.members[who.id] || !key || key !== g.presentation?.loadKey) return {changed: false};
      // #453: compare the stored form, so a repeated message changes nothing and costs no write.
      const status = x.status === 'failed' ? 'failed' : 'ready';
      if (g.loads.key === key && g.loads.map[who.id] === status) return {changed: false};
      if (g.loads.key !== key) g.loads = {key, map: {}};
      g.loads.map[who.id] = status;
      break;
    }
    case 'buzz': buzz(room, g, who, x.at); break;
    case 'grade': grade(room, g, x); break;
    default: control(room, g, x);
  }
  return {changed: true};
}

// #453: a participant whose commands are refused or change nothing, many times in a short while, is ignored for a
// while: no answers, no writes, no broadcasts. (The room's daily message budget still counts them; network-kit is asked
// for a way to remove such a participant.) Kept in memory per room; a restarted room simply starts counting again.
const FLOOD_WINDOW_MS = 10_000, FLOOD_LIMIT = 25, FLOOD_PAUSE_MS = 60_000;
const flood = new Map();
function ignored(room, who) {
  const f = flood.get(`${room.code}:${who.id}`);
  return !!f && f.until > room.now();
}
function wasted(room, who) {
  const key = `${room.code}:${who.id}`, now = room.now();
  const f = flood.get(key) ?? {start: now, n: 0, until: 0};
  if (now - f.start > FLOOD_WINDOW_MS) { f.start = now; f.n = 0; }
  f.n += 1;
  if (f.n > FLOOD_LIMIT) { f.until = now + FLOOD_PAUSE_MS; f.start = now; f.n = 0; }
  flood.set(key, f);
  if (flood.size > 500) for (const [k, v] of flood) if (v.until < now && now - v.start > FLOOD_WINDOW_MS) flood.delete(k);
}

/** #456: move a player's place, score and history in this room to a new participant id. */
function takeOver(g, from, to) {
  const move = (o) => { if (o && from in o) { o[to] = o[from]; delete o[from]; } };
  for (const part of [g.members, g.scores, g.moderation, g.adjustments, g.excluded.ids, g.loads.map, g.attempt.hits, g.attempt.judgments]) move(part);
  if (g.attempt.first?.uid === from) g.attempt.first = {...g.attempt.first, uid: to};
  if (g.control.resultUid === from) g.control = {...g.control, resultUid: to};
  if (g.moderation[to] === 'kicked') g.moderation[to] = 'active';
}

// #454: at most this many players are remembered in a room; someone who left without points or buzzes is forgotten.
export const MAX_MEMBERS = 60;
function forget(room, g, id) {
  const m = g.members[id];
  if (!m || (g.scores[id] ?? 0) !== 0 || g.moderation[id] === 'banned') return false;
  const a = g.attempt;
  if (a.hits[id] || a.first?.uid === id || a.judgments[id] || g.adjustments[id]) return false;
  delete g.members[id]; delete g.scores[id]; delete g.moderation[id];
  if (g.loads.map?.[id]) delete g.loads.map[id];
  return true;
}

export const buzzyRules = {
  init(room) { return initialGame(room.now()); },
  onJoin(room, who) {
    const g = room.game;
    if (who.role === 'player') {
      if (!g.members[who.id]) {
        // #449: a name already used in this room is refused; the player adds a number or picks another name.
        const name = cleanName(who.name);
        const twin = Object.entries(g.members).find(([, m]) => sameName(m.name, name));
        // #456: someone coming back under their own name, as a new participant (another tab or device, or after a
        // lifted ban), takes over the player who is no longer connected; a name in use by someone connected is refused.
        const online = (id) => room.players.some((p) => p.id === id && p.status === 'online');
        if (twin && !online(twin[0]) && g.moderation[twin[0]] !== 'banned') {
          takeOver(g, twin[0], who.id);
          room.save();
          broadcast(room);
          return;
        }
        if (!name || twin) { room.send([who.id], {t: 'name-taken'}); return; }
        if (Object.keys(g.members).length >= MAX_MEMBERS) { room.send([who.id], {t: 'room-full'}); return; }
        const c = g.control;
        // Someone who joins while a question is shown or open plays from the next one (the page shows them as waiting or queued).
        const fromRound = c.r + (c.phase === 'ready' && !g.presentation?.shown ? 0 : 1);
        g.members[who.id] = {name, at: room.now(), fromRound};
        g.scores[who.id] = 0;
      } else if (g.moderation[who.id] === 'kicked') {
        g.moderation[who.id] = 'active';
      }
      room.save();
    }
    broadcast(room);
  },
  onBack(room) { broadcast(room); },
  onDrop(room) { broadcast(room); },
  onGone(room, who) {
    if (forget(room, room.game, who.id)) { closeWhenAllBuzzed(room, room.game); room.save(); }
    broadcast(room);
  },
  async onMessage(room, who, data, {at}) {
    if (ignored(room, who)) return;
    if (data?.t !== 'cmd' || typeof data.action !== 'string') { wasted(room, who); return; }
    try {
      const {value, changed} = await run(room, who, {...data, at});
      if (changed) { closeWhenAllBuzzed(room, room.game); room.save(); broadcast(room); } else if (data.action !== 'get') wasted(room, who);
      reply(room, who, data.rid, {ok: true, value});
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      wasted(room, who);
      reply(room, who, data.rid, {ok: false, error: error.message});
    }
  },
  onTimer(room, name) {
    const [kind, r, a] = String(name).split(':');
    const c = room.game.control;
    if (kind !== 'expire' || Number(r) !== c.r || Number(a) !== c.a || c.phase !== 'open') return;
    // #457: a First buzz round that has its buzz waits for the host's judgment, as on Firebase.
    if (c.mode === 'first' && room.game.attempt.first) return;
    room.game.control = {...c, phase: 'closed', closedAt: room.now(), version: c.version + 1};
    room.save();
    broadcast(room);
  },
};
