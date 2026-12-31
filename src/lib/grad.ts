// 读研读博的申请：选了项目，截止日、要准备的东西就有；交没交、有没有结果，到日子来问。
// 纯函数，不碰界面和存储。学校的日期和要求在 content/programs.ts。
import { SURE_ID, programById, type Program } from '../content/programs';
import { addDays, daysBetween, fmtCN, fmtShortCN, fromUTC, toUTC } from './dates';
import type { Check, SavedEvent, Step } from './events';
import type { Profile } from './store';

export type GradItem = NonNullable<Profile['grad']>[number];
export const STATUS: [string, string][] = [['todo', '准备中'], ['sent', '已递交'], ['interview', '面试'], ['wait', '候补'], ['admit', '录取'], ['reject', '没录'], ['miss', '没交']];
export const STATUS_LABEL = Object.fromEntries(STATUS) as Record<string, string>;

export interface Mine {
  x: GradItem;
  /** 从项目库里选的才有；自己加的没有 */
  g?: Program;
  school: string;
  name: string;
  /** 计划里怎么叫它：同一所学校选了两个，才把项目名也带上 */
  short: string;
  due?: string;
  /** 更早的一个日子，已经过了的不算 */
  early?: { date: string; why: string };
  /** 项目库里的截止日后来改过：选的时候是哪天 */
  was?: string;
}

type P = Pick<Profile, 'grad'>;
const later = (a: string, b: string): string => (toUTC(a) >= toUTC(b) ? a : b);
const day = (d: string, today: string): string => (Math.abs(daysBetween(today, d)) < 300 ? fmtShortCN(d) : fmtCN(d));
/** 一两个直接说名字；再多就说几个，不然一行里全是学校名。英文后面空一格，接着写中文 */
const names = (xs: Mine[]): string => (xs.length > 2 ? `${xs.length} 个` : xs.map((m) => m.short).join('、')).replace(/([A-Za-z0-9])$/, '$1 ');
const okDate = (d: string | undefined): string | undefined => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined);
/** 刚点了“自己加一个”，还什么都没写 */
export const isBlank = (x: GradItem): boolean => !x.pid && !x.school.trim() && !x.program.trim() && !x.due;

export function mineOf(p: P, today: string): Mine[] {
  const xs = (p.grad ?? []).map((x) => { const g = programById(x.pid); return { x, g, school: (g?.school ?? x.school).trim() || '还没写学校', name: (g?.name ?? x.program).trim() }; });
  return xs.map((m) => {
    const twin = xs.some((y) => y !== m && y.school === m.school), e = m.g?.early;
    return {
      ...m, short: twin && m.name ? `${m.school} ${m.g?.abbr ?? m.name}` : m.school, due: m.g?.due ?? okDate(m.x.due),
      early: e && toUTC(e.date) >= toUTC(today) ? e : undefined, was: m.g && okDate(m.x.due) && m.x.due !== m.g.due ? m.x.due : undefined
    };
  });
}

/** 要赶的那天：优先日还没过就按优先日 */
export const firstDay = (m: Mine): string | undefined => m.early?.date ?? m.due;
/** 还没交、也还来得及的，最急的在前 */
export const todoOf = (p: P, today: string): Mine[] => mineOf(p, today).filter((m) => m.x.status === 'todo' && m.due && toUTC(m.due) >= toUTC(today)).sort((a, b) => toUTC(firstDay(a)!) - toUTC(firstDay(b)!));
const waiting = (m: Mine): boolean => ['sent', 'interview', 'wait'].includes(m.x.status);

export interface When {
  /** 哪天起来问有没有结果 */
  from: string;
  /** 计划里排在哪天：学校只写了“最晚哪天”的，放在那天 */
  at: string;
  /** 学校自己写的话。没看到学校写的，没有这一项 */
  text?: string;
  /** 隔几天再问。要等小半年的，问得稀一点 */
  again: number;
}
/** 什么时候可能出结果。学校写了的按学校说的，没写的先按截止后两个月，不猜 */
export function resultWhen(m: Mine, today: string): When {
  // 以前手动记的没有写哪天交的：按哪天记下的算。不能按今天，不然这一天永远在往后跑，永远问不到
  const r = m.g?.result, sent = m.x.sent ?? (m.x.id > 1e12 ? fromUTC(m.x.id) : today);
  if (!r) { const d = addDays(later(m.due ?? sent, sent), 60); return { from: d, at: d, again: 14 }; }
  // 刚交上去的不马上问：至少隔两周；滚动录取的，交了以后一个月
  const from = r.roll ? later(r.from ?? sent, addDays(sent, 30)) : r.from ? later(r.from, addDays(sent, 14)) : later(addDays(m.due!, 30), addDays(sent, 14));
  return { from, at: r.from || r.roll ? from : later(r.to!, from), text: r.text, again: r.from && r.to && daysBetween(r.from, r.to) > 120 ? 28 : 14 };
}

export interface Letters { n: number; first: string; who: Mine[]; all: boolean }
/** 要找几位推荐人、最早哪天用。不用的、都交了的，是 null */
export function lettersOf(p: P, today: string): Letters | null {
  const todo = todoOf(p, today), who = todo.filter((m) => typeof m.g?.letters === 'number' && m.g.letters > 0);
  if (!who.length) return null;
  return { n: Math.max(...who.map((m) => m.g!.letters as number)), first: who.map((m) => firstDay(m)!).sort()[0], who, all: who.length === todo.length && todo.length > 1 };
}
/** 找好了几位：后来选的项目要得更多，就再问一次 */
export function lettersDone(s: SavedEvent | undefined, n: number): string | undefined {
  return Object.entries(s?.done ?? {}).find(([k]) => /^l\d+$/.test(k) && Number(k.slice(1)) >= n)?.[1];
}

export function applySteps(p: Profile, today: string, s?: SavedEvent): Step[] {
  const all = mineOf(p, today), out: Step[] = [], L = lettersOf(p, today);
  if (L) {
    const done = lettersDone(s, L.n);
    out.push({
      key: 'l' + L.n, date: done || later(today, addDays(L.first, -28)), title: `找 ${L.n} 位推荐人`, note: `${L.all ? `${L.who.length} 个项目都要` : `${names(L.who)}${L.who.length > 2 ? '项目' : ''}要`}，最早 ${day(L.first, today)}用`,
      hot: daysBetween(today, L.first) <= 21, now: true, ask: `${L.n} 位推荐人找好了吗？`, yes: '找好了', again: 2, done
    });
  }
  for (const m of all) {
    const id = m.x.id, st = m.x.status, today0 = st === 'sent' && m.x.sent === today;
    if (m.due && (st === 'todo' || today0)) {
      const over = st === 'todo' && toUTC(m.due) < toUTC(today), e = st === 'todo' ? m.early : undefined;
      if (e) out.push({ key: 'e' + id, date: e.date, title: `${m.short} 最好这天前交`, note: e.why });
      out.push({
        key: 'p' + id, date: m.due, title: `${m.short} 申请截止`, note: [m.g?.tz && `${m.g.tz}晚上 11:59`, '交之前再看一眼官网'].filter(Boolean).join('。'), hot: true,
        ask: over ? `${m.short} 的申请，截止前交了吗？` : `${m.short} 的申请交了吗？`, yes: '交了', ...(over ? { no: '没交', kind: 'late' as const } : {}),
        // 快到日子才来问：优先日前三天、截止前三天。中间不打扰
        from: addDays(e?.date ?? m.due, -3), again: 3, done: today0 ? m.x.sent : undefined
      });
    }
    const done = m.x.res === today && ['admit', 'reject'].includes(st) ? m.x.res : undefined;
    if (waiting(m) || done) {
      const w = resultWhen(m, today);
      out.push({
        key: 'r' + id, date: done ?? later(today, w.at), title: `看 ${m.short} 有没有结果`, note: w.text ? `学校写的：${w.text}出结果` : '没看到学校写哪天，先按截止后两个月来问你',
        ask: `${m.short} 有结果了吗？`, yes: '有了', kind: 'result', from: w.from, again: w.again, done
      });
    }
    // 录取了：决定去哪个，换 I-20 的几步才排得出来
    if (st === 'admit' && !p.events?.study) out.push({ key: 'g' + id, date: today, title: `决定去不去 ${m.short}`, note: '去的话，换 I-20 的几步会接着排好', ask: `决定去 ${m.short} 了吗？`, yes: '就去这个', no: '再等等', kind: 'go', again: 7 });
  }
  return out;
}

/** 录取的这个，是留在本校还是换学校。看不出来的不猜，去问一句 */
export function whereOf(p: Pick<Profile, 'school'>, x: GradItem): 'stay' | 'move' | undefined {
  if (p.school !== 'uiuc') return undefined;
  if (x.pid) return x.pid.startsWith('uiuc-') ? 'stay' : 'move';
  return /uiuc|urbana|香槟/i.test(x.school) ? 'stay' : x.school.trim() ? 'move' : undefined;
}

/** 多近算“这两周” */
export const NEAR = 15;

export interface Head {
  warn?: boolean;
  head: string;
  sub: string;
  /** 这两周里有几件事 */
  count: number;
  /** 真的没事：不是只是没有要交的 */
  free?: boolean;
  /** 不用等来问，现在就能记的那一步。soft 是可记可不记的 */
  act?: { key: string; label: string; soft?: boolean };
}
/** 最上面那一句：这两周有没有事。有就说先办哪件，没有就直接说没事 */
export function headOf(p: Profile, today: string): Head {
  const n = (d: string): number => daysBetween(today, d), left = (d: string): string => (n(d) === 0 ? '就是今天' : `还有 ${n(d)} 天`);
  const all = mineOf(p, today), todo = todoOf(p, today), L = lettersOf(p, today), later1 = p.events?.apply?.later ?? {};
  const won = all.filter((m) => m.x.status === 'admit'), lead = won.length ? `录取了 ${won.length} 个。` : '';
  // 刚录取、还没说“再等等”的
  const fresh = p.events?.study ? undefined : won.find((m) => { const d = later1['g' + m.x.id]; return !d || toUTC(d) <= toUTC(today); });
  const over = all.filter((m) => m.x.status === 'todo' && m.due && n(m.due) < 0);
  const ask = L && lettersDone(p.events?.apply, L.n) === undefined ? { n: L.n, first: L.first, at: later(today, addDays(L.first, -28)) } : null;
  const near = todo.filter((m) => n(firstDay(m)!) <= NEAR);
  const res = all.filter(waiting).map((m) => ({ m, w: resultWhen(m, today) })).sort((a, b) => toUTC(a.w.from) - toUTC(b.w.from));
  const open = res.filter((x) => n(x.w.from) <= 0), soon = res.filter((x) => n(x.w.from) > 0 && n(x.w.from) <= NEAR);
  const count = (fresh ? 1 : 0) + over.length + (ask && n(ask.at) <= NEAR ? 1 : 0) + near.length + open.length;
  const news = ({ m, w }: (typeof res)[number]): string => (w.text ? `${m.short} ${w.text}出结果，${n(w.from)} 天后来问你。` : `没看到学校写 ${m.short} 哪天出，${n(w.from)} 天后来问你。`);
  // 一个半月以内就要交的，不能说“没事”：文书这些现在就该动手了
  const write = todo.length > 0 && n(firstDay(todo[0])!) <= 45;
  const mail = open.length ? { key: 'r' + open[0].m.x.id, label: `${open[0].m.short} 有消息了`, soft: true } : undefined;

  if (fresh) return { head: `${fresh.short} 录取你了`, sub: won.length > 1 ? `一共录取了 ${won.length} 个。决定去哪个，换 I-20 的几步就接着排好。` : '决定去的话，换 I-20 的几步会接着排好。', count, act: mail };
  if (over.length) return { warn: true, head: `${over[0].short} 截止了，交了吗？`, sub: '记一下，后面才好排。', count };
  if (ask && n(ask.at) <= NEAR) {
    const hurry = n(ask.first) <= 21, act = { key: 'l' + ask.n, label: `${ask.n} 位推荐人，找好了` };
    return hurry ? { warn: true, head: `今天，去问 ${ask.n} 位推荐人`, sub: `最早 ${day(ask.first, today)}就要用。找同一批老师就行。`, count, act } : { head: `这两周，找 ${ask.n} 位推荐人`, sub: `最早 ${day(ask.first, today)}要用。提前几周去问，老师才来得及写。`, count, act };
  }
  if (near.length) {
    const m = near[0], d = firstDay(m)!, by = m.early ? `最好 ${day(d, today)}前交` : `${day(d, today)}截止`, act = { key: 'p' + m.x.id, label: `${m.short} 交了` };
    const what = near.length === 1 ? `${m.short}，${by}，${left(d)}。${m.early ? `最晚 ${day(m.due!, today)}。` : ''}` : near.length <= 3 ? `${near.map((x) => x.short).join('、')}。最早 ${day(d, today)}，${left(d)}。` : `最早是 ${m.short}，${by}，${left(d)}。`;
    return { warn: n(d) <= 7, head: `这两周要交 ${near.length} 个`, sub: what + (open.length ? `另外，${names(open.map((x) => x.m))}可以留意邮箱了。` : ''), count, act };
  }
  if (open.length) {
    const due = open.filter((x) => x.w.text), old = due.find((x) => x.m.g?.result?.to && n(x.m.g.result.to) < 0);
    return { head: '可以留意邮箱了', sub: lead + (old ? `过了 ${old.m.short} 写的日子，还没消息的话，可以写信问一句。` : due.length ? `${names(due.map((x) => x.m))}到了学校写的出结果的日子。` : `没看到学校写 ${names(open.map((x) => x.m))}哪天出，先来问一句。`), count, act: mail };
  }
  if (soon.length) return { head: '快有消息了', sub: `${lead}${news(soon[0])}现在不用刷邮箱。`, count, ...(write ? {} : { free: true }) };
  // 这两周都没有：说清楚下一件是什么、还有多久
  const next = [
    ...(todo.length ? [{ at: firstDay(todo[0])!, text: `下一件是交 ${todo[0].short}，${todo[0].early ? `最好 ${day(todo[0].early.date, today)}前` : `${day(todo[0].due!, today)}截止`}，${left(firstDay(todo[0])!)}。`, tail: '不急，慢慢准备。' }] : []),
    ...(ask ? [{ at: ask.at, text: `下一件是找 ${ask.n} 位推荐人，${day(ask.at, today)}前后去问。`, tail: '' }] : []),
    ...(res.length ? [{ at: res[0].w.from, text: news(res[0]), tail: '先安心做别的。' }] : [])
  ].sort((a, b) => toUTC(a.at) - toUTC(b.at))[0];
  if (next && write) return { head: '这两周没有要交的', sub: `${lead}最近的是 ${todo[0].short}，${todo[0].early ? `最好 ${day(todo[0].early.date, today)}前交` : `${day(todo[0].due!, today)}截止`}，${left(firstDay(todo[0])!)}。材料可以先准备起来。`, count };
  if (next) return { head: '这两周没事', sub: `${lead}${next.text}${next.tail}`, count, free: true };
  if (all.some((m) => m.x.status === 'todo')) return { head: '补上截止日', sub: '点开下面的项目，填上哪天截止，到时候来提醒你。', count };
  if (won.length) return p.events?.study ? { head: '申请办完了', sub: '换 I-20 的几步，在“我的计划”里。', count, free: true } : { head: '都有结果了', sub: `${lead}决定去哪个，换 I-20 的几步就接着排好。`, count };
  return { head: '都有结果了', sub: '还想申请的，下面可以接着加。', count, free: true };
}

/** 选了的几个合起来，要准备什么。ok 不用操心，bad 要准备，unk 去官网看 */
export function needsOf(p: Profile, today: string): Check[] {
  const todo = todoOf(p, today), G = todo.filter((m) => m.g), out: Check[] = [];
  if (!G.length) return out;
  const one = todo.length === 1;
  const L = lettersOf(p, today), noL = G.filter((m) => m.g!.letters === undefined), free = G.filter((m) => m.g!.letters === 0 || m.g!.letters === 'opt');
  const rest = noL.length ? `${names(noL)}要几封，看官网。` : '';
  if (L) {
    const ok = lettersDone(p.events?.apply, L.n) !== undefined;
    out.push({ key: 'letters', name: ok ? `${L.n} 位推荐人找好了` : `${L.n} 封推荐信`, state: ok ? 'ok' : 'bad', text: (L.all ? `${L.who.length} 个都要，找同一批老师就行。` : one ? '找老师，或者实习的上级。' : `${names(L.who)}要${L.who.length > 1 ? '，找同一批老师就行' : ''}。`) + rest });
  } else if (noL.length) out.push({ key: 'letters', name: '推荐信', state: 'unk', text: one || noL.length === G.length ? '要几封，看官网。' : `${names(free)}不强制。${rest}` });
  else out.push({ key: 'letters', name: '不用推荐信', state: 'ok', text: '不强制，有合适的可以附上。' });

  const must = G.filter((m) => m.g!.gre === 'yes'), no = G.filter((m) => m.g!.gre === 'no' || m.g!.gre === 'opt'), unk = G.filter((m) => m.g!.gre === undefined);
  const greRest = unk.length ? `${names(unk)}要不要，看官网。` : '';
  if (must.length) out.push({ key: 'gre', name: '要考 GRE', state: 'bad', text: (one ? '这个项目要成绩。' : `${names(must)}要。`) + greRest });
  else if (!no.length) out.push({ key: 'gre', name: 'GRE', state: 'unk', text: '要不要交，看官网。' });
  else out.push(unk.length ? { key: 'gre', name: 'GRE', state: 'unk', text: `${names(no)}不强制。${greRest}` } : { key: 'gre', name: '不用考 GRE', state: 'ok', text: one ? '学校不强制。' : '选的这几个都不强制。' });

  const ok = G.filter((m) => m.g!.english?.free), look = G.filter((m) => !m.g!.english?.free);
  out.push({
    key: 'english', name: '托福或雅思', state: look.length ? 'unk' : 'ok',
    text: (ok.length ? `${one ? '' : names(ok)}写明，英语授课读完学位的可以不交。` : '') + (look.length ? `${!ok.length ? '' : look.length > 2 ? `另外 ${look.length} 个` : names(look)}能不能免，看官网。` : '')
  });
  const ext = G.filter((m) => m.g!.extra?.length);
  if (ext.length) out.push({ key: 'extra', name: '另外要准备', state: 'bad', text: ext.length > 2 ? `有 ${ext.length} 个还要单独准备几样，点开下面的项目看。` : ext.map((m) => (one ? '' : `${m.short}：`) + m.g!.extra!.join('、') + '。').join('') });
  return out;
}

/** 列表里那一行小字 */
export function tagsOf(g: Program): string {
  if (g.letters === undefined && g.gre === undefined) return '推荐信和 GRE 看官网';
  const l = g.letters === undefined ? '推荐信看官网' : g.letters === 0 ? '不用推荐信' : g.letters === 'opt' ? '推荐信可交可不交' : `${g.letters} 封推荐信`;
  const r = g.gre === undefined ? 'GRE 看官网' : g.gre === 'no' ? '不用 GRE' : g.gre === 'opt' ? 'GRE 可交可不交' : '要 GRE';
  return `${l} · ${r}`;
}
/** 选完以后，底下那条里的一句话：最该知道的一件事 */
export function insightOf(p: Profile, today: string): string {
  const L = lettersOf(p, today), G = todoOf(p, today).filter((m) => m.g);
  if (L) return daysBetween(today, L.first) <= 21 ? `${L.n} 封推荐信，今天就去问` : L.who.length > 1 ? `${L.n} 封推荐信，找同一批老师就行` : `${L.n} 封推荐信，${day(L.first, today)}要用`;
  if (G.length && G.every((m) => m.g!.letters !== undefined && (m.g!.gre === 'no' || m.g!.gre === 'opt'))) return '不用推荐信，也不用考 GRE';
  return '看看要准备什么';
}

/** 官网写明保证录取的那条，只给 UIUC 的本科生看 */
export const canSure = (p: Pick<Profile, 'school' | 'path'>): boolean => p.school === 'uiuc' && (p.path?.level ?? 'ug') === 'ug';
export const hasSure = (p: Profile): boolean => canSure(p) && (p.grad ?? []).some((x) => x.pid === SURE_ID && x.status === 'todo');

// ---------- 加、删、改 ----------

type Patch = Partial<Pick<Profile, 'grad' | 'events'>>;
const newId = (p: P, now: number): number => Math.max(now, ...(p.grad ?? []).map((x) => x.id + 1));
const withEvent = (p: Profile, grad: GradItem[], today: string): Patch => ({ grad, ...(p.events?.apply ? {} : { events: { ...p.events, apply: { a: {}, on: today } } }) });
const edit = (p: P, id: number, f: (x: GradItem) => GradItem): Patch => ({ grad: (p.grad ?? []).map((x) => (x.id === id ? f(x) : x)) });

export function addProgram(p: Profile, pid: string, now: number, today: string): Patch {
  const g = programById(pid);
  if (!g || (p.grad ?? []).some((x) => x.pid === pid)) return {};
  return withEvent(p, [...(p.grad ?? []), { id: newId(p, now), pid, school: g.school, program: g.name, due: g.due, status: 'todo' }], today);
}
export const addBlank = (p: Profile, now: number, today: string): Patch => withEvent(p, [...(p.grad ?? []), { id: newId(p, now), school: '', program: '', status: 'todo' }], today);
/** 一个都不剩了，这件事也一起从计划里拿掉 */
export function dropItems(p: Profile, gone: (x: GradItem) => boolean): Patch {
  const grad = (p.grad ?? []).filter((x) => !gone(x));
  if (grad.length || !p.events?.apply) return { grad };
  const events = { ...p.events };
  delete events.apply;
  return { grad, events };
}
export const patchItem = (p: P, id: number, v: Partial<GradItem>): Patch => edit(p, id, (x) => ({ ...x, ...v }));
/** 改状态，顺便记下是哪天交的、哪天出的结果 */
export function withStatus(x: GradItem, status: string, on: string): GradItem {
  const same = x.status === status;
  return { ...x, status, sent: status === 'todo' || status === 'miss' ? undefined : x.sent ?? on, res: ['admit', 'reject'].includes(status) ? (same && x.res ? x.res : on) : undefined };
}
export const setStatus = (p: P, id: number, status: string, on: string): Patch => edit(p, id, (x) => withStatus(x, status, on));
/** 看过“截止日改了”：记下新的那天 */
export const seenDates = (p: P): Patch => ({ grad: (p.grad ?? []).map((x) => { const g = programById(x.pid); return g && x.due !== g.due ? { ...x, due: g.due } : x; }) });

/** 以前手动记过的项目，接进计划时算哪天放的。只用资料里有的来定，两台手机各自升级会得到同一份 */
export const firstOn = (xs: GradItem[]): string => { const t = Math.min(...xs.map((x) => x.id)); return Number.isFinite(t) && t > 1e12 ? fromUTC(t) : '2026-12-31'; };

// ---------- 计划里那几行的编号：l 推荐人，e 优先日，p 交申请，r 看结果，g 决定去哪 ----------

export const parseKey = (key: string): { t: string; n: number } | null => { const m = /^([leprg])(\d+)$/.exec(key); return m ? { t: m[1], n: Number(m[2]) } : null; };
