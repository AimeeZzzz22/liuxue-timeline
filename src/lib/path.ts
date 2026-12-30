// 出票前选的路线：现在读什么、毕业后打算、专业或接着读什么。
// 只决定路线上显示哪几站，不做任何日期计算。
export type Level = 'ug' | 'ms' | 'phd';
export type After = 'work' | 'study' | 'unsure';
export type StemAnswer = 'yes' | 'no' | 'unsure';
export type Next = 'ms' | 'phd';
export interface PathAnswers { level?: Level; after?: After; stem?: StemAnswer; next?: Next }
export type PathKey = keyof PathAnswers;

export interface PathOption { id: string; label: string; hint: string }
export interface PathRow { key: PathKey; q: string; opts: PathOption[] }

const ORDER: PathKey[] = ['level', 'after', 'stem', 'next'];
export const LEVEL_NAME: Record<Level, string> = { ug: '本科', ms: '硕士', phd: '博士' };

/** 按已经选的内容，给出现在该出现的路口（已选的和下一个要选的） */
export function pathRows(a: PathAnswers): PathRow[] {
  const rows: PathRow[] = [{ key: 'level', q: '你现在读的是', opts: [
    { id: 'ug', label: '本科', hint: 'Bachelor' }, { id: 'ms', label: '硕士', hint: 'Master' }, { id: 'phd', label: '博士', hint: 'PhD' }] }];
  if (a.level) {
    const opts: PathOption[] = [{ id: 'work', label: '工作', hint: '用 OPT' }];
    // 博士毕业后一般不再读学位，这里不给"继续读书"
    if (a.level !== 'phd') opts.push({ id: 'study', label: '继续读书', hint: '换新 I-20' });
    opts.push({ id: 'unsure', label: '还没想好', hint: '两条都留着' });
    rows.push({ key: 'after', q: '毕业之后，打算', opts });
  }
  if (a.after === 'work') rows.push({ key: 'stem', q: '专业在 STEM 名单里吗', opts: [
    { id: 'yes', label: '在', hint: 'OPT 可延长' }, { id: 'no', label: '不在', hint: 'OPT 一年' }, { id: 'unsure', label: '不确定', hint: '之后再查' }] });
  if (a.after === 'study') rows.push({ key: 'next', q: '接着读什么', opts: a.level === 'ug'
    ? [{ id: 'ms', label: '读硕士', hint: 'Master' }, { id: 'phd', label: '直接读博士', hint: 'PhD' }]
    : [{ id: 'phd', label: '读博士', hint: 'PhD' }, { id: 'ms', label: '再读一个硕士', hint: 'Master' }] });
  return rows;
}

/** 点了某个路口的某个选项：这个路口之后选过的都作废；再点一次已选的是取消 */
export function pickPath(a: PathAnswers, key: PathKey, id: string): PathAnswers {
  const out: PathAnswers = {};
  for (const k of ORDER) {
    if (k === key) break;
    if (a[k]) (out as Record<string, string>)[k] = a[k] as string;
  }
  if (a[key] !== id) (out as Record<string, string>)[key] = id;
  return out;
}

export function pathDone(a: PathAnswers): boolean {
  return pathRows(a).every((r) => !!a[r.key]);
}

/** 选完之后的一行路线，比如 本科 → OPT 工作 → STEM 延期 → 工作签证或回国 */
export function pathChain(a: PathAnswers): string[] {
  if (!a.level) return [];
  const out = [LEVEL_NAME[a.level]];
  if (a.after === 'work') { out.push('OPT 工作'); if (a.stem === 'yes') out.push('STEM 延期'); out.push('工作签证或回国'); }
  if (a.after === 'study') out.push(nextName(a), '毕业时再选');
  if (a.after === 'unsure') out.push('毕业时再选');
  return out;
}

function nextName(a: PathAnswers): string {
  if (a.next === 'phd') return '博士';
  return a.level === 'ms' ? '第二个硕士' : '硕士';
}

/** 票面上"从 … 到 …"印的两个词 */
export function pathFromTo(a: PathAnswers): [string, string] {
  const from = a.level ? LEVEL_NAME[a.level] : '— —';
  const to = a.after === 'work' ? 'OPT' : a.after === 'study' ? (a.next === 'phd' ? '博士' : '硕士') : a.after === 'unsure' ? '待定' : '— —';
  return [from, to];
}
