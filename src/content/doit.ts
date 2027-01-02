// “照着办”：每件事里的每一步，都能点开照着做完。邮件写好了，填几个空就能发；表上问什么、选什么，一格一格写出来。
// 由团队维护。每一条都要能在 from 里列的页面上找到；拿不准的写“先问学校”，不猜。
// 改内容时同时更新 DO_ON。UIUC 自己的办法只给 UIUC 的人看（c.u），别的学校的人看到的是写给国际学生办公室的邮件。
import type { Answers, EventId } from '../lib/events';
import type { Profile } from '../lib/store';
import type { Route } from '../nav';
import { TERM } from './programs';

export const DO_ON = '2027-01-02';

// ---------- 类型 ----------

export type FillKey = 'me' | 'major' | 'degree' | 'school' | 'co' | 'role' | 'hr' | 'prof' | 'from' | 'to' | 'hours' | 'does' | 'uses' | 'learn' | 'boss' | 'addr' | 'prog' | 'begin' | 'last' | 'course' | 'optFrom'
  | 'parents' | 'vfrom' | 'vto' | 'why' | 'stay' | 'credits' | 'reason' | 'wrong' | 'right' | 'update';
export interface FillDef {
  /** 问他的那一句 */
  q: string;
  /** 信里这个空叫什么 */
  label: string;
  /** 没填就复制时，写在方括号里的英文 */
  en: string;
  hold?: string;
  hint?: string;
  kind: 'text' | 'long' | 'day' | 'num' | 'pick';
  /** 英文直接写进信里 */
  opts?: [string, string][];
  /** 每件事都一样的（名字、专业）只存一份 */
  shared?: boolean;
  /** 可以写中文（都不行，信是给美国人看的）；地址、名字也都要英文 */
  min?: string;
}
export const FILLS: Record<FillKey, FillDef> = {
  me: { q: '你的名字，\n用拼音写', label: '你的名字', en: 'your name', hold: 'Xiaoyu Lin', hint: '名在前，姓在后，写在信的最后。', kind: 'text', shared: true },
  major: { q: '你的专业，\n英文全名', label: '专业', en: 'your major', hold: 'Computer Science', hint: '和 I-20 第 1 页上写的一样。', kind: 'text', shared: true },
  degree: { q: '读的是\n什么学位？', label: '学位', en: 'your degree', kind: 'pick', opts: [['本科', "bachelor's degree"], ['硕士', "master's degree"], ['博士', 'doctoral degree']], shared: true },
  school: { q: '学校的\n英文全名', label: '学校', en: 'my university', hold: 'Example State University', kind: 'text', shared: true },
  co: { q: '公司的\n英文全名', label: '公司', en: 'company name', hold: 'Example Labs, Inc.', hint: '和 offer 信上写的一样。', kind: 'text' },
  role: { q: '你的职位，\n英文', label: '职位', en: 'job title', hold: 'Software Engineer', kind: 'text' },
  hr: { q: '这封信\n写给谁？', label: '收信的人', en: 'name', hold: 'Jamie', hint: 'HR，或者发 offer 给你的人。写名字就行。', kind: 'text' },
  prof: { q: '老师\n怎么称呼？', label: '哪位老师', en: "professor's name", hold: 'Professor Smith', hint: '写 Professor，后面加姓。', kind: 'text' },
  from: { q: '哪天开始？', label: '开始那天', en: 'start date', kind: 'day' },
  to: { q: '哪天结束？', label: '结束那天', en: 'end date', kind: 'day' },
  hours: { q: '每周\n几个小时？', label: '小时数', en: 'number', hint: '照 offer 信上写的。', kind: 'num', opts: [['20 小时', '20'], ['40 小时', '40']] },
  does: { q: '平时\n做什么？', label: '平时做什么', en: 'describe your main duties', hold: 'build internal web tools in Python and write automated tests', hint: '用英文写一句，动词开头。', kind: 'long' },
  uses: { q: '会用到\n哪几门课？', label: '用到的课', en: 'relevant courses or skills', hold: 'data structures, databases, and software engineering', hint: '写两三样，用英文，逗号隔开。', kind: 'long' },
  learn: { q: '想在这里\n学会什么？', label: '要学会的', en: 'skills to be learned', hold: 'designing and operating large-scale data systems', hint: '用英文写一两样，动词加 ing 开头。', kind: 'long' },
  boss: { q: '带你的主管\n叫什么？', label: '主管', en: "supervisor's name", hold: 'Taylor Reed', kind: 'text' },
  addr: { q: '新地址，\n写一次就行', label: '新地址', en: 'new address', hold: '123 Example St Apt 4, Urbana, IL 61801', hint: '门牌和街名、房号、城市、州、邮编。', kind: 'long' },
  prog: { q: '新项目\n叫什么？', label: '新项目', en: 'program name', hold: 'Master of Computer Science', kind: 'text' },
  begin: { q: '哪个学期\n入学？', label: '入学的学期', en: 'start term', hold: 'Fall 2027', kind: 'text' },
  last: { q: '最后一天上班\n是哪天？', label: '最后一天', en: 'last working day', kind: 'day' },
  course: { q: '你和这位老师\n是怎么认识的？', label: '上过他的哪门课', en: 'course, and when you took it', hold: 'CS 225, Data Structures, in Fall 2025', hint: '写上过他的哪门课、哪个学期。', kind: 'long' },
  optFrom: { q: 'OPT 从哪天\n开始？', label: '开始那天', en: 'start date', kind: 'day' },
  parents: { q: '爸妈的名字，\n用拼音写', label: '爸妈的名字', en: "parents' names", hold: 'Lin Jianguo and Wang Fang', hint: '和他们护照上的一样。两个人都来的，中间写 and。', kind: 'text' },
  vfrom: { q: '爸妈大概\n哪天来？', label: '哪天来', en: 'arrival date', kind: 'day' },
  vto: { q: '大概\n哪天回去？', label: '哪天回去', en: 'departure date', kind: 'day' },
  why: { q: '这次来\n做什么？', label: '来做什么', en: 'purpose of the visit', kind: 'pick', opts: [['参加毕业典礼', 'attend my graduation ceremony and visit the campus'], ['来看看我', 'spend time with me and visit the area']] },
  stay: { q: '爸妈来了\n住哪里？', label: '住哪里', en: 'where they will stay', kind: 'pick', opts: [['住我这里', 'with me at my apartment'], ['住酒店', 'at a hotel near where I live']] },
  credits: { q: '退完还剩\n几个学分？', label: '剩几个学分', en: 'number', kind: 'num', opts: [['9 学分', '9'], ['6 学分', '6']] },
  reason: { q: '为什么\n想退？', label: '原因', en: 'reason', hold: 'the workload is heavier than I expected', hint: '用英文写一句，接在 because 后面。', kind: 'long' },
  wrong: { q: '上面现在印的\n是什么？', label: '现在印的', en: 'what it says now', hold: 'CPT end date 05/07/2027', hint: '照着印错的那一处，用英文抄下来。', kind: 'long' },
  update: { q: '有什么\n新的进展？', label: '新的进展', en: 'what is new', hold: 'my fall grades are posted and my GPA is now 3.9', hint: '用英文写一句。', kind: 'long' },
  right: { q: '应该是什么？', label: '应该是', en: 'what it should say', hold: 'CPT end date 05/14/2027', kind: 'long' }
};

/** any：虽然是 UIUC 的页面，说的是谁都适用的事 */
export interface Src { name: string; url: string; any?: true }
/** 信里的空写成 {{co}}；|a 是前面要加 a 或 an，|the 是 University of 开头的学校前面加 the，|us 是按表上的写法写日子 */
export interface Letter { subject?: string; text: string; /** 不是邮件，是一段话：只能复制 */ plain?: boolean; /** 是当面说、电话里说的：不用复制 */ say?: boolean; /** 收信的地址是固定的 */ mailTo?: string; /** 发之前要自己补上的，写在按钮上面 */ note?: string; /** 同一封信再写给下一个人：把这几个空重新填一遍 */ next?: { label: string; run: FillKey[] } }
export interface FormRow { /** 表上印的英文 */ q: string; /** 写什么。能带空 */ a: string; why?: string; /** 能直接抄的才给复制 */ copy?: boolean; /** 是电话：点了就打 */ tel?: string }
export interface TickRow { key: string; t: string; d?: string }
export interface Item {
  key: string;
  t: string;
  d?: string;
  hot?: boolean;
  links?: { label: string; url: string }[];
  to?: { label: string; route: Route };
  letter?: Letter;
  rows?: FormRow[];
  ticks?: TickRow[];
  /** 现算的一块：选 OPT 从哪天开始；这次实习算几个月全职 CPT */
  widget?: 'opt' | 'cpt';
  /** 一段能复制的字，可以带空 */
  copy?: string;
}
export interface DoPage {
  /** 在列表里叫什么 */
  name: string;
  /** 里面替他备好了什么，几个字 */
  perk: string;
  h: string;
  sub?: string;
  items: Item[];
  tip?: string;
  from: Src[];
}
export interface DoCtx {
  p: Profile;
  today: string;
  /** 这件事里答过的几句；没放进计划的是空的 */
  a: Answers;
  /** UIUC */
  u: boolean;
  /** 填过的，或者别处已经知道的；都没有就是空的 */
  v: (k: FillKey) => string;
  /** 这个空存在哪个名字底下：每一份工作的公司、职位分开记 */
  at: (k: FillKey) => string;
  /** 中文的日子 */
  day: (d: string) => string;
  /** 毕业那天；卡到期那天，没填过就没有 */
  end: string;
  eadEnd?: string;
  /** 新 I-20 之后，最晚哪天 USCIS 要收到；还没拿到就没有 */
  limit?: string;
  grad: boolean;
  /** 已经毕业、在 OPT 上 */
  work: boolean;
  /** 找推荐人：要推荐信、还没交的几个项目，按截止日排。who 是中文里怎么叫它，name 是写进信里的英文；han：他写的是中文名 */
  letters: { who: string; name: string; due: string; han: boolean }[];
  used?: { used: number; left: number };
}
type Page = (c: DoCtx) => DoPage | null;

// ---------- 来源 ----------

const ISSS = 'https://isss.illinois.edu/', SITS = 'https://studyinthestates.dhs.gov/';
const S = {
  cpt: { name: 'ISSS 官网 · CPT', url: ISSS + 'students/employment/f1-cpt/' },
  sitsCpt: { name: 'Study in the States · CPT', url: SITS + 'sevis-help-hub/student-records/fm-student-employment/curricular-practical-training-cpt' },
  i9: { name: 'USCIS · 学生上班要看哪些证件', url: 'https://uscis.gov/i-9-central/complete-correct-form-i-9/completing-section-1-employee-information-and-attestation/foreign-academic-students' },
  m274: { name: 'USCIS · 给雇主的手册 7.4.2', url: 'https://uscis.gov/i-9-central/form-i-9-resources/handbook-for-employers-m-274/70-evidence-of-employment-authorization-for-certain-categories/74-exchange-visitors-and-students/742-f-1-and-m-1-nonimmigrant-students' },
  opt: { name: 'ISSS 官网 · OPT', url: ISSS + 'students/employment/f1-opt/' },
  i765: { name: 'USCIS · I-765', url: 'https://www.uscis.gov/i-765' },
  online: { name: '北卡罗来纳大学夏洛特分校 · 网上填 I-765，2026 年 9 月', url: 'https://isso.charlotte.edu/wp-content/uploads/sites/1179/2026/09/USCIS-Online-I-765-Filing-Guide-9.24.2026-1.pdf' },
  photo: { name: 'USCIS · 照片的新规定 PA-2025-29', url: 'https://www.uscis.gov/sites/default/files/document/policy-manual-updates/20251212-PhotographReuse.pdf' },
  time: { name: 'USCIS · 处理时间查询', url: 'https://egov.uscis.gov/processing-times/' },
  stem: { name: 'ISSS 官网 · STEM OPT', url: ISSS + 'students/employment/f1-opt-stem/' },
  i983: { name: 'ICE · I-983 填表说明', url: 'https://ice.gov/doclib/sevis/pdf/i983Instructions.pdf' },
  list: { name: 'ICE · STEM 专业名单', url: 'https://www.ice.gov/doclib/sevis/pdf/stemList2023.pdf' },
  job: { name: 'Study in the States · 报告雇主', url: SITS + 'sevis-help-hub/student-records/fm-student-employment/add-edit-delete-opt-employer' },
  days: { name: 'Study in the States · 失业天数', url: SITS + 'sevis-help-hub/student-records/fm-student-employment/unemployment-counter' },
  pm: { name: 'USCIS 政策手册 · 实习和 OPT', url: 'https://uscis.gov/node/92821' },
  trip: { name: 'ISSS 官网 · 出入境', url: ISSS + 'students/f1j1-travel/' },
  visa: { name: '美国国务院 · 学生签证', url: 'https://travel.state.gov/content/travel/en/us-visas/study/student-visa.html' },
  pass: { name: '中国驻美大使馆 · 办护照要的材料', url: 'https://us.china-embassy.gov.cn/chn/lsfw/zj/hzlxz/202204/t20220416_10668741.htm' },
  pass2: { name: '中国驻美大使馆 · APP 常见问题', url: 'https://us.china-embassy.gov.cn/chn/lsfw/zj/hzlxz/202106/t20210624_9035361.htm' },
  move: { name: 'Study in the States · 哪些变化要报告', url: SITS + '2014/07/when-report-changes-your-dso' },
  usmove: { name: 'USCIS · 改地址', url: 'https://www.uscis.gov/addresschange' },
  il: { name: '伊利诺伊州法 625 ILCS 5/6-116', url: 'https://ilga.gov/legislation/ilcs/documents/062500050K6-116.htm' },
  forms: { name: 'ISSS 官网 · 各类申请', url: ISSS + 'students/student-forms/' },
  out: { name: 'ISSS 官网 · 转出', url: ISSS + 'students/transferring-out/' },
  level: { name: 'Study in the States · 换学位', url: SITS + 'sevis-help-hub/student-records/certificates-of-eligibility/change-education-level' },
  moveOut: { name: 'Study in the States · 转学', url: SITS + 'sevis-help-hub/student-records/transfers/manage-transfer-of-f-1-sevis-record' },
  invite: { name: 'ISSS 官网 · 邀请家人来访', url: ISSS + 'students/f1j1-travel/inviting-tourists/' },
  status: { name: 'ISSS 官网 · 保持身份', url: ISSS + 'students/f1j1-nonimmstatus/' },
  scam: { name: 'ISSS 官网 · 防诈骗', url: ISSS + 'resources/scam-safety/' },
  ssn: { name: 'ISSS 官网 · SSN', url: ISSS + 'resources/ssn/' }
} satisfies Record<string, Src>;
const ISTART = { label: '打开 iSTART', url: 'https://sunapsis.illinois.edu/' }, MYUSCIS = { label: '登录 USCIS 账号', url: 'https://myaccount.uscis.gov/' }, I94 = { label: '查 I-94', url: 'https://i94.cbp.dhs.gov' };

// ---------- 几处都要用的 ----------

const BYE = '\n\nThank you,\n{{me}}';
/** 别的学校：没有现成的系统可说，写一封给国际学生办公室的信，把要问的一次问清 */
const ask = (subject: string, text: string, note = '发之前，在名字下面加上你的学号，办公室要用它查记录。学号我们不问，也不存。'): Letter => ({ subject, text: `Hello,\n\n${text}${BYE}`, note });

/** I-20、I-94 上印错了：写给学校请他们改。before：急着在哪天之前用 */
const fix = (c: DoCtx, what: string, more = ''): Letter => ({ ...ask(`Correction needed on my ${what}`, `I found a mistake on my ${what}.

It now says: {{wrong}}
It should say: {{right}}
${more}
Could you help me get it corrected? I have attached a copy.`), ...(c.u ? { mailTo: 'isss@illinois.edu' } : {}) });

/** 面试或 HR 问起工作许可时怎么说。如实说：以后要不要担保，不替他说“不用” */
function sayWork(c: DoCtx): string {
  // 已经在延期里的，不能再说“还能延期”
  const stem = c.p.stem && !(c.p.app?.kind === 'stem' && c.p.app.steps.card) ? ' My degree also qualifies for a 24-month STEM extension if the employer is enrolled in E-Verify.' : '';
  if (c.work) return `I am authorized to work in the United States under F-1 OPT${c.eadEnd ? ` until ${en(c.eadEnd)}` : ''}.${stem} The company does not need to file or pay for anything for OPT. I would need H-1B sponsorship only if I stay longer than that.`;
  const when = en(c.end).replace(/ \d+,/, ''), rest = `${stem} The company does not need to file or pay for anything for OPT. I would need H-1B sponsorship only if I stay longer than that.`;
  // 已经毕业、卡还没到手的
  if (c.today > c.end) return `I graduated from {{school|the}} in ${when}. I can work full-time for 12 months under Optional Practical Training (OPT) as soon as my work card (EAD) arrives.${rest}`;
  return `I am an F-1 student at {{school|the}} and will graduate in ${when}. After graduation I can work full-time for 12 months under Optional Practical Training (OPT).${rest}`;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 信里的日子：May 24, 2027 */
export const en = (d: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${d.slice(0, 4)}` : d);
export const usFmt = (d: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}` : d);

const plus = (d: string, months: number, days = 0): string => { const t = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1 + months, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(Number(d.slice(8, 10)), last) + days); return t.toISOString().slice(0, 10); };

const photoItem: Item = { key: 'photo', t: '照片，USCIS 会约你去拍', d: '2025 年 12 月 12 日起，它不再用自己交的照片。网页上要是还有传照片的那一格，照样传一张 2×2 英寸的，不会错。' };
const bioItem: Item = { key: 'bio', t: '收到通知，去拍照、按指纹', d: '带三样：护照、那张通知、填好的通知第 2 页。提前 15 分钟到就行，再早进不去。那天去不了的，照通知上写的办法改时间。' };
const sayItem: Item = { key: 'say', t: '等的时候，工作可以先谈着', d: '公司问起工作许可，这样说：', letter: { text: '', plain: true } };
const hold = (c: DoCtx): Item => ({ ...sayItem, letter: { plain: true, text: sayWork(c) } });
const fica: Item = { key: 'fica', t: '第一张工资单，看一眼有没有多扣', d: 'F-1 的前五个日历年，不用交 Social Security 和 Medicare。', to: { label: '怎么看，怎么要回来', route: { name: 'fica' } } };
const ssn = (c: DoCtx): Item => ({ key: 'ssn', t: '还没有 SSN 的，现在能申请了', d: c.u ? '要带哪些材料，ISSS 的页面上写着。' : '要带哪些材料，问学校的国际学生办公室。', ...(c.u ? { links: [{ label: '看要带什么', url: S.ssn.url }] } : {}) });

// ---------- 我找到实习了 ----------

const internLetter: Page = (c) => ({
  name: '让公司把 offer 信写全', perk: '给 HR 的邮件写好了',
  h: 'offer 信里，\n这五样要写全', sub: '学校照着它批，新 I-20 上也照着它印。材料不全会被退回来。',
  items: [
    { key: 'have', t: '拿 offer 信对一遍', ticks: [
      { key: 'co', t: '公司的全名' },
      { key: 'site', t: '上班的地址', d: '写实际去上班的地方。在家上班的，先问学校写哪里。' },
      { key: 'dates', t: '哪天开始，哪天结束', d: `结束那天不能晚于你毕业的 ${c.day(c.end)}。` },
      { key: 'hours', t: '每周几个小时', d: '20 小时以内算兼职，超过 20 小时算全职。' },
      { key: 'role', t: '职位，和平时做什么', d: '导师要看它和专业有没有关系。' }
    ] },
    { key: 'mail', t: '缺了哪样，发这封给公司', letter: { subject: 'Offer letter for my CPT work authorization', text: `Hi {{hr}},

Thank you again for the offer. I am an F-1 student, so my university has to authorize this internship (Curricular Practical Training, or CPT) before I can start. There is nothing for the company to file with the government.

To process it, the university needs an offer letter that states:

- The company's full name
- The address where I will work
- Start and end dates: {{from}} to {{to}}
- Hours per week: {{hours}}
- My job title ({{role}}) and a short description of my duties

Could you send me a letter with these details? The university needs about two weeks after it has everything, so the sooner I have it, the better.${BYE}` } }
  ],
  from: c.u ? [S.cpt, S.sitsCpt] : [S.sitsCpt]
});

const internAdv: Page = (c) => ({
  name: '找学业导师谈', perk: '给导师的邮件写好了',
  h: '先让导师点头', sub: c.u ? '你在 iSTART 交了申请，导师会收到一封邮件，要点进去填他的那部分。先说好，他才不会漏掉。' : '导师要确认一件事：这份实习是你学业的一部分。',
  items: [
    { key: 'mail', t: '发这封给导师', d: '附上 offer 信。他要判断的是：实习和专业有没有关系。所以中间那句要写具体。', letter: { subject: 'CPT approval for my internship at {{co}}', text: `Dear {{prof}},

I have an internship offer from {{co}} as {{role|a}}, from {{from}} to {{to}}, {{hours}} hours per week. I would like to do it as Curricular Practical Training (CPT), which needs my academic adviser's approval.

In this role I will {{does}}. It is directly related to my major, {{major}}, because I will use {{uses}}.

Would you be able to support this?${c.u ? ' After I submit the request in iSTART, you will get an email with a link to complete your section.' : ''} Also, should I register for an internship course for that term?

I have attached the offer letter and am happy to meet if you have any questions.

Thank you for your time,
{{me}}` } },
    { key: 'course', t: '问清楚要不要注册一门课', d: c.u ? '多半要，暑假也一样。Independent Study 不算。研究生拿论文学分做 CPT 的，另有要求。' : '很多学校要求当学期注册一门实习课，暑假也一样。' }
  ],
  from: c.u ? [S.cpt] : [S.sitsCpt]
});

const internCpt: Page = (c) => {
  const h = Number(c.v('hours'));
  return {
    name: c.u ? '在 iSTART 交 CPT 申请' : '向学校交 CPT 申请', perk: c.u ? '五格，照着填' : '给学校的邮件写好了',
    h: c.u ? '在 iSTART 交，\n照着 offer 信填' : '问清楚\n学校要哪张表', sub: c.u ? '导师填完他的那部分，学校大约再要 10 个工作日。不能倒签：批下来之前上的班，都不算数。' : 'CPT 由学校批，没有政府的申请费。不能倒签，所以要早点交。',
    items: [
      ...(c.u ? [
        { key: 'open', t: '登录 iSTART，选 CPT 的申请', links: [ISTART] },
        { key: 'form', t: '会问到的，大多在 offer 信上', rows: [
          { q: 'Employer', a: '{{co}}', why: '和 offer 信上的全名一样', copy: true },
          { q: 'Work address', a: '照 offer 信上写', why: '是你去上班的地方，不一定是总部' },
          { q: 'Job title', a: '{{role}}', copy: true },
          { q: 'Start date / End date', a: '{{from|us}} – {{to|us}}', why: '月在前，日在后' },
          { q: 'Part-time or full-time', a: h ? (h > 20 ? 'Full-time' : 'Part-time') : '看每周几小时', why: '每周 20 小时以内是 Part-time，超过是 Full-time' }
        ] },
        { key: 'up', t: '附上 offer 信，交上去', d: '材料不全会被退回来。' },
        { key: 'tell', t: '跟导师说一声，让他看邮件', d: '他不填，学校就不会开始办。', letter: { plain: true, text: 'Hi {{prof}}, I just submitted my CPT request in iSTART. You should have an email with a link to your section. Could you complete it this week? Thank you! {{me}}' } }
      ] : [
        { key: 'mail', t: '发这封给国际学生办公室', letter: ask('CPT request: {{co}}, starting {{from}}', `I have an internship offer from {{co}} as {{role|a}}, from {{from}} to {{to}}, {{hours}} hours per week, and would like to apply for CPT.

Could you tell me:
1. Which form should I submit, and what documents do you need?
2. What does my academic adviser need to sign or confirm?
3. How long does the new I-20 usually take?

I have attached the offer letter.`) }
      ]),
      { key: 'count', t: '全职的，算一算用掉几个月', d: '全职的 CPT 加起来满 12 个月，毕业后就不能再申请 OPT。兼职的不算。', widget: 'cpt' }
    ],
    from: c.u ? [S.cpt, S.sitsCpt] : [S.sitsCpt]
  };
};

const internI20: Page = (c) => ({
  name: '核对带 CPT 的新 I-20', perk: '四样，照着对',
  h: '新 I-20 到了，\n先看第 2 页', sub: '只能在上面写的公司、写的日子里上班。',
  items: [
    { key: 'see', t: '对一遍', ticks: [
      { key: 'co', t: '公司的名字对' },
      { key: 'dates', t: '开始和结束的日子对', d: c.v('from') && c.v('to') ? `应该是 ${usFmt(c.v('from'))} 到 ${usFmt(c.v('to'))}。` : undefined },
      { key: 'pt', t: 'Part-time 还是 Full-time 对' },
      { key: 'sign', t: '第 1 页，自己签了名' }
    ] },
    { key: 'wrong', t: '有一样不对，先别上班，发这封', letter: fix(c, 'new I-20 (CPT)', '\nMy job starts on {{from}}, and I cannot start until the I-20 is right.\n') },
    { key: 'new', t: '以后换公司、改日子，要重新申请', d: '拿到改过的 I-20，才能按新的来。一次最多批一年。', hot: true }
  ],
  from: c.u ? [S.cpt, S.sitsCpt] : [S.sitsCpt]
});

const internDay1: Page = (c) => ({
  name: '实习第一天带什么', perk: '三样，带齐',
  h: '第一天上班，\n带这三样', sub: '公司要看原件，给你办 I-9。',
  items: [
    { key: 'bring', t: '放进包里', ticks: [{ key: 'pass', t: '护照' }, { key: 'i94', t: 'I-94', d: '在网上查到，打印出来。' }, { key: 'i20', t: '带 CPT 的新 I-20' }], links: [I94] },
    { key: 'i9', t: '填 I-9 时，到期日写 CPT 结束那天', d: 'I-20 第 2 页上的那个日子。' },
    ssn(c), fica,
    { key: 'end', t: '最后一天，别超过 I-20 上的日子', d: '想多做几天，要提前申请，拿到新的 I-20 再做。', hot: true }
  ],
  from: [S.i9, ...(c.u ? [S.cpt] : [])]
});

// ---------- 我要毕业了 ----------

const gradAsked: Page = (c) => ({
  name: '向学校要带 OPT 的新 I-20', perk: '拖一下，算出开始日期',
  h: '先选 OPT\n从哪天开始', sub: '毕业后 60 天以内，哪天都行。最后由 USCIS 定，不保证就是这天。',
  items: [
    { key: 'pick', t: '拖一下，选一天', widget: 'opt' },
    ...(c.u ? [
      { key: 'form', t: '在 iSTART 交 OPT I-20 的申请', d: '不需要已经有 offer。', links: [ISTART], rows: [{ q: 'OPT start date', a: '{{optFrom|us}}', copy: true }, { q: 'OPT end date', a: c.v('optFrom') ? usFmt(plus(c.v('optFrom'), 12, -1)) : '开始那天起 12 个月', copy: !!c.v('optFrom') }] },
      { key: 'pay', t: '缴 100 美元管理费', d: '不缴，学校不开始办。', links: [{ label: '去缴费', url: 'https://appserv7.admin.uillinois.edu/FormBuilderSurvey/Survey/UIUC_ISSS/Int_Scholar_and_Student_Services/opt_payment/' }], hot: true },
      { key: 'wait', t: '等邮件', d: '最多 10 个工作日。收到那天就来这里点一下：从签发那天起，只有 30 天。' }
    ] : [
      { key: 'mail', t: '发这封给国际学生办公室', d: '不需要已经有 offer。', letter: ask('OPT recommendation on my I-20', `I ${c.today > c.end ? 'completed' : 'will complete'} my program on ${en(c.end)} and would like to apply for 12 months of post-completion OPT. The start date I would like is {{optFrom}}.

Could you tell me:
1. Which form should I submit, and is there a fee?
2. How long does the new I-20 usually take?
3. Is there a workshop I need to attend first?`) },
      { key: 'wait', t: '收到那天，就来这里点一下', d: '从签发那天起，只有 30 天。' }
    ])
  ],
  tip: '写论文的研究生，毕业日期可能会变。先和学院确认好，再选日子。',
  from: c.u ? [S.opt, S.forms] : [S.i765]
});

const gradI20: Page = (c) => ({
  name: '核对带 OPT 的新 I-20', perk: '三样，照着对',
  h: '新 I-20 到了，\n今天就签字', sub: '从签发那天起 30 天内，USCIS 要收到你的申请。过了就要重新办。',
  items: [
    { key: 'see', t: '对一遍', ticks: [
      { key: 'who', t: '名字、生日、专业都对' },
      { key: 'opt', t: '第 2 页写着 OPT，和开始、结束的日子', d: c.v('optFrom') ? `你选的是 ${usFmt(c.v('optFrom'))} 开始。` : undefined },
      { key: 'sign', t: '第 1 页有学校的签名，你自己也签了' }
    ] },
    { key: 'wrong', t: '有一样不对，先别签，发这封', letter: fix(c, 'new I-20 (OPT)', '\nUSCIS has to receive my Form I-765 within 30 days of the date on the I-20, so I would like to fix this as soon as possible.\n') },
    { key: 'scan', t: '签完扫描一份，存成 PDF', d: '下一步网上交申请时要上传。没签字的会被退回来。' },
    { key: 'next', t: '接着就去交 I-765', d: c.limit ? `最晚 ${c.day(c.limit)}，USCIS 要收到。` : '30 天，别拖到最后。', to: { label: '照着交', route: { name: 'do', id: 'grad', key: 'filed' } }, hot: true }
  ],
  from: c.u ? [S.opt, S.i765] : [S.i765]
});

/** 网上填 I-765：第一次的 OPT 和延期，只有几格不一样 */
function i765Rows(stem: boolean): FormRow[] {
  return [
    { q: 'What is your eligibility category?', a: stem ? '(c)(3)(C) STEM Extension' : '(c)(3)(B) Post-Completion OPT', why: stem ? '延期选这个' : '毕业以后的 OPT 选这个' },
    { q: 'Premium processing', a: '不急的选不要', why: '要的话另加 1,780 美元，30 个工作日内出结果' },
    { q: 'What is your reason for applying?', a: stem ? 'Renewal of permission to accept employment' : 'Initial permission to accept employment', why: stem ? '你已经有过一张卡' : '第一次申请' },
    { q: 'Have you previously filed Form I-765?', a: stem ? 'Yes' : 'No', why: stem ? '上一次的 OPT 就是' : '以前申请过工卡的，选 Yes' },
    ...(stem ? [
      { q: 'Degree', a: '照学位证上的写', why: '延期用的是这个学位' },
      { q: "Employer's name as listed in E-Verify", a: '问 HR 要', why: '要和 E-Verify 里登记的一字不差' },
      { q: "Employer's E-Verify Company Identification Number", a: '问 HR 要' }
    ] : []),
    { q: 'Preparer / Interpreter', a: 'No', why: '自己填的，都选 No' },
    { q: 'Your name', a: '和护照上一模一样', why: '用过别的名字，都要写上' },
    { q: 'U.S. mailing address', a: '卡会寄到这里', why: '几个月内要搬家的，写一个一直收得到信的地址。借朋友的，In Care Of 那一格写他的名字' },
    { q: 'Date of birth', a: '月 / 日 / 年', why: '写反了，卡上就会印错，改要另外交钱' },
    { q: 'Most recent arrival, Form I-94 number', a: '打开 I-94 照抄' },
    { q: 'Passport number, expiration date', a: '照护照抄', why: 'Travel document number 空着' },
    { q: 'Current immigration status', a: 'F-1 Student' },
    { q: 'SEVIS number', a: 'I-20 最上面，N 开头的那一串' },
    { q: 'A-Number, USCIS online account number', a: stem ? '卡上 USCIS# 那一串就是 A-Number' : '没有的，选 I do not have', why: stem ? undefined : '以前有过 EAD 卡的，卡上 USCIS# 那一串就是 A-Number' },
    { q: 'Social Security number', a: stem ? '照 SSN 卡写' : '没有就写没有', why: stem ? undefined : '拿到 EAD 卡以后再去申请' },
    { q: 'Additional information', a: '用过别的 SEVIS 号的，写在这里', why: '换过护照的、以前在美国读过别的学位的，也写在这里' }
  ];
}
const gradFiled: Page = (c) => ({
  name: '网上交 I-765', perk: '十五格，一格一格教你填',
  h: '网上交 I-765，\n照着选', sub: `470 美元，能用信用卡付。${c.limit ? `最晚 ${c.day(c.limit)}，USCIS 要收到。` : '新 I-20 签发后 30 天内，USCIS 要收到。'}`,
  items: [
    { key: 'docs', t: '先备齐这几样，拍清楚', ticks: [
      { key: 'i20', t: '新 I-20，两个人都签过字的' },
      { key: 'i94', t: 'I-94', d: '在网上查到，存成 PDF。' },
      { key: 'pass', t: '护照的信息页，和签证页' },
      { key: 'ead', t: '以前的 EAD 卡，正反面', d: '没有过的，上传护照信息页。' },
      { key: 'old', t: '以前批过 CPT 的 I-20', d: '没有就空着。' }
    ], links: [I94] },
    photoItem,
    { key: 'open', t: '登录 USCIS，选 File a form online，再选 I-765', d: '只能人在美国的时候交。网上交了，就别再寄一份纸质的，两份都可能被拒。', links: [MYUSCIS] },
    { key: 'form', t: '一格一格照着填', rows: i765Rows(false) },
    { key: 'draft', t: '交之前，存一份草稿', d: '交上去以后就不能改了。' },
    { key: 'keep', t: '交了以后，别退这学期的课', d: '退了，学校必须终止你的学生记录。', hot: true }
  ],
  from: [...(c.u ? [S.opt] : []), S.i765, S.online, S.photo]
});

const gradReceipt: Page = (c) => ({
  name: '收据和拍照的通知', perk: '拍照那天带什么',
  h: '收据到了，\n先存好', sub: '交了以后两三周，会收到 Notice of Action。',
  items: [
    { key: 'see', t: '看三样', ticks: [{ key: 'who', t: '名字、地址没有错' }, { key: 'no', t: '收据号拍照存好', d: '开头是字母的那一串，查进度、改地址都要用。' }, { key: 'cat', t: '写的是 C03B' }] },
    bioItem,
    { key: 'look', t: '进度在 USCIS 账号里看', links: [MYUSCIS] },
    { key: 'move', t: '这期间搬家，两边都要改地址', d: '只改学校的不够：卡会寄到旧地址。邮局的转寄，不管 USCIS 的信。', to: { label: '改 USCIS 的地址', route: { name: 'do', id: 'move', key: 'uscis' } } },
    { key: 'stay', t: '这期间先别出国', d: '通知和卡只寄到美国，拍照的那天也要人在。一定要走的，先问学校。', hot: true }
  ],
  from: [...(c.u ? [S.opt] : []), S.online, S.photo, S.usmove]
});

const gradApproved: Page = (c) => ({
  name: '等批准的时候能做什么', perk: '面试时怎么说，写好了',
  h: '还在等，\n能做这几件', sub: '平均 90 到 120 天，最近常常更久。',
  items: [
    { key: 'see', t: '看自己是不是等得太久了', d: '输入 I-765 和 F-1 OPT 那一类，页面上会写：比哪天早交的，才能去问。', links: [{ label: '查处理时间', url: S.time.url }] },
    hold(c),
    { key: 'fast', t: '上班的日子等不及，可以补交加急', d: '交 I-907，另加 1,780 美元，30 个工作日内出结果。能不能补交，以这一页写的为准。', links: [{ label: '看 I-907', url: 'https://www.uscis.gov/i-907' }] },
    { key: 'more', t: '收到要补材料的通知，当天就看截止日', d: '过了那天没补，申请会被拒。寄之前，先给学校看一眼。', hot: true }
  ],
  from: [...(c.u ? [S.opt] : []), S.time, S.i765]
});

const gradCard: Page = (c) => ({
  name: '核对 EAD 卡', perk: '四样，照着对',
  h: 'EAD 卡到了，\n先对四样', sub: '到了卡上的开始日期，才能上班。早一天也不行。',
  items: [
    { key: 'see', t: '对一遍', ticks: [{ key: 'who', t: '名字、生日' }, { key: 'cat', t: 'Category 写的是 C03B' }, { key: 'from', t: 'Valid From，开始日期' }, { key: 'to', t: 'Card Expires，到期日期' }] },
    { key: 'wrong', t: '有一样不对，先问学校', d: '是 USCIS 印错的，还是表上填错的，改的办法不一样。' },
    { key: 'copy', t: '正反面拍下来，存好', d: '报告公司、报税、以后申请延期都要用。' },
    ssn(c),
    { key: 'job', t: '上班以后 10 天内，报告公司', d: '不报告，会一直算你没工作。', to: { label: '报告时怎么写', route: { name: 'do', id: 'change', key: 'report' } }, hot: true }
  ],
  from: c.u ? [S.opt, S.job] : [S.i765, S.job]
});

// ---------- 我想延期 OPT ----------

const stemMajor: Page = (c) => ({
  name: '专业在不在 STEM 名单里', perk: '代码在哪，去哪查',
  h: '拿 I-20 上的代码，\n去对名单', sub: '看的是代码，不是专业的名字。',
  items: [
    { key: 'code', t: '翻到 I-20 第 1 页，找 Program of Study', d: '专业后面有一串数字，像 11.0701，这就是 CIP 代码。' },
    { key: 'list', t: '在名单里搜这串数字', d: '手机上打开以后，用“在页面上查找”。', links: [{ label: '打开名单', url: S.list.url }] },
    { key: 'done', t: '找到了，就在名单里', d: '没找到的，再问一次学校：名单会更新，以前读的别的学位也可能算。' }
  ],
  from: c.u ? [S.stem, S.list] : [S.list, S.i983]
});

const stemEv: Page = (c) => {
  const D = c.eadEnd;
  return {
    name: '问 HR：E-Verify 和 I-983', perk: '给 HR 的邮件写好了',
    h: '一封信，\n把两件事问清楚', sub: '公司加入了 E-Verify，还愿意和你一起填 I-983，才能延期。',
    items: [
      { key: 'mail', t: '发这封给 HR', letter: { subject: 'E-Verify and my STEM OPT extension', text: `Hi {{hr}},

My current work authorization (F-1 OPT) ends ${D ? `on ${en(D)}` : 'next year'}. My degree in {{major}} qualifies for a 24-month STEM OPT extension, so I can keep working here without the company sponsoring a visa. It needs two things from the company:

1. The company must be enrolled in E-Verify. Is {{co}} enrolled? If so, could you send me the company name as it appears in E-Verify and the E-Verify company ID number?
2. My manager and I need to complete a training plan (Form I-983). I can prepare a first draft.

${D ? `I can apply from ${en(plus(D, 0, -90))}, and the government must receive my application before ${en(D)}. ` : ''}Who is the right person to work on this with?${BYE}` } },
      { key: 'self', t: '想先自己查一下', d: '在 E-Verify 官网能搜公司。搜不到，不一定就没加入，还是要问。', links: [{ label: '打开 E-Verify', url: 'https://www.e-verify.gov/' }] },
      { key: 'no', t: '没加入的，问愿不愿意加入', d: '越早问越好。不愿意的，延期就要换公司，或者走 H-1B、接着读书。' }
    ],
    from: c.u ? [S.stem, S.i983] : [S.i983]
  };
};

const stemAsked: Page = (c) => {
  const D = c.eadEnd, lvl = c.v('degree');
  return {
    name: '和公司填 I-983', perk: '要写的四段话起好了头',
    h: 'I-983，\n和公司一起填', sub: '五页。你填第 1 节，公司填第 3 节，第 5 节一起写。最后两边签字。',
    items: [
      { key: 'open', t: '打开空表', links: [{ label: '打开 I-983（PDF）', url: 'https://ice.gov/doclib/sevis/pdf/i983.pdf' }] },
      { key: 's1', t: '第 1 节，你来填', rows: [
        { q: 'Student Name', a: '姓在前，名在后', why: '和 I-20 上一样' },
        { q: 'Name of School Recommending STEM OPT', a: '{{school}}', copy: true },
        { q: 'Name of School Where STEM Degree Was Earned', a: '{{school}}', why: '用以前别的学校的学位延期的，写那所学校', copy: true },
        { q: 'SEVIS School Code', a: 'I-20 第 1 页，School Code', why: '连后面三位一起写' },
        { q: 'Designated School Official (DSO) Name and Contact', a: c.u ? '空着' : '问学校要不要填', why: c.u ? 'ISSS 说可以不填' : undefined },
        { q: 'Student SEVIS ID No.', a: 'I-20 最上面，N 开头的那一串' },
        { q: 'STEM OPT Requested Period', a: D ? `${usFmt(plus(D, 0, 1))} – ${usFmt(plus(D, 24))}` : '现在的卡到期第二天起，24 个月', why: '从现在的 EAD 到期第二天开始，最多 24 个月', copy: !!D },
        { q: 'Qualifying Major and CIP Code', a: '{{major}}，和 I-20 上的代码' },
        { q: 'Level/Type of Qualifying Degree', a: lvl ? { b: "Bachelor's", m: "Master's", d: 'Doctorate' }[lvl[0]] ?? lvl : '照学位证写' },
        { q: 'Date Awarded', a: '学位证上的日期' },
        { q: 'Based on Prior Degree?', a: 'No', why: '用现在这个学位延期的，选 No' },
        { q: 'Employment Authorization Number', a: '现在这张卡上，USCIS# 那一串' }
      ] },
      { key: 's3', t: '第 3 节，把这几样发给 HR', letter: { subject: 'Form I-983: details I need from you', text: `Hi {{hr}},

For Section 3 of my training plan (Form I-983), could you send me or fill in:

- The company's legal name, mailing address, and website
- Employer ID Number (EIN)
- Number of full-time employees in the U.S.
- North American Industry Classification System (NAICS) code
- My hours per week (at least 20), salary and how often it is paid, and any other compensation
- Who will sign for the company in Sections 4 and 6${BYE}` } },
      { key: 's5', t: '第 5 节，四段话，替你起了个头', d: '这一节要公司认可。用第三人称写，和公司实际的做法不一样的，改成实际的。有的学校不收看得出是学生自己写的。' },
      { key: 'p1', t: '第 1 段，做什么，和专业有什么关系', letter: { plain: true, text: '{{me}} will work as {{role|a}} at {{co}}. The main tasks are to {{does}}. These tasks apply what the student studied for the {{degree}} in {{major}}, in particular {{uses}}.' } },
      { key: 'p2', t: '第 2 段，要学会什么，怎么学', letter: { plain: true, text: 'By the end of the 24 months, the student will be able to work independently in {{learn}}. Months 1 to 6: learn the team\'s systems and complete assigned tasks with close guidance. Months 7 to 12: take responsibility for small projects from design to delivery. Months 13 to 24: lead larger projects. The student will reach these goals through project work, regular reviews of completed work, and internal training.' } },
      { key: 'p3', t: '第 3 段，谁来带', letter: { plain: true, text: '{{boss}} supervises the student directly. They meet every week to review progress, set priorities, and discuss questions. The supervisor reviews the student\'s work before it is released and gives written feedback.' } },
      { key: 'p4', t: '第 4 段，怎么看有没有学到', letter: { plain: true, text: 'The supervisor measures progress against the goals above through the weekly meetings, review of completed projects, and a written performance review at least once every 12 months. The results are used for the self-evaluations required at 12 and 24 months.' } },
      { key: 'true', t: '写的要和实际一样', d: '没有每周见面的，就别写每周。政府可能会去公司核实，看的就是这张表。', hot: true },
      { key: 'sign', t: '签字', d: '你签第 2 节。公司里有权签字的人，签第 4 和第 6 节。' },
      c.u ? { key: 'sub', t: '在 iSTART 交 OPT STEM I-20 的申请', d: '附上填好的 I-983。比能交延期的日子早几周开始。I-983 交给学校，不寄给 USCIS。', links: [ISTART] } : { key: 'sub', t: '把 I-983 交给国际学生办公室', d: '请他们出带 STEM OPT 的新 I-20。I-983 交给学校，不寄给 USCIS。' }
    ],
    from: c.u ? [S.i983, S.stem] : [S.i983]
  };
};

const stemI20: Page = (c) => ({
  name: '核对 STEM 的新 I-20', perk: '三样，照着对',
  h: '新 I-20 到了，\n今天就签字', sub: '60 天内，而且在现在的卡到期之前，USCIS 要收到你的申请。',
  items: [
    { key: 'see', t: '对一遍', ticks: [{ key: 'who', t: '名字、生日、专业都对' }, { key: 'stem', t: '第 2 页写着 STEM OPT，和两个日子' }, { key: 'sign', t: '第 1 页有学校的签名，你自己也签了' }] },
    { key: 'wrong', t: '有一样不对，先别签，发这封', letter: fix(c, 'new I-20 (STEM OPT)', '\nUSCIS has to receive my Form I-765 before my current EAD expires, so I would like to fix this as soon as possible.\n') },
    { key: 'next', t: '接着就去交 I-765', d: c.limit ? `最晚 ${c.day(c.limit)}，USCIS 要收到。` : undefined, to: { label: '照着交', route: { name: 'do', id: 'stem', key: 'filed' } }, hot: true }
  ],
  from: c.u ? [S.stem] : [S.i765]
});

const stemFiled: Page = (c) => ({
  name: '网上交延期的 I-765', perk: '十八格，一格一格教你填',
  h: '网上交 I-765，\n照着选', sub: `470 美元。${c.limit ? `最晚 ${c.day(c.limit)}，USCIS 要收到。` : '新 I-20 签发后 60 天内，而且在卡到期之前。'}`,
  items: [
    { key: 'docs', t: '先备齐这几样，拍清楚', ticks: [
      { key: 'i20', t: 'STEM 的新 I-20，两个人都签过字的' }, { key: 'ead', t: '现在的 EAD 卡，正反面' }, { key: 'deg', t: '学位证或成绩单' }, { key: 'i94', t: 'I-94' }, { key: 'pass', t: '护照的信息页，和签证页' }
    ], links: [I94] },
    { key: 'no983', t: 'I-983 不用交给 USCIS', d: '那张表留在学校。' },
    photoItem,
    { key: 'open', t: '登录 USCIS，选 File a form online，再选 I-765', d: '只能人在美国的时候交。', links: [MYUSCIS] },
    { key: 'form', t: '一格一格照着填', rows: i765Rows(true) },
    { key: 'draft', t: '交之前，存一份草稿', d: '交上去以后就不能改了。' }
  ],
  from: [...(c.u ? [S.stem] : []), S.i765, S.online, S.photo]
});

const stemApproved: Page = (c) => {
  const D = c.eadEnd, sent = c.p.app?.kind === 'stem' ? c.p.app.steps.filed : undefined;
  return {
    name: '卡过期了，怎么跟 HR 说', perk: '给 HR 的邮件写好了',
    h: '卡过期了，\n还能接着上班', sub: '在到期之前交了延期的，可以接着工作最多 180 天，或者到出结果为止。',
    items: [
      { key: 'mail', t: '到期前两周，发这封给 HR', d: '附上收据、STEM 的新 I-20、现在的 EAD 卡。', letter: { subject: 'My work authorization while my STEM OPT extension is pending', text: `Hi {{hr}},

My current EAD card expires ${D ? `on ${en(D)}` : 'soon'}. I filed for the 24-month STEM OPT extension ${sent ? `on ${en(sent)}` : 'before that date'}, so I am allowed to keep working for up to 180 days after the card expires while the application is pending.

For Form I-9, USCIS accepts the expired card together with my new Form I-20 that recommends the STEM extension. This is explained in the USCIS Handbook for Employers (M-274), section 7.4.2. I have attached both, and the receipt notice.

I will send you the new card as soon as it arrives.${BYE}` } },
      { ...bioItem, d: `${bioItem.d}三年内在 USCIS 拍过照的，它可能直接用以前那张，就不会再约你。` },
      { key: 'see', t: '看自己是不是等得太久了', links: [{ label: '查处理时间', url: S.time.url }] },
      { key: 'stay', t: '想出国或者换公司，先问学校', hot: true }
    ],
    from: [S.m274, ...(c.u ? [S.stem] : []), S.photo]
  };
};

const stemCard: Page = (c) => {
  const s = c.eadEnd && c.p.app?.kind === 'stem' && c.p.app.steps.card ? plus(c.eadEnd, -24, 1) : undefined;
  return {
    name: '延期以后要报告的日子', perk: '要报告的日子排好了',
    h: '新卡到了，\n记住四个日子', sub: '延期以后，每 6 个月要报告一次。没工作了、换公司、搬家，都在 10 天内报告。',
    items: [
      { key: 'see', t: '先对一遍新卡', ticks: [{ key: 'who', t: '名字、生日' }, { key: 'cat', t: 'Category 写的是 C03C' }, { key: 'to', t: 'Card Expires，到期日期' }] },
      { key: 'rep', t: '每 6 个月报告一次', d: c.u ? '在 iSTART 里交。名字、住址、公司、在不在职，没变也要报。' : '向国际学生办公室确认：名字、住址、公司、在不在职。没变也要报。', rows: [6, 12, 18, 24].map((m) => ({ q: `${m} months`, a: s ? c.day(plus(s, m)) : `延期开始后第 ${m} 个月`, why: m === 12 ? '还要交一份自我评估，主管签字' : m === 24 ? '还要交最后一份自我评估' : undefined })) },
      { key: 'eva', t: '自我评估在 I-983 的最后一页', d: '写这段时间学了什么，主管签字。到期以后 10 天内交。' },
      { key: 'lose', t: '失业天数一共 150 天', d: 'OPT 的 90 天，加上延期新给的 60 天。没有工资的志愿者，延期里不算工作。', hot: true }
    ],
    from: c.u ? [S.stem, S.i983] : [S.i983, S.days]
  };
};

// ---------- 我要回国一趟 ----------

/** 接在 the U.S. 后面：知道哪天走哪天回就写上 */
const away = (c: DoCtx): string => (c.a.go && c.a.back ? ` from ${en(c.a.go)} to ${en(c.a.back)}.` : '');

const tripSee: Page = (c) => {
  const back = c.a.back, six = c.work || (!!back && back > c.end) ? 6 : 12;
  return {
    name: '三样证件在哪看', perk: '在哪看，写清楚了',
    h: '翻三样证件', sub: back ? `按 ${c.day(back)}回到美国算。` : '拿回美国那天去比。',
    items: [
      { key: 'form', t: '一样样对', rows: [
        { q: 'Passport, date of expiry', a: back ? `要在 ${c.day(plus(back, 6))}之后` : '回来之后还有 6 个月', why: '护照的信息页' },
        { q: 'Visa, expiration date', a: back ? `要在 ${c.day(back)}之后` : '回来那天还没过期', why: '护照里的签证页，找 Expiration Date' },
        { q: 'I-20, travel endorsement', a: back ? `要是 ${c.day(plus(back, -six))}以后签的` : `回来时还不满 ${six} 个月`, why: `I-20 第 2 页，看最新的那个签字。${six === 6 ? 'OPT 期间，签一次管 6 个月' : '在读期间，签一次管 12 个月'}` },
        ...(c.work ? [{ q: 'EAD card, expires', a: back ? `要在 ${c.day(back)}之后` : '回来那天还没过期', why: '工卡的正面' }] : [])
      ] },
      { key: 'save', t: '顺手把到期日记下来', d: '以后快到期了，提前来提醒你。', to: { label: '记到期日', route: { name: 'docs' } } }
    ],
    from: c.u ? [S.trip, S.visa] : [S.visa]
  };
};

const tripRenew: Page = (c) => ({
  name: '在美国换中国护照', perk: '五步，照着办',
  h: '用“中国领事”APP，\n在网上换', sub: '先换好护照，再订机票。',
  items: [
    { key: 'app', t: '下载“中国领事”，注册，实名认证', d: '能用美国手机号，也能用邮箱。认证要身份证号或护照号。' },
    { key: 'pick', t: '点“护照/旅行证”，选管你那个州的使领馆', d: c.u ? '伊利诺伊州归驻芝加哥总领馆。' : '拿不准归哪里，使馆的网站上有。' },
    { key: 'fill', t: '填表，传照片和材料', d: '要哪些材料，以页面上写的为准。', links: [{ label: '看要哪些材料', url: S.pass.url }] },
    { key: 'way', t: '等 APP 里的通知：寄材料，还是去现场', d: '两种办法，以通知为准。没通知之前别寄。' },
    { key: 'old', t: '旧护照别丢', d: '里面的美国签证没过期的，还能用：新旧两本一起带。', hot: true }
  ],
  from: [S.pass, S.pass2, S.visa]
});

const tripVisa: Page = (c) => ({
  name: '回国续签 F-1 签证', perk: '要带的，一样样勾',
  h: '在国内续签，\n先排这几步', sub: '还在读、学生记录是好的，随时都能去签。',
  items: [
    { key: 'ds', t: '填 DS-160，上传照片', d: '填完打印确认页。中途记下 Application ID，断了能接着填。', links: [{ label: '打开 DS-160', url: 'https://ceac.state.gov/genniv/' }] },
    { key: 'pay', t: '付 185 美元，约面谈', d: '要等多久，每个城市不一样。先看好日子，再定回国住几天。' },
    { key: 'docs', t: '带齐', ticks: [
      { key: 'pass', t: '护照', d: '旧护照也带上。' }, { key: 'ds', t: 'DS-160 确认页，和付款的收据' }, { key: 'i20', t: 'I-20，学校和你都签过字的' },
      ...(c.work ? [{ key: 'ead', t: 'EAD 卡' }, { key: 'job', t: '在职证明，或者 offer 信' }] : []),
      { key: 'tran', t: '成绩单，或者学位证' }, { key: 'fund', t: '资金证明', d: '爸妈的存款证明，或者奖学金的信。' }
    ], ...(c.work ? { to: { label: '在职证明，这样跟 HR 要', route: { name: 'do' as const, id: 'trip' as const, key: 'pack' } } } : {}) },
    { key: 'say', t: '先想好三句话', d: '在学什么，钱从哪来，读完打算做什么。签证官要看的就是这三样。' },
    { key: 'buy', t: '签证没到手，别买不能退的机票', d: '有的专业会被行政审查，可能多等几个星期，不能加急。', hot: true }
  ],
  from: [S.visa, ...(c.u ? [S.trip] : [])]
});

const tripSig: Page = (c) => {
  const six = c.work || (!!c.a.back && c.a.back > c.end) ? 6 : 12;
  return {
    name: '重新签 I-20 的旅行签字', perk: c.u ? '三步，照着办' : '给学校的邮件写好了',
    h: '走之前，\n重新签一次 I-20', sub: six === 6 ? 'OPT 期间，签一次只管 6 个月。' : '在读期间，签一次管 12 个月。',
    items: c.u ? [
      { key: 'open', t: '在 iSTART 交 Replace/Reprint I-20', links: [ISTART], rows: [{ q: 'Reason', a: 'Travel' }] },
      { key: 'wait', t: '等邮件', d: '最多 10 个工作日。签好的 I-20 会发到邮箱。' },
      { key: 'print', t: '打印，第 1 页自己签字', d: '和护照放在一起，随身带，别托运。' }
    ] : [
      { key: 'mail', t: '发这封给国际学生办公室', letter: ask('Travel signature on my I-20', `I plan to travel outside the U.S.${away(c)} The travel signature on my I-20 will be more than ${six} months old when I return. Could you sign a new one before I leave?

Please let me know if you need the original, or if you can send me a signed PDF.`) },
      { key: 'print', t: '拿到以后，第 1 页自己签字', d: '和护照放在一起，随身带，别托运。' }
    ],
    from: c.u ? [S.trip, S.forms] : [S.visa]
  };
};

const tripPack: Page = (c) => (!c.work ? null : {
  name: '跟 HR 要在职证明', perk: '给 HR 的邮件写好了',
  h: '回美国要带\n在职证明', sub: 'OPT 期间回来，海关可能会看你有没有工作。学校强烈建议带。',
  items: [
    { key: 'mail', t: '走之前两周，发这封给 HR', letter: { subject: 'Employment verification letter for travel', text: `Hi {{hr}},

I will be traveling outside the U.S.${away(c)} Because I work on F-1 OPT, I need to carry a letter from my employer when I come back. Could you write a short letter on company letterhead that states:

- My name and job title ({{role}})
- My start date ({{from}})
- That I work at {{co}} now and will return to this job after the trip${BYE}` } },
    { key: 'print', t: '打印出来，放在随身的包里', d: '和护照、EAD 卡、I-20 放在一起。' }
  ],
  from: c.u ? [S.trip, S.opt] : [S.job]
});

const tripBack: Page = (c) => ({
  name: '回来以后查 I-94', perk: '三样，照着对',
  h: '落地以后，\n查一下 I-94', sub: '海关偶尔会记错。早点发现，早点改。',
  items: [
    { key: 'see', t: '看三样', links: [I94], ticks: [{ key: 'class', t: 'Class of Admission 是 F-1' }, { key: 'until', t: 'Admit Until Date 是 D/S' }, { key: 'who', t: '名字、生日没有错' }] },
    { key: 'pdf', t: '存一份 PDF', d: '申请 OPT、上班第一天、报税都要用。' },
    { key: 'wrong', t: '有一样不对，发这封给学校', d: '附上 I-94 和入境时盖的章。别自己等它变对：申请 OPT 时会用到。', letter: fix(c, 'I-94') }
  ],
  from: [{ name: 'CBP · I-94', url: I94.url }, ...(c.u ? [S.trip] : [])]
});

// ---------- 我搬家了 ----------

const moveAddr: Page = (c) => ({
  name: '一次改完所有地址', perk: '写一次，到处贴',
  h: '新地址写一次，\n到处都能贴',
  items: [
    { key: 'addr', t: '写下新地址', d: '按美国邮局的写法：门牌和街名、房号、城市、州、邮编。', copy: '{{addr}}' },
    c.u ? { key: 'school', t: '在 iSTART 改', d: `搬家后 10 天以内${c.a.day ? `，最晚 ${c.day(plus(c.a.day, 0, 10))}` : ''}。写真的住的地方，不能写信箱。`, links: [ISTART], hot: true }
      : { key: 'school', t: '告诉国际学生办公室', d: `搬家后 10 天以内${c.a.day ? `，最晚 ${c.day(plus(c.a.day, 0, 10))}` : ''}。`, hot: true, letter: ask('My new address', `I have moved. ${c.a.day ? `As of ${en(c.a.day)}, my` : 'My'} new address is:

{{addr}}

Please update my SEVIS record.`) },
    { key: 'others', t: '别的地方，改一个勾一个', ticks: [
      { key: 'pay', t: '发工资的地方', d: '不改的话，年初的 W-2 会寄到旧地址。' },
      { key: 'bank', t: '银行和信用卡' },
      { key: 'usps', t: '邮局的转寄', d: '在 usps.com 办，旧地址的信会转过来。移民局的信不转。' },
      { key: 'id', t: '驾照或者州 ID', d: c.u ? '伊利诺伊州要求搬家后 10 天内告诉州政府。' : '很多州也有时限，看车管局的网站。' },
      { key: 'ins', t: '保险、手机、购物网站' }
    ] },
    { key: 'say', t: '发给公司、房东的一句话', letter: { plain: true, text: `My address has changed.${c.a.day ? ` As of ${en(c.a.day)}, my` : ' My'} new address is {{addr}}. Please update your records. Thank you! {{me}}` } },
    ...(c.p.app?.steps.filed && !c.p.app.steps.card ? [{ key: 'uscis', t: '申请还在审批的，USCIS 也要改', d: '不改，EAD 卡会寄到旧地址。', to: { label: '怎么改', route: { name: 'do' as const, id: 'move' as const, key: 'uscis' } }, hot: true }] : [])
  ],
  from: [S.move, S.usmove, ...(c.u ? [S.il] : [])]
});

const moveUscis: Page = () => ({
  name: '改 USCIS 那边的地址', perk: '四步，照着办',
  h: '让 USCIS\n也知道新地址', sub: '只改学校的不够。审批中的申请，要自己去改。',
  items: [
    { key: 'open', t: '登录 USCIS 账号，在 My Account 里选改地址', links: [MYUSCIS] },
    { key: 'no', t: '写上收据号', d: '每一个在审批的申请，都要填它的收据号。不填，那个申请的地址不会变。' },
    { key: 'addr', t: '贴上新地址', copy: '{{addr}}' },
    { key: 'usps', t: '别指望邮局转寄', d: '美国邮局不转寄 USCIS 的信。', hot: true }
  ],
  from: [S.usmove]
});

// ---------- 我要换工作、我现在没工作 ----------

const RELATE = 'I work {{hours}} hours per week as {{role|a}} at {{co}}. My regular duties are to {{does}}. The job is directly related to my {{degree}} in {{major}}, because it uses what I studied in {{uses}}.';
const jobReport: Page = (c) => ({
  name: '报告公司时怎么写', perk: '要写的那段话写好了',
  h: c.u ? '在 iSTART\n报告公司' : '向学校\n报告公司', sub: '上班以后 10 天内。不报告，会一直算你没工作。',
  items: [
    { key: 'why', t: '必须写的一句：和专业有什么关系', d: '要写清楚职位、公司、每周几小时、平时做什么、用到了专业里的什么。', letter: { plain: true, text: RELATE } },
    c.u ? { key: 'open', t: '打开 OPT Employer Information Update', d: '到了 OPT 开始的日子，这张表才会出现。附上 EAD 卡的复印件。', links: [ISTART] }
      : { key: 'mail', t: '发这封给国际学生办公室', letter: ask('New employer on OPT', `I have started a new job on OPT. Here are the details:

- Employer: {{co}}
- Job title: {{role}}
- Start date: {{from}}
- Hours per week: {{hours}}
- How it relates to my degree: I {{does}}, which uses what I studied in {{uses}} for my {{degree}} in {{major}}.

Please let me know if you need the work address, or my supervisor's contact details.`) },
    { key: 'form', t: '会问到的几样', rows: [
      { q: 'Employer name', a: '{{co}}', copy: true }, { q: 'Employer address', a: '照 offer 信上写' }, { q: 'Job title', a: '{{role}}', copy: true }, { q: 'Start date', a: '{{from|us}}', copy: true },
      { q: 'Supervisor name, phone, email', a: '问主管要', why: '延期 OPT 的必须写' }, { q: 'Employer EIN', a: '问 HR 要', why: '延期 OPT 的必须写，W-2 上也有' }
    ] },
    // 旧工作结束和新工作开始挨得近的，计划里只排了一次报告
    ...(c.a.last && c.a.start && c.a.start !== 'none' && plus(c.a.last, 0, 10) >= c.a.start ? [{ key: 'old', t: `旧工作做到 ${c.day(c.a.last)}，也一起写上`, d: c.u ? '在同一张表里，把旧公司的结束日期填上。' : '同一封信里加一句，写清楚旧公司的名字和最后一天。', hot: true }] : []),
    { key: 'i20', t: '之后会收到一张新 I-20', d: '上面印着公司的名字。签好字，和以前的放在一起。' }
  ],
  from: c.u ? [S.opt, S.job] : [S.job]
});

const jobEnd: Page = (c) => ({
  name: '报告旧工作结束', perk: c.u ? '两格，照着填' : '给学校的邮件写好了',
  h: '旧工作结束，\n也要说一声', sub: '10 天以内。最后一天的第二天起，开始数失业天数。',
  items: [
    c.u ? { key: 'open', t: '在 iSTART 更新', d: '还是 OPT Employer Information Update 那张表，填上结束的日子。', links: [ISTART], rows: [{ q: 'Employer', a: '{{co}}', copy: true }, { q: 'End date', a: '{{last|us}}', copy: true }] }
      : { key: 'mail', t: '发这封给国际学生办公室', letter: ask('End of employment on OPT', 'My job at {{co}} ended on {{last}}. Please update my SEVIS record. I will report my next job within 10 days of starting.') },
    { key: 'keep', t: '走之前，要三样东西', ticks: [{ key: 'letter', t: '一封离职证明', d: '写明职位和起止日期。以后申请延期、H-1B 都可能要看。' }, { key: 'stub', t: '最后几张工资单' }, { key: 'addr', t: '留一个明年还收得到信的地址', d: 'W-2 明年一月才寄。' }] }
  ],
  from: c.u ? [S.opt, S.job] : [S.job, S.days]
});

const jobStart: Page = (c) => ({
  name: '新工作第一天', perk: '四样，照着对',
  h: '第一天，\n带上 EAD 卡', sub: '公司办 I-9，看这一张就够。',
  items: [
    { key: 'see', t: '上班之前对一遍', ticks: [{ key: 'ead', t: 'EAD 卡，原件' }, { key: 'day', t: '到了卡上的开始日期' }, { key: 'hours', t: '每周满 20 小时', d: '不满 20 小时的，还会接着数失业天数。' }, { key: 'major', t: '和专业有关系' }] },
    { key: 'rep', t: '10 天内报告公司', to: { label: '报告时怎么写', route: { name: 'do', id: 'change', key: 'report' } }, hot: true },
    fica
  ],
  from: [S.m274, ...(c.u ? [S.opt] : []), S.days]
});

const lostFound: Page = (c) => ({
  name: '没工作时，先把天数停住', perk: '去哪问、怎么说，写好了',
  h: '先把天数停住，\n再慢慢找', sub: c.used ? `已经用了 ${c.used.used} 天，还剩 ${Math.max(0, c.used.left)} 天。${c.used.left <= 10 ? '今天就去问学校。' : ''}` : '累计不能超过 90 天。',
  items: [
    { key: 'what', t: '不一定要全职，也不一定要有工资', d: '每周满 20 小时、和专业有关，就不再数天数。没有工资的实习、志愿者也可以，只要不违反劳动法。延期 OPT 的人不行，必须有工资。' },
    { key: 'where', t: '可以去问的地方', ticks: [{ key: 'lab', t: '以前跟过的教授、实验室' }, { key: 'npo', t: '非营利机构', d: '做网站、做数据、做设计，都常常缺人。' }, { key: 'start', t: '同学的创业公司' }] },
    { key: 'mail', t: '答应了，要一封证明', d: '自己留着。以后有人问那段时间在做什么，拿得出来。', letter: { subject: 'Letter to confirm my position', text: `Hi {{hr}},

I am on F-1 Optional Practical Training (OPT) and need to keep a record of my position. Could you write a short letter on letterhead that states:

- My position ({{role}}) and main duties
- My start date ({{from}})
- That I work at least 20 hours per week
- Your name, title, and contact information${BYE}` } },
    { key: 'rep', t: '开始以后 10 天内，报告给学校', to: { label: '报告时怎么写', route: { name: 'do', id: 'change', key: 'report' } } },
    { key: 'say', t: '面试时问起工作许可，这样说', letter: { plain: true, text: sayWork(c) } },
    { key: 'out', t: '天数快用完了，先问学校', d: '转学、换身份、离开美国，都要在用完之前决定。', hot: true }
  ],
  from: [S.pm, S.days, ...(c.u ? [S.opt] : [])]
});

const lostCall: Page = (c) => ({
  name: '超过天数了，问学校', perk: '给学校的邮件写好了',
  h: '今天就写信，\n先弄清楚记录', sub: '学生记录现在是什么状态，决定了接下来能走哪条路。',
  items: [
    { key: 'mail', t: '发这封给国际学生办公室', letter: { ...ask('Urgent: unemployment days on OPT', `I am on post-completion OPT and I think I have gone over the allowed days of unemployment${c.used && c.used.left < 0 ? `. By my count it is ${c.used.used} days` : ''}.

Could you tell me:
1. Is my SEVIS record still active?
2. Is there any employment I still need to report?
3. What are my options, and by what date do I need to act?

I can come to the office or join a call at any time this week.`), ...(c.u ? { mailTo: 'isss@illinois.edu' } : {}) } },
    { key: 'job', t: '做过、没报告的工作，今天补上', d: '没报告的，会被当成没工作。每周满 20 小时、和专业有关的，没有工资也算。', to: { label: '报告时怎么写', route: { name: 'do', id: 'change', key: 'report' } } },
    { key: 'law', t: '再问一位移民律师', d: '学校能说清你的记录，但不能替你决定怎么办。' },
    { key: 'go', t: '留下还是离开，问清楚再定', hot: true }
  ],
  from: [S.days, S.pm, ...(c.u ? [S.opt] : [])]
});

// ---------- 我想接着读书 ----------

const studyNew: Page = (c) => ({
  name: '换成新项目的 I-20', perk: c.u && c.grad ? '三步，照着办' : '给学校的邮件写好了',
  h: '拿到录取，\n就去换 I-20', sub: `${c.day(plus(c.work && c.eadEnd ? c.eadEnd : c.end, 0, 60))}之前要办好。过了，学生记录就会关闭。`,
  items: [
    { key: 'docs', t: '先备齐', ticks: [{ key: 'admit', t: '录取信', d: '上面要有入学的学期。' }, { key: 'fund', t: '资金证明', d: '学校要求的话。' }] },
    c.u && c.grad ? { key: 'open', t: '在 iSTART 交 Change of Graduate Program', d: '一般最多 10 个工作日。', links: [ISTART] }
      : { key: 'mail', t: c.u ? '先问 ISSS 用哪张表' : '发这封给国际学生办公室', d: c.u ? '本科接着在本校读研的，ISSS 的页面没写用哪张表。' : undefined, letter: { ...ask('New I-20 for my next degree program', `I ${c.work || c.today > c.end ? `completed my program on ${en(c.end)}${c.work ? ', am now on post-completion OPT,' : ''}` : `will finish my current program on ${en(c.end)}`} and have been admitted to {{prog}} at {{school|the}}, starting {{begin}}. I want to stay in F-1 status.

Could you tell me:
1. Which form should I submit for the new I-20, and when?
2. Do you need a new financial document?
3. If I travel between the two programs, which I-20 do I use to come back?

I have attached my admission letter.`), ...(c.u ? { mailTo: 'isss@illinois.edu' } : {}) } },
    { key: 'gap', t: '新项目要在 5 个月内开学', d: '超过 5 个月，不能接着用现在的记录，要重新办一份全新的。', hot: true }
  ],
  from: c.u ? [S.forms, S.level] : [S.level]
});

const studyOut: Page = (c) => ({
  name: '转学：把记录转过去', perk: '给新学校的邮件写好了',
  h: '先问新学校\n要三样东西', sub: `${c.day(plus(c.work && c.eadEnd ? c.eadEnd : c.end, 0, 60))}之前、离开美国之前，要办好转出。`,
  items: [
    { key: 'mail', t: '发这封给新学校的国际学生办公室', letter: ask('Transferring my SEVIS record to your school', `I have been admitted to {{prog}}, starting {{begin}}. I am in F-1 status at {{school|the}} and will transfer my SEVIS record to you.

Could you send me:
1. Your SEVIS school code
2. Your transfer-in form, if you use one
3. The latest release date that works for your new I-20

I have attached my admission letter.`, '发之前，在名字下面加上你在新学校的申请号，他们好查。') },
    c.u ? { key: 'open', t: '在 iSTART 交 Transfer Out', d: '附上录取信和新学校的 SEVIS 代码。新学校有转入表的，也附上。', links: [ISTART] } : { key: 'open', t: '请现在的学校办转出', d: '带上录取信、新学校的 SEVIS 代码、转入表。' },
    { key: 'day', t: '选哪天转出', d: '一般选在这边的课结束之后、那边开学之前。到了那天，这边的学校就不能再给你出 I-20 了。' },
    { key: 'stop', t: '转出的前一天，是最后一个工作日', d: '校内的工作、CPT、OPT 都要停。', hot: true },
    { key: 'new', t: '转过去以后，向新学校要新的 I-20' }
  ],
  from: c.u ? [S.out, S.moveOut] : [S.moveOut]
});

const studyStop: Page = (c) => ({
  name: '告诉公司你要回去读书', perk: '给公司的邮件写好了',
  h: '跟公司说清楚\n最后一天', sub: '记录转走、或者新项目开始，OPT 就结束了，不能再上班。',
  items: [
    { key: 'mail', t: '发这封给公司', letter: { subject: 'My last working day', text: `Hi {{hr}},

I am going back to school full-time. My last working day at {{co}} will be {{last}}. My OPT work authorization ends after that, so I cannot work past this date.

I will finish my open work and write handover notes before then. Could you tell me what else you need from me, and confirm the address where my W-2 will be sent?${BYE}` } },
    { key: 'count', t: '从停工到开学，也在数失业天数', d: '别停得太早。', hot: true }
  ],
  from: c.u ? [S.out, S.moveOut] : [S.moveOut]
});

const studyReport: Page = () => ({
  name: '去新学校报到', perk: '四样，带齐',
  h: '开学 15 天内，\n去报到', sub: '报到了，转学才算办完。',
  items: [
    { key: 'docs', t: '带上', ticks: [{ key: 'pass', t: '护照，和签证页' }, { key: 'i20', t: '新学校的 I-20' }, { key: 'i94', t: 'I-94' }, { key: 'addr', t: '在那边的住址' }], links: [I94] },
    { key: 'full', t: '注册满全日制的学分' }
  ],
  from: [S.moveOut]
});

// ---------- 读研的申请 ----------

const TERM_EN = `${TERM.includes('春') ? 'Spring' : 'Fall'} ${TERM.slice(0, 4)}`;

const applyLetters: Page = (c) => {
  const xs = c.letters, first = xs[0], han = xs.filter((x) => x.han).length;
  return {
    name: '请老师写推荐信', perk: '给老师的邮件写好了',
    h: xs.length ? '给老师的信，\n学校和日子都填好了' : '请老师推荐，\n这样写', sub: first ? `最早的是 ${first.who}，${c.day(first.due)}截止。` : '最好提前四个星期问。',
    items: [
      { key: 'mail', t: '一位老师发一封', d: `附上简历和成绩单。老师答应了，再去填他的邮箱。${han ? `有 ${han} 个学校你写的是中文名，信里先空着：在“读研的申请”里改成英文名，这里就跟着变。` : ''}`, letter: { subject: 'Recommendation letter for my graduate school applications', text: `Dear {{prof}},

I took your course {{course}} and learned a lot from it. I am applying to graduate programs for ${TERM_EN} and would be very grateful if you could write me a recommendation letter.

${xs.length ? `These are the programs and their deadlines:\n\n${xs.map((x) => `- ${x.name}: ${en(x.due)}`).join('\n')}\n\n` : ''}Each school will send you an email with a link to upload the letter. I have attached my resume and transcript. If there is anything else that would help, I am happy to send it.

I understand if you do not have time. Could you let me know by the end of this week?${BYE}`, next: { label: '写给下一位老师', run: ['prof', 'course'] } } },
      { key: 'nudge', t: '截止前一周，提醒一句', letter: { plain: true, text: `Dear {{prof}}, a gentle reminder that the first deadline${first ? `, ${first.name}, is ${en(first.due)}` : ' is next week'}. Thank you again for your support! {{me}}` } },
      { key: 'thanks', t: '都交完了，说声谢谢', d: '有结果了也告诉老师一声。', letter: { plain: true, text: 'Dear {{prof}}, all of my applications are in. Thank you so much for writing for me. I will let you know how it goes. {{me}}' } }
    ],
    from: []
  };
};

const applyAsk: Page = () => ({
  name: '写信问招生办', perk: '给招生办的邮件写好了',
  h: '交了以后没消息，\n这样问', sub: '先自己看状态，再写信。过了学校说的出结果的日子，再问哪天出。',
  items: [
    { key: 'look', t: '先登录申请网站，看一眼状态', d: '写着 Incomplete 的，下面会列出缺哪一样。多半是推荐信，先去提醒老师。', to: { label: '提醒老师的那句', route: { name: 'do', id: 'apply', key: 'l' } } },
    { key: 'mail', t: '看不出来的，发这封', letter: { subject: 'Question about my application to {{prog}}', text: `Hello,

I have applied to {{prog}} for ${TERM_EN}. Could you tell me:

1. Is my application complete, or is anything still missing?
2. When do you expect to send decisions?

Thank you,
{{me}}`, note: '发之前，在名字下面加上你的申请号，他们好查。', next: { label: '再写给下一所', run: ['prog'] } } },
    { key: 'new', t: '有了新的好成绩，可以补一句', d: '期末成绩出来了、论文发了、拿到实习了。写一两句就好，别重寄整份材料。', letter: { plain: true, text: 'I would also like to share an update since I applied: {{update}}. I can send documents if they are helpful.' } }
  ],
  from: []
});

const applyReply: Page = (c) => ({
  name: '接受或者谢绝录取', perk: '三封邮件写好了',
  h: '录取了，\n回一封信', sub: '先在申请网站上点接受或者不去，再写信。看清楚回复的截止日。',
  items: [
    { key: 'yes', t: '去这所', d: '顺便问清楚 I-20 怎么办。押金交了再后悔，多半退不回来，想好了再交。', letter: { subject: 'Accepting my offer of admission', text: `Hello,

Thank you for offering me admission to {{prog}} for ${TERM_EN}. I am happy to accept, and I have done so in the application portal.

I am in the United States in F-1 status now. Could you tell me who I should contact about my new I-20, and what documents you need?

Thank you,
{{me}}`, note: '发之前，在名字下面加上你的申请号，他们好查。' } },
    { key: 'more', t: '还在等别的学校，想晚几天再回', letter: { subject: 'Question about my reply deadline', text: `Hello,

Thank you for offering me admission to {{prog}}. I am very interested in the program. I am still waiting for one more decision and want to choose carefully. Would it be possible to have one or two more weeks before I reply?

I understand if this is not possible.

Thank you,
{{me}}`, note: '发之前，在名字下面加上你的申请号，他们好查。' } },
    { key: 'no', t: '不去了，也回一封', d: '位子能早点给候补的人。', letter: { subject: 'Declining my offer of admission', text: `Hello,

Thank you for offering me admission to {{prog}}. After thinking about it carefully, I have decided to attend another program, so I have to decline your offer.

I appreciate the time you spent on my application.

Sincerely,
{{me}}`, next: { label: '再回绝一所', run: ['prog'] } } },
    { key: 'i20', t: '定下来以后，去换 I-20', to: { label: c.a.where === 'move' ? '转学怎么办' : '怎么换', route: { name: 'do', id: 'study', key: 'admit' } }, hot: true }
  ],
  from: []
});

// ---------- 平时会用到的：不属于哪一件事 ----------

const xSay: Page = (c) => ({
  name: '工作许可怎么跟公司说', perk: '能直接贴的一段话',
  h: '公司问起\n工作许可', sub: '投简历、面试都会问。如实说，说清楚，别让人以为很麻烦。',
  items: [
    { key: 'form', t: '网申表上的两个问题', rows: [
      c.work ? { q: 'Are you legally authorized to work in the United States?', a: 'Yes', why: '你有 EAD 卡' } : { q: 'Are you legally authorized to work in the United States?', a: 'Yes，再写明从哪天起', why: '毕业后有了 OPT，就能上班。问的是“现在能不能马上上班”的，照实写还不能' },
      { q: 'Will you now or in the future require sponsorship?', a: '想留下来工作的，选 Yes', why: '现在不用，但 OPT 用完以后要 H-1B。选了 No，之后再提会很被动' }
    ] },
    { key: 'say', t: '要你说明的，贴这一段', letter: { plain: true, text: sayWork(c) } },
    ...(c.p.stem ? [{ key: 'ev', t: '顺便问一句，公司有没有 E-Verify', d: '没有的话，24 个月的延期用不了。' }] : [])
  ],
  from: [S.pm, ...(c.u ? [c.p.stem ? S.stem : S.opt] : [])]
});

const xInvite: Page = (c) => ({
  name: '给爸妈的邀请信', perk: '信写好了，打印签名就行',
  h: '爸妈来看你，\n这封信你来写', sub: '他们去办 B-2 签证时带着。写清楚谁来、来几天、住哪里。',
  items: [
    { key: 'mail', t: '填好，打印，签名', d: '拍照发给爸妈，让他们在国内打印也行。', letter: { plain: true, text: `${en(c.today)}

To the Consular Officer:

I am writing to invite my parents, {{parents}}, to visit me in the United States from {{vfrom}} to {{vto}}. They will {{why}}.

${c.work ? 'I graduated from {{school|the}} and now work in the United States on F-1 Optional Practical Training (OPT) at {{co}}.' : 'I am a full-time F-1 student at {{school|the}}, studying {{major}}.'} During the visit they will stay {{stay}}. They will return to China on or before {{vto}}.

I have enclosed copies of my passport, visa, and Form I-20${c.work ? ', my EAD card, and a letter from my employer' : ', and proof of enrollment from my school'}.

Sincerely,
{{me}}` } },
    { key: 'docs', t: '一起给爸妈的', ticks: [
      { key: 'copy', t: '护照、签证、I-20 的复印件' },
      c.work ? { key: 'job', t: '在职证明，和 EAD 卡的复印件' } : { key: 'enr', t: '在读证明', d: c.u ? '在学校的教务系统里能下载。' : '问学校的教务处要。' }
    ] },
    { key: 'own', t: '爸妈自己的材料更要紧', d: '工作、存款、房产，用来说明他们会按时回国。邀请信只是帮忙说清楚。', hot: true }
  ],
  from: c.u ? [S.invite] : [{ name: '美国国务院 · 访客签证', url: 'https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html' }]
});

const xDrop: Page = (c) => {
  const need = c.u ? (c.grad ? 8 : 12) : 0;
  return {
    name: '想退一门课', perk: '给学校的邮件写好了',
    h: '先问学校，\n再退课', sub: '顺序反了，身份会出问题。',
    items: [
      { key: 'count', t: '算一算，退完还剩几个学分', d: need ? `你每学期至少要 ${need} 个学分。网课最多算一门。` : '问清楚学校对全日制的要求。很多学校本科是 12 个学分。' },
      { key: 'mail', t: '不够的，先发这封', letter: { ...ask('Question before I drop a course', `I am thinking about dropping a course this semester because {{reason}}. I would have {{credits}} credit hours left.

Could you tell me:
1. Would I still meet the full-time requirement?
2. If not, can I be approved for a reduced course load, and what do I need to submit?

I will not drop the course until I hear from you.`), ...(c.u ? { mailTo: 'isss@illinois.edu' } : {}) } },
      { key: 'ok', t: '学校批了，再去退', d: '生病、刚来不适应、最后一个学期，这几种情况才可能批。', hot: true },
      { key: 'talk', t: '退之前，也跟学业导师说一声', d: '有的课一年只开一次，退了可能影响毕业的日子。' }
    ],
    from: c.u ? [S.status, S.forms] : [S.move]
  };
};

const xScam: Page = (c) => ({
  name: '接到可疑的电话', perk: '怎么回、打给谁',
  h: '挂断，\n自己打回去', sub: '移民局、国税局、警察、使馆，都不会打电话来要钱、要验证码、叫你保密。',
  items: [
    { key: 'say', t: '不用解释，说这一句就挂', letter: { plain: true, say: true, text: 'I do not discuss this by phone. I will hang up and call the official number myself. Goodbye.' } },
    { key: 'call', t: '拿不准，打这几个电话问', rows: [
      ...(c.u ? [{ q: 'UIUC Police', a: '217-333-1216', why: '校警，24 小时', tel: '+12173331216' }, { q: 'ISSS', a: '217-333-1303', why: '国际学生办公室，上班时间', tel: '+12173331303' }] : [{ q: 'International student office', a: '学校官网上的号码', why: '别用对方给你的号码' }]),
      { q: 'Global Emergency Call Center for Consular Protection', a: '+86 10 12308', why: '外交部领事保护热线，说中文，24 小时', tel: '+861012308' }
    ] },
    { key: 'paid', t: '已经给了钱，马上打给银行', d: '越快越可能拦下来。再去报警，留一份报案记录。', hot: true },
    { key: 'home', t: '跟爸妈说好一个暗号', d: '有人冒充你去要钱的时候，他们问得出来。' }
  ],
  from: c.u ? [S.scam] : [{ name: '伊利诺伊大学 · 防诈骗', url: S.scam.url, any: true }]
});

// ---------- 全部 ----------

export const PAGES: Record<string, Page> = {
  'intern.letter': internLetter, 'intern.adv': internAdv, 'intern.cpt': internCpt, 'intern.i20': internI20, 'intern.day1': internDay1,
  'grad.asked': gradAsked, 'grad.i20': gradI20, 'grad.filed': gradFiled, 'grad.receipt': gradReceipt, 'grad.bio': gradReceipt, 'grad.approved': gradApproved, 'grad.card': gradCard,
  'stem.major': stemMajor, 'stem.ev': stemEv, 'stem.asked': stemAsked, 'stem.i20': stemI20, 'stem.filed': stemFiled, 'stem.approved': stemApproved, 'stem.card': stemCard,
  'trip.see': tripSee, 'trip.renew': tripRenew, 'trip.visa': tripVisa, 'trip.sig': tripSig, 'trip.pack': tripPack, 'trip.back': tripBack,
  'move.addr': moveAddr, 'move.uscis': moveUscis,
  'change.report': jobReport, 'change.report0': jobEnd, 'change.start': jobStart, 'lost.found': lostFound, 'lost.report': jobEnd, 'lost.call': lostCall,
  'study.admit': (c) => (c.a.where === 'move' ? studyOut(c) : studyNew(c)), 'study.new': studyNew, 'study.out': studyOut, 'study.stop': studyStop, 'study.report': studyReport,
  'apply.l': applyLetters, 'apply.ask': applyAsk, 'apply.reply': applyReply,
  'x.say': xSay, 'x.invite': xInvite, 'x.drop': xDrop, 'x.scam': xScam
};

/** “现成的邮件和表格”那一页怎么排：只放有信、有表、有现成话的。上班以后的人先看到 work 那一组 */
export const SHELF: { title: string; work?: boolean; ids: [EventId | 'x', string][] }[] = [
  { title: '平时', ids: [['x', 'say'], ['x', 'invite'], ['x', 'drop'], ['x', 'scam'], ['move', 'addr']] },
  { title: '实习，CPT', ids: [['intern', 'letter'], ['intern', 'adv'], ['intern', 'cpt']] },
  { title: '毕业，OPT', ids: [['grad', 'asked'], ['grad', 'filed'], ['grad', 'approved']] },
  { title: '上班以后', work: true, ids: [['change', 'report'], ['change', 'report0'], ['lost', 'found'], ['stem', 'ev'], ['stem', 'asked'], ['stem', 'filed'], ['stem', 'approved']] },
  { title: '回国，签证', ids: [['trip', 'sig'], ['trip', 'visa'], ['trip', 'renew'], ['trip', 'pack']] },
  { title: '读研，转学', ids: [['apply', 'l'], ['apply', 'ask'], ['apply', 'reply'], ['study', 'new'], ['study', 'out'], ['study', 'stop']] }
];
/** 工具页上先露出来的几份：在读的、上班的，常用的不一样 */
export const QUICK: Record<'study' | 'work', [EventId | 'x', string][]> = {
  study: [['x', 'invite'], ['x', 'say'], ['x', 'drop'], ['x', 'scam']],
  work: [['change', 'report'], ['x', 'invite'], ['x', 'say'], ['x', 'scam']]
};
/** 同一页有两个名字的，搜索里只出现一次 */
export const TWINS = ['grad.bio', 'study.admit', 'lost.report'];

/** 首页小路线上的“怎么办”去哪一页。没有的，还是去那一站的说明 */
export const SMALL_DO: Record<string, [EventId | 'x', string]> = {
  '2.i94': ['trip', 'back'],
  '4.adv': ['intern', 'adv'], '4.cpt': ['intern', 'cpt'], '4.i20': ['intern', 'i20'], '4.work': ['intern', 'day1'],
  '5.asked': ['grad', 'asked'], '5.i20': ['grad', 'i20'], '5.filed': ['grad', 'filed'], '5.receipt': ['grad', 'receipt'], '5.approved': ['grad', 'approved'], '5.card': ['grad', 'card'],
  '6.offer': ['lost', 'found'], '6.start': ['change', 'start'], '6.report': ['change', 'report'], '6.ext': ['stem', 'ev'],
  '7.i983': ['stem', 'asked'], '7.asked': ['stem', 'asked'], '7.i20': ['stem', 'i20'], '7.filed': ['stem', 'filed'], '7.approved': ['stem', 'approved'], '7.card': ['stem', 'card'],
  '9.new': ['study', 'new'], '9.out': ['study', 'out'], '9.newi20': ['study', 'out'], '9.report': ['study', 'report']
};
