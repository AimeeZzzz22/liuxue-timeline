// 孩子这边的搜索：在知识库里找，不联网，不用 AI。
// 能搜到的东西：8 站的规则、每一步怎么办、材料、费用、常见的坑、学校的要求、名词、家长常问、流传的说法、三个工具。
import { FIELDS, PROGRAMS } from '../content/programs';
import { fmtShortCN, todayLocal } from './dates';
import { tagsOf } from './grad';
import { GUIDES } from '../content/guides';
import { TERMS } from '../content/glossary';
import { QUESTIONS } from '../content/questions';
import { RUMORS } from '../content/rumors';
import { schoolById } from '../content/schools';
import { STATIONS } from '../content/stations';
import { F1_BASICS, PATHS } from '../content/status';
import { PAGES, TWINS } from '../content/doit';
import { ctxOf, doOf, type DoId } from './doit';
import { EVENTS, routeOf, type EventId } from './events';
import { DEMO, type Profile } from './store';
import type { Route } from '../nav';

export type Kind = '照着办' | '身份说明' | '站点' | '怎么办' | '材料' | '费用' | '常见的坑' | '学校要求' | '名词' | '家长常问' | '流传的说法' | '工具' | '学校项目';

export interface Entry {
  id: string;
  kind: Kind;
  title: string;
  text: string;
  /** 点了去哪里；没有的话就在原地看全文 */
  go?: Route;
  /** 排序时的加分：越贴近"我现在要办的事"越高 */
  boost: number;
  /** 额外的关键词，不显示 */
  keys?: string;
  /** 这一条本来的名字。搜的词和名字一模一样时排最前，比如搜"旅行签字"先出名词解释 */
  names?: string[];
}

const EVENT_KEYS: Record<EventId, string> = {
  grad: '毕业 倒推计划 申请进度 什么时候申请 OPT 入职 来得及 等多久 收据 批准 加急',
  trip: '回国 出入境前检查 出境 入境 旅行 机票 订票 travel 海关',
  intern: '实习 CPT offer internship',
  study: '读研 读博 研究生 博士 硕士 转学 transfer 升学',
  apply: '研究生 博士 硕士 master phd 申请学校 升学 截止日 deadline 推荐信 GRE 托福 什么时候出结果 等结果 录取 offer 放榜',
  move: '搬家 改地址 换地址 address',
  change: '换工作 跳槽 新公司 报告雇主',
  lost: '没工作 失业 裁员 layoff 找工作 90 天',
  stem: '延期 STEM I-983 E-Verify 24 个月',
  tax: '报税 税表 退税 tax 8843 W-2 W2 1040-NR 1042-S GLACIER Sprintax 国税局 IRS 没有收入也要报税吗'
};

/** 邮件和表格那几页：他可能会搜的别的说法 */
const DO_KEYS: Record<string, string> = {
  'x.say': 'sponsorship 担保 面试 authorized to work 投简历 网申', 'x.invite': '邀请函 邀请信 B2 B-2 签证 父母 爸妈 来美国 毕业典礼 旅游签', 'x.drop': '退课 学分 full-time RCL drop 挂科', 'x.scam': '诈骗 骗子 电话 大使馆 警察',
  'move.addr': '改地址 address W-2', 'intern.letter': 'offer letter HR', 'intern.adv': '教授 导师 advisor adviser', 'intern.cpt': 'iSTART 全职 兼职 12 个月', 'intern.day1': 'I-9 SSN 入职', 'grad.asked': '开始日期 哪天开始 start date', 'grad.filed': 'I-765 填表 怎么填 照片 c03B', 'grad.receipt': 'biometrics 按指纹 拍照 收据 I-797', 'grad.approved': '加急 I-907 processing time', 'grad.card': 'C03B EAD 印错',
  'change.report': '报告雇主 relate major 专业相关', 'change.report0': '离职', 'lost.found': '失业 志愿者 volunteer 无薪', 'stem.ev': 'E-Verify HR', 'stem.asked': 'I-983 training plan', 'stem.filed': 'I-765 c03C', 'stem.approved': '180 天 卡过期 I-9', 'stem.card': '自我评估 validation 报到',
  'trip.sig': 'travel signature', 'trip.visa': 'DS-160 面谈 续签', 'trip.renew': '护照 换发 中国领事', 'trip.pack': '在职证明 employment verification letter', 'trip.back': 'I-94', 'apply.l': '推荐信 recommendation letter 教授', 'apply.ask': '催结果 application status incomplete 面试', 'apply.reply': '接受 offer 拒绝 decline accept 押金 延期回复', 'study.new': 'change of level 新 I-20', 'study.out': 'transfer out SEVIS', 'study.stop': '辞职 离职 last day'
};
const NO_DRAFT = { f: {}, t: {} };

export interface Hit extends Entry { score: number }

/** 比较时忽略大小写、空格和连字符，这样 i765、I-765、I 765 都能搜到 */
export function norm(s: string): string {
  return s.toLowerCase().replace(/[\s\-‐‑–—_·]/g, '');
}

/** me：搜的人自己的资料。邮件和表格那几页要按他的情况算；没有的就按一般的本科生算 */
export function buildIndex(schoolId: string, me?: Profile): Entry[] {
  const school = schoolById(schoolId);
  const out: Entry[] = [];
  for (const s of STATIONS) {
    const go: Route = { name: 'detail', id: s.id };
    out.push({ id: 's' + s.id, kind: '站点', title: s.name, text: `${s.goal}。${s.deadline}。`, keys: s.todos.join(' '), go, boost: 3 });
    const g = GUIDES[s.id];
    if (g) {
      g.steps.forEach((st, i) => {
        const extra = st.school?.[school.id];
        out.push({ id: `g${s.id}-${i}`, kind: '怎么办', title: `${s.name} · 第 ${i + 1} 步：${st.t}`, text: [st.d, extra ? `${school.short}：${extra}` : ''].filter(Boolean).join(' '), go, boost: 2 });
      });
      if (g.docs.length) out.push({ id: `d${s.id}`, kind: '材料', title: `${s.name} · 要准备的材料`, text: g.docs.join('；'), go, boost: 1 });
      if (g.costs.length) out.push({ id: `c${s.id}`, kind: '费用', title: `${s.name} · 费用和等待`, text: g.costs.map((c) => `${c.k}：${c.v}`).join('；'), keys: '多少钱 费用 收费 多久 等多久 加急', go, boost: 1 });
      g.pitfalls.forEach((t, i) => out.push({ id: `p${s.id}-${i}`, kind: '常见的坑', title: s.name, text: t, go, boost: 1 }));
    }
    const note = school.notes[s.id];
    if (school.covered && note) out.push({ id: `n${s.id}`, kind: '学校要求', title: `${school.short} · ${s.name}`, text: note.text, go, boost: 2 });
  }
  for (const t of TERMS) out.push({ id: 't' + t.id, kind: '名词', title: `${t.term}（${t.cn}）`, text: t.kid, names: [t.term, t.cn], go: { name: 'glossary', focus: t.id }, boost: 2 });
  out.push({ id: 'tool-move', kind: '工具', title: '换到别的站', text: '走到下一站了，想往回退，或者想一次跳过几站。', keys: '下一站 上一站 跳过 跳站 快进 换站 移动 往前 退回', go: { name: 'route' }, boost: 3 });
  out.push({ id: 'tool-docs', kind: '工具', title: '证件有效期', text: '护照、签证、旅行签字、EAD 哪天到期，快到期时提醒你。', keys: '护照 签证 过期 到期 旅行签字 EAD 工卡', go: { name: 'docs' }, boost: 2 });
  out.push({ id: 'tool-un', kind: '工具', title: 'OPT 失业天数', text: '按你的工作起止日期，算已经用了几天、还剩几天。', keys: '失业 90 天 150 天 unemployment 找工作 没工作', go: { name: 'unemployed' }, boost: 2 });
  // “最近有什么事”：每件事都能搜到，旧工具的名字也还能搜到
  for (const [id, keys] of Object.entries(EVENT_KEYS) as [EventId, string][]) out.push({ id: 'ev-' + id, kind: '工具', title: EVENTS[id].title, text: EVENTS[id].hint, keys, go: routeOf(id), boost: 3 });
  out.push({ id: 'tool-fica', kind: '工具', title: '工资里多扣了一笔？', text: 'F-1 前五个日历年不用交的 7.65%，看有没有扣，扣了怎么要回来。', keys: 'FICA Social Security Medicare OASDI 7.65 工资单 pay stub 退税 843 8316 HR 邮件', go: { name: 'fica' }, boost: 3 });
  out.push({ id: 'tool-plan', kind: '工具', title: '我的计划', text: '几件事合在一起，按日子排好，能放进手机日历。', keys: '计划 时间表 提醒 日历 calendar', go: { name: 'myplan' }, boost: 2 });
  const who = me ?? { ...DEMO, school: schoolId, events: undefined, app: undefined, i20Issued: undefined };
  for (const at of Object.keys(PAGES).filter((x) => !TWINS.includes(x))) {
    const [id, key] = at.split('.') as [DoId, string], page = doOf(id, key, ctxOf(who, todayLocal(), id, key, undefined, NO_DRAFT));
    if (page) out.push({ id: `do-${id}-${key}`, kind: '照着办', title: page.name, text: `${page.perk}。${[page.sub, ...page.items.map((x) => x.t)].filter(Boolean).join('；').replace(/。；/g, '。')}`, keys: `邮件 模板 怎么写 怎么填 英文 email template ${DO_KEYS[`${id}.${key}`] ?? ''}`, go: { name: 'do', id, key }, boost: 2 });
  }
  out.push({ id: 'tool-shelf', kind: '工具', title: '现成的邮件和表格', text: '写给公司、导师、学校的邮件，和几张表的填法。填几个空就能用。', keys: '模板 英文邮件 怎么写 HR 教授 email', go: { name: 'shelf' }, boost: 3 });
  // 已经截止的不出现
  for (const x of PROGRAMS.filter((y) => y.due >= todayLocal())) out.push({ id: 'pg-' + x.id, kind: '学校项目', title: `${x.school} · ${x.name}`, text: `${fmtShortCN(x.due)}截止。${tagsOf(x)}。`, keys: `${x.full} ${x.fields.map((f) => FIELDS.find(([k]) => k === f)![1]).join(' ')} 硕士 研究生 master 申请 截止`, names: [x.school], go: { name: 'gradpick', focus: x.id }, boost: 1 });
  for (const x of [...F1_BASICS, ...PATHS]) out.push({ id: 'st' + x.id, kind: '身份说明', title: x.title, text: x.kid, go: { name: 'status' }, boost: 1 });
  for (const [id, list] of Object.entries(QUESTIONS)) {
    list.forEach((x, i) => { if (!x.askKid) out.push({ id: `q${id}-${i}`, kind: '家长常问', title: x.q, text: x.a, boost: 0 }); });
  }
  for (const r of RUMORS) out.push({ id: 'r' + r.id, kind: '流传的说法', title: `“${r.claim}”`, text: `${r.label}。${r.fact}`, boost: 0 });
  return out;
}

export function search(query: string, index: Entry[], limit = 40): Hit[] {
  const tokens = query.trim().split(/\s+/).map(norm).filter(Boolean);
  if (tokens.length === 0) return [];
  const hits: Hit[] = [];
  for (const e of index) {
    const title = norm(e.title), body = norm(e.text), keys = norm(e.keys ?? '');
    let score = e.boost;
    const names = (e.names ?? []).map(norm);
    let all = true;
    for (const t of tokens) {
      if (names.includes(t)) score += 14;
      else if (title.includes(t)) score += 6;
      else if (body.includes(t)) score += 3;
      else if (keys.includes(t)) score += 2;
      else { all = false; break; }
    }
    if (all) hits.push({ ...e, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** 把一段文字按关键词切开，界面上把命中的部分标出来。按原文的字符匹配（忽略大小写） */
export function splitMarks(text: string, query: string): { s: string; hit: boolean }[] {
  const tokens = query.trim().split(/\s+/).filter(Boolean).map((t) => t.toLowerCase());
  if (!tokens.length) return [{ s: text, hit: false }];
  const lower = text.toLowerCase();
  const marks = new Array<boolean>(text.length).fill(false);
  for (const t of tokens) {
    let from = 0;
    for (;;) {
      const i = lower.indexOf(t, from);
      if (i < 0) break;
      for (let k = i; k < i + t.length; k++) marks[k] = true;
      from = i + t.length;
    }
  }
  const out: { s: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = out[out.length - 1];
    if (last && last.hit === marks[i]) last.s += text[i];
    else out.push({ s: text[i], hit: marks[i] });
  }
  return out;
}
