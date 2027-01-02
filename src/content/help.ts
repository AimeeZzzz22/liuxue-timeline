// 爸妈那边的“我能帮上什么？”：点一件事，答一两句，哪天办、怎么办都排好。和孩子那边的“最近有什么事”是同一个办法，说的是爸妈能做的。
// 每条规则都在官方页面上看过；日子来自 content/term.ts。只用孩子愿意分享的那几样来算，没分享的不提。
import { addDays, daysBetween, fmtShortCN, toUTC } from '../lib/dates';
import { hm, partOf, type There } from '../lib/there';
import type { School } from './schools';
import { termOf, type Term } from './term';

export const HELP_ON = '2027-01-01';
export type HelpId = 'go' | 'fee' | 'visit' | 'lost' | 'scam' | 'grade' | 'home';
export type HelpAnswers = Record<string, string>;
export interface HelpCtx {
  step: number;
  today: string;
  school: School;
  term?: Term;
  /** 毕业日期：孩子分享了“截止日期和进度”才有 */
  end?: string;
  /** 孩子学校那边现在几点。没收录的学校没有 */
  there?: There;
  /** 学校这几天在不在上课 */
  off?: boolean;
}
export interface HelpQ { key: string; q: string; hint?: string; opts: [string, string][] }
export interface HelpStep {
  key: string;
  /** 有日子的才会进清单，也用来排先后；when 是写给人看的，不填就写日子 */
  date?: string;
  when?: string;
  /** 到了那天自己就发生的事（账单出来、到期、典礼），不用办，也就不用打勾 */
  info?: boolean;
  title: string;
  note?: string;
  /** 可以直接复制去发给孩子的一句话 */
  say?: string;
  call?: { label: string; tel: string };
  hot?: boolean;
}
export interface Call { name: string; show: string; tel: string; note: string }
export interface HelpOut {
  head: string;
  sub?: string;
  /** 先问他身边的人、照顺序打电话、照着念的英文：只有“联系不上”有 */
  calls?: Call[];
  english?: { text: string; cn: string };
  steps: HelpStep[];
  tip?: string;
  /** 来自哪里；没有的不写 */
  from?: string;
  links?: { name: string; url: string }[];
  /** 过了这天，清单里的这件自己拿掉 */
  till?: string;
}
interface Def { title: string; /** 有日子要记，能放进清单 */ keep?: boolean; hint: (c: HelpCtx) => string; show: (c: HelpCtx) => boolean; ask: (c: HelpCtx, a: HelpAnswers) => HelpQ[]; out: (c: HelpCtx, a: HelpAnswers) => HelpOut }

/** 还在学校里；毕业以后，学校的值班电话不一定管得到 */
const atSchool = (c: HelpCtx): boolean => (c.step >= 2 && c.step <= 5) || c.step === 9;
const working = (c: HelpCtx): boolean => c.step >= 6 && c.step <= 8;
const on = (d: string): string => fmtShortCN(d);
const before = (a: string, b: string): boolean => toUTC(a) < toUTC(b);

// ---------- 孩子要出发了 ----------
const go: Def = {
  title: '孩子要出发了', hint: () => '哪几样放随身包，最早哪天能进美国',
  show: (c) => c.step <= 2, ask: () => [],
  out: () => ({
    head: '四样放随身包，\n别放托运箱', sub: '入境的时候要当场拿出来看。',
    steps: [
      { key: 'bag', title: '护照、I-20、录取信、资金证明', note: '签证贴在护照里。I-20 要带原件，孩子自己签过字。', hot: true },
      { key: 'early', title: '最早开学前 30 天能进美国', note: 'I-20 第一页写着开学的日子。早于 30 天，会进不去，机票别订太早。' },
      { key: 'safe', title: '落地以后，先回一个字就行', note: '转机、入境、等行李，好几个小时没消息很正常。', say: '到了不用打电话，发个“到”就行，收拾好再说。' },
      { key: 'report', title: '到学校以后，要去报到', note: '去国际学生办公室登记，学生身份才算生效。这一步孩子自己办。' }
    ],
    from: '来自美国国土安全部的 Study in the States。'
  })
};

// ---------- 要交学费了 ----------
/** 分期每个月 20 日扣：今天起的下一个 20 日 */
const next20 = (d: string): string => (Number(d.slice(8)) <= 20 ? d.slice(0, 8) + '20' : addDays(d.slice(0, 8) + '28', 4).slice(0, 8) + '20');
const SAY_PAYER = '我想自己看学费账单，你在 UI-Pay 里把我加成 Authorized Payer 好吗？';
const PAY = { name: 'UIUC 学费办公室，分期付款', url: 'https://paymybill.illinois.edu/payments/paymentplan' };
const FX = '外汇额度来自国家外汇管理局，其他来自 UIUC 学费办公室官网。';
const fee: Def = {
  title: '要交学费了', keep: true, hint: (c) => `${on(c.term!.fee.due)}到期，从国内汇要提前`,
  show: (c) => !!c.term && !before(c.term.fee.due, c.today) && ((c.step >= 2 && c.step <= 4) || ((c.step === 5 || c.step === 9) && !!c.end && !before(c.end, c.term.fee.due))),
  ask: () => [{ key: 'how', q: '学费\n怎么交？', hint: '三种办法，日子不一样。', opts: [['我们从国内汇', 'cn'], ['想分几个月交', 'split'], ['孩子在美国自己交', 'us']] }],
  out(c, a) {
    const f = c.term!.fee, left = daysBetween(c.today, f.due), base = { till: addDays(f.due, 14), links: [PAY] }, bill: HelpStep = { key: 'bill', date: f.bill, info: true, title: '学费账单出来', note: '学校只发邮件给孩子，不寄纸质账单。' };
    const payer: HelpStep = { key: 'payer', date: c.today, when: '现在就能办', title: '让孩子把您加成“授权付款人”', note: '加好以后，您能自己登录看账单、自己付，不用每次找他要截图。', say: SAY_PAYER };
    const due: HelpStep = { key: 'due', date: f.due, info: true, title: '学费到期', note: '没交清会有滞纳金。欠 1,500 美元以上，孩子会被锁住，不能选课。' };
    const tip = '有人说“从我这儿交能打折”，是诈骗。只从学校自己的付款页面进去。', early = !before(f.bill, c.today);
    if (a.how === 'split') {
      const s = f.split, full = !before(s.by, c.today);
      return {
        head: full ? `${on(s.by)}之前登记，\n分 ${s.months} 个月交` : `现在还能登记，\n最晚 ${on(s.last)}`, sub: `学校自己的分期，每学期收 ${s.fee} 美元登记费。分期的时候不算滞纳金。${full ? '' : '登记得越晚，分的月数越少。'}`, ...base,
        steps: [
          { key: 'split', date: full ? s.by : c.today, when: full ? undefined : '现在就办', title: '让孩子在 UI-Pay 里登记分期', note: full ? `晚于这天也能登记，但分的月数会变少，最晚 ${on(s.last)}。` : '今天就登记，别再拖。', say: `学费我们想分几个月交。你去 UI-Pay 里登记 Payment Plan${full ? `，${on(s.by)}之前登记能分 ${s.months} 个月` : ''}。`, hot: true },
          { key: 'each', date: full ? addDays(s.by, 1) : next20(c.today), when: '每个月 20 日', info: true, title: '从孩子的美国账户自动扣', note: '只能扣美国的银行账户或信用卡，信用卡另收手续费。您从国内汇给他，要赶在 20 日之前到账。' },
          { key: 'short', when: '钱不够的时候', title: '先跟学校说，别等扣款失败', note: `扣款失败一次，收 ${s.back} 美元。` }
        ], tip
      };
    }
    if (a.how === 'us') return {
      head: '您不用办手续，\n记住一个日子', sub: `${on(f.due)}到期，孩子在网上付。`, ...base,
      steps: [{ ...payer, note: '想自己也能看账单，让他把您加进去。' }, ...(early ? [bill] : []), { ...due, hot: true }], tip
    };
    if (before(f.wire, c.today)) return {
      head: '从国内汇，\n可能来不及了', sub: `离到期只有 ${left} 天。学校要求国际汇款至少提前 10 个工作日。`, ...base,
      steps: [
        { key: 'us', date: c.today, when: '先试这个', title: '孩子美国账户里有钱，先从那边付', note: '您再汇给他，就不赶时间了。', hot: true },
        { key: 'plan', date: f.split.last, title: '或者让他登记分期', note: `${on(f.split.last)}之前都能登记，分期的时候不算滞纳金。`, say: '学费来不及汇了，你先去 UI-Pay 里登记 Payment Plan。' },
        { key: 'call', when: '都不行', title: '让孩子去问学费办公室', note: '晚几天怎么算，当面问最清楚。', call: { label: '学费办公室 +1 217-333-2180', tel: '+12173332180' } }
      ], tip
    };
    const near = f.holiday && before(c.today, f.holiday.date) ? f.holiday : undefined;
    return {
      head: `${on(f.wire)}之前，\n从国内汇出`, sub: `${on(f.due)}到期。学校要求国际汇款至少提前 10 个工作日。${near ? `中间隔着${near.name}，银行放假，${near.name}前办完最稳。` : ''}`, ...base,
      steps: [
        payer, ...(early ? [bill] : []),
        { key: 'fx', ...(before(c.today, addDays(f.wire, -12)) ? { date: addDays(f.wire, -12), when: `${Number(addDays(f.wire, -12).slice(5, 7))} 月底前` } : { date: c.today, when: '现在就办' }), title: '准备好外汇', note: '每人每年有 5 万美元的便利额度，每年 1 月 1 日重新算。超过的部分，拿学费账单去银行办，不要借别人的额度。' },
        { key: 'wire', date: f.wire, title: '最晚这天汇出', note: '从学校的付款页面进去，选 Flywire、PayMyTuition 或 CIBC 里的一家。', hot: true }, due
      ], tip, from: FX
    };
  }
};

// ---------- 想去看孩子 ----------
const visit: Def = {
  title: '想去看孩子', keep: true, hint: () => '美国签证、邀请信、哪几天去合适',
  show: (c) => c.step >= 2,
  ask: (c) => [
    ...(c.term?.commence && before(c.today, c.term.commence) && [3, 4, 5, 9].includes(c.step) ? [{ key: 'why', q: '这次去\n做什么？', opts: [['参加毕业典礼', 'grad'], ['平时去看看他', 'see']] as [string, string][] }] : []),
    { key: 'visa', q: '您有\n美国签证吗？', hint: '看护照上贴的那一页，过没过期。', opts: [['没有，或者过期了', 'no'], ['有，还没过期', 'yes']] }
  ],
  out(c, a) {
    const t = c.term, big = t?.commence;
    // 离典礼不到一个月、又还没有签证：说实话，多半赶不上
    const tight = a.why === 'grad' && a.visa === 'no' && !!big && daysBetween(c.today, big) < 30, grad = a.why === 'grad' && !tight, day: HelpStep[] = grad && big ? [{ key: 'day', date: big, info: true, title: '毕业典礼' }] : [];
    const base = { till: grad && big ? addDays(big, 7) : addDays(c.today, 300) };
    const avoid = t && before(c.today, t.finals[1]) ? `${on(t.finals[0])}到 ${on(t.finals[1])}是期末考试，避开这几天。` : '', when = grad && big ? `${on(big)}是毕业典礼。` : avoid;
    const far = (n: number): string => (grad && big && before(big, addDays(c.today, n)) ? big : addDays(c.today, n));
    const stay: HelpStep = { key: 'ticket', date: far(60), when: a.visa === 'no' ? '拿到签证以后' : '定了日子以后', title: '订机票和住处', note: c.school.covered && atSchool(c) ? (grad ? '学校在一座小城里，典礼前后住处紧张，能取消的先订上。' : '学校在一座小城里，从芝加哥过去还要坐两个多小时的车。') : '先订能取消的。' };
    const cover: HelpStep = { key: 'cover', date: far(75), when: '出发前', title: '买一份旅行医疗保险', note: '美国看病很贵，孩子的学校保险不包括您。' };
    const proof = working(c) ? '在职证明，和 EAD 工卡的复印件' : '一份在读证明，在学校教务处（Registrar）的网站上申请';
    if (a.visa === 'no') return {
      head: tight ? '典礼前，\n多半赶不上了' : '先办 B-2 签证，\n越早越好', sub: tight ? `离 ${on(big!)}只有 ${daysBetween(c.today, big!)} 天，签证面谈还要排队。想之后去看他，也是办 B-2，现在就能开始。` : `${when}面谈要排多久，每个城市不一样，先去查。`, ...base,
      steps: [
        { key: 'letter', date: c.today, when: '现在就能办', title: '请孩子准备两样东西', note: `一封英文邀请信，写明您是谁、来几天；${proof}。`, say: `${grad ? '我们想来参加你的毕业典礼。' : '我们想去看看你。'}帮我们准备两样：一封英文邀请信，还有${working(c) ? '你的在职证明和 EAD 卡复印件' : '学校的在读证明'}。` },
        { key: 'ds', date: addDays(c.today, 7), when: '这两周', title: '填 DS-160，交 185 美元，约面谈', note: '在美国驻华使领馆的官网上办，几个城市都看看，哪里快去哪里。另外有一项 250 美元的新费用，收没收以官网为准。', hot: true },
        { key: 'talk', date: far(45), when: '面谈那天', title: '带上邀请信和证明', note: '也带您自己的工作、存款、房产材料，说明您会按时回国。' }, stay, cover, ...day
      ], tip: 'B-2 只能探亲、旅游，不能上课，也不好换成别的身份。', from: '签证费来自美国国务院的收费表。', links: c.school.id === 'uiuc' ? [{ name: 'UIUC 国际学生办公室，邀请家人来访', url: 'https://isss.illinois.edu/students/f1j1-travel/inviting-tourists/' }] : undefined
    };
    return {
      head: '签证有了，\n再查两样', sub: when, ...base,
      steps: [
        { key: 'pass', date: c.today, when: '现在就能查', title: '护照还有没有半年以上', note: '不到半年，先换护照。旧护照上的签证没过期，新旧两本一起带。' },
        { key: 'evus', date: far(40), when: '订票以后', title: '十年签证，要登记 EVUS', note: '在美国海关的官网 evus.gov 上填，一次 30 美元左右，管两年。没登记，拿不到登机牌。一年的签证不用登记。', hot: true }, stay, cover, ...day
      ], from: 'EVUS 的规则来自美国海关和边境保护局。费用会变，以官网为准。'
    };
  }
};

// ---------- 联系不上孩子 ----------
/** 学校 1 月 1 日放假，1 月 18 日是马丁·路德·金纪念日，也不上班 */
const SHUT = ['2027-01-01', '2027-01-18', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-11-26'];
export const officeOpen = (t: There): boolean => { const w = new Date(toUTC(t.day)).getUTCDay(); return w > 0 && w < 6 && t.h >= 8.5 && t.h < 17 && !SHUT.includes(t.day); };
const CN: Call = { name: '外交部领事保护热线', show: '12308', tel: '12308', note: '24 小时，说中文' };
const nowSay = (c: HelpCtx): string => (c.there ? `学校那边现在是${partOf(c.there.h)} ${hm(c.there.h)}，${c.there.h < 8 ? '多半在睡觉。' : c.there.h < 18 ? '白天，可能在外面。' : c.there.h < 23 ? '还没睡。' : '快睡了。'}` : '');
const lost: Def = {
  title: '联系不上孩子', hint: () => '先看什么，再打给谁',
  show: (c) => c.step >= 2,
  ask: (c) => [{ key: 'long', q: '多久\n没消息了？', hint: nowSay(c), opts: [['不到一天', 'day'], ['一两天了', 'two'], ['更久，或者很反常', 'long']] }],
  out(c, a) {
    const t = c.term, exam = !!t && !before(c.today, addDays(t.finals[0], -3)) && !before(t.finals[1], c.today);
    if (a.long === 'day') return {
      head: '先等一等', sub: `${nowSay(c)}手机没电、在路上、在睡觉，是最常见的原因。`,
      steps: [
        { key: 'one', title: '发一句不用解释的话', note: '不问“怎么不回”，他看到就能回一个字。', say: '不用回长的，回个 1 就行。' },
        ...(exam ? [{ key: 'exam', title: '这几天是期末考试', note: `考到 ${on(t!.finals[1])}，手机常常是关着的。` }] : c.off && atSchool(c) ? [{ key: 'off', title: '学校在放假', note: '很多人在飞机上、在路上，或者和朋友出去玩了。' }] : []),
        { key: 'next', title: '明天这个时候还没消息', note: '回到这里，点“一两天了”，有能打的电话。' }
      ]
    };
    const near: HelpStep = { key: 'near', title: '先问他身边的人', note: `${working(c) ? '室友、同事' : '室友、同学'}、女朋友或男朋友。平时留一个号码，急的时候最快。` };
    const tip = '同时有人来要钱？先别汇，多半是诈骗：骗子会让孩子“保密”，不许联系家里。';
    if (c.school.covered && c.school.id === 'uiuc' && atSchool(c)) {
      const open = !!c.there && officeOpen(c.there);
      const care: Call = { name: '学生关怀中心 CARE Center', show: '+1 217-333-0050', tel: '+12173330050', note: open ? '现在有人接' : '上班时间才有人：那边周一到周五，早上 8 点半到下午 5 点' };
      const dean: Call = { name: '值班院长 Emergency Dean', show: '+1 217-649-4129', tel: '+12176494129', note: '学校下班以后，专门接急事' };
      const police: Call = { name: '校警', show: '+1 217-333-1216', tel: '+12173331216', note: '24 小时。上面打不通就打这个，他们能找到值班院长。从国内打不了 911' };
      return {
        head: '照这个顺序打', sub: `${nowSay(c)}${open ? '学校在上班。' : '学校下班了，先打值班院长。'}`, steps: [near], calls: [open ? care : dean, police, CN, ...(open ? [] : [care])],
        english: { text: "My child is a student at UIUC. I can't reach them. Please help me check if they are safe.", cn: '我的孩子是 UIUC 的学生，我联系不上他，请帮我确认他是否安全。' }, tip,
        from: '领事保护热线来自中国驻美使馆官网，其他来自学校官网。', links: [{ name: 'UIUC 学生处，紧急情况', url: 'https://odos.illinois.edu/community-of-care/emergency-dean' }]
      };
    }
    return {
      head: '照这个顺序来', sub: nowSay(c),
      steps: [near, { key: 'local', title: '打给他住的那座城市的警察局', note: `不是 911，从国内打不通。在网上搜“城市的英文名 + police non-emergency”，就有号码。${working(c) ? '孩子毕业以后，学校的值班电话不一定管得到。' : '学校自己也有校警：搜“学校的英文名 + campus police”。'}` }],
      calls: [CN], english: { text: "My child lives in your city. I can't reach them. Could you please do a welfare check? I can give you the address.", cn: '我的孩子住在你们城市，我联系不上他。能请你们上门看一下他是否安全吗？我可以提供地址。' }, tip,
      from: '领事保护热线来自中国驻美使馆官网。'
    };
  }
};

// ---------- 有人来要钱 ----------
const scam: Def = {
  title: '有人来要钱', hint: () => '先别汇，照着核实', show: () => true, ask: () => [],
  out: (c) => ({
    head: '先别汇。\n先打给孩子本人', sub: '不管对方说得多急，先做完下面几样。',
    steps: [
      { key: 'hang', title: '挂断，自己拨孩子的号码', note: '不要回拨对方的号码，来电显示可以造假。', hot: true },
      { key: 'ask', title: '问一件只有家里人知道的事', note: '比如小时候的外号。答不上来，就是骗子。声音像也不能信。' },
      ...(c.school.id === 'uiuc' && atSchool(c) ? [{ key: 'police', title: '找不到孩子，打校警', note: '说联系不上孩子，请他们去看一眼。', call: { label: '校警 +1 217-333-1216', tel: '+12173331216' } }] : [{ key: 'police', title: '找不到孩子，去“联系不上孩子”那一页', note: '那里有能打的电话，和照着念的英文。' }]),
      { key: 'who', title: '使馆、警察、移民局，都不会打电话来要钱', note: '12308 一般只接电话，不主动打。说孩子“涉案”、要您保密的，是骗子。' },
      { key: 'paid', title: '已经汇了', note: '马上打 110，再打给银行，越快越可能追回来。', call: { label: '打 110', tel: '110' } }
    ], from: '来自中国驻美使馆的防诈骗提醒。', links: c.school.id === 'uiuc' ? [{ name: 'UIUC 国际学生办公室，防诈骗', url: 'https://isss.illinois.edu/resources/scam-safety/' }] : undefined
  })
};

// ---------- 想看孩子的成绩 ----------
const grade: Def = {
  title: '想看孩子的成绩', hint: () => '学校不会告诉您，要孩子愿意才行', show: atSchool, ask: () => [],
  out(c) {
    const t = c.term, last = t?.days[t.days.length - 1].date, u = c.school.id === 'uiuc';
    return {
      head: '成绩归孩子自己管，\n学校不能告诉您', sub: '一上大学就是这样，没满 18 岁也一样。这是美国的法律。',
      steps: [
        { key: 'ask', title: '最好的办法，是直接问他', note: '问课，比问分数好开口。', say: '这学期最喜欢哪门课？有没有特别难的？' },
        u ? { key: 'proxy', title: '孩子愿意的话，可以给您开权限', note: '学校的 Self-Service 里有个 Proxy Access：他填上您的名字和邮箱，选好给您看什么，您就能自己登录看选课和期末成绩。开不开、开哪些，孩子说了算。' } : { key: 'proxy', title: '孩子愿意的话，可以给您开权限', note: '很多学校的系统里能给家长开一个只看的账号，名字常常叫 Proxy 或 Guest Access。开不开，孩子说了算。' },
        ...(last && !before(last, c.today) ? [{ key: 'out', when: on(addDays(last, 1)), title: '这学期的期末成绩，这天能查了' }] : []),
        { key: 'w', title: '看到 W，先别慌', note: 'W 是中途退了这门课，不是不及格。' }
      ], from: u ? undefined : '来自美国教育部对 FERPA 的说明。', links: u ? [{ name: 'UIUC 教务处，成绩和 FERPA', url: 'https://www.registrar.illinois.edu/ferpa-release/' }] : undefined
    };
  }
};

// ---------- 孩子要回国一趟 ----------
const home: Def = {
  title: '孩子要回国一趟', hint: () => '哪些要提醒，哪些不用', show: (c) => c.step >= 3, ask: () => [],
  out(c) {
    const w = working(c), months = w ? '半年' : '一年';
    return {
      head: w ? '先问一句：\n现在有工作吗？' : '提醒三样就够', sub: w ? 'OPT 期间没有工作的时候出境，回来可能会遇到困难。' : '别的他自己会办。',
      steps: [
        ...(c.step === 5 ? [{ key: 'opt', title: 'OPT 还在审批的话，先问学校再订票', note: '补材料的通知和工卡，只寄到美国的地址。走了没人收，会耽误。', hot: true }] : []),
        ...(w ? [{ key: 'job', title: '有工作，再订票', note: '回来的时候要带 EAD 工卡，和公司开的在职证明或 offer 信。', hot: true }] : []),
        { key: 'sign', title: '旅行签字过没过期', note: `I-20 第 2 页有学校签的字，${w ? 'OPT 期间' : '在读期间'}管${months}。过期了，要在出发前请学校重新签。`, say: '机票订好之前，先看一眼 I-20 上的旅行签字过没过期。', hot: !w && c.step !== 5 },
        { key: 'visa', title: '签证过没过期', note: '过期了也能回国，但要在国内重新办好签证才能回美国，时间要留够。' },
        { key: 'bag', title: 'I-20 和护照放随身包', note: '别放托运箱，入境时要看。' }
      ], from: '来自美国国土安全部和学校的国际学生办公室。'
    };
  }
};

export const HELP: Record<HelpId, Def> = { go, fee, visit, lost, scam, grade, home };
const ORDER: HelpId[] = ['go', 'fee', 'visit', 'lost', 'scam', 'grade', 'home'];
export const helpList = (c: HelpCtx): HelpId[] => ORDER.filter((id) => HELP[id].show(c));

export function helpCtx(p: { current: number; school: School; today: string; end?: string; there?: There; off?: boolean }): HelpCtx {
  const { current, ...rest } = p;
  return { ...rest, step: current, term: termOf(p.school.id, p.today) };
}

/** 离得最近的一件：大卡片放在列表上面。放进清单以后就不再催 */
export interface Hot { id: HelpId; /** 说过“不用我管”，这一次就不再提 */ tag: string; /** 两个星期之内就要办：这张卡挪到首页最上面 */ soon: boolean; kick: string; title: string; lines: string[]; go: string }
export function hotOf(c: HelpCtx, off: (id: HelpId, tag: string) => boolean): Hot | null {
  const t = c.term;
  if (!t) return null;
  if (HELP.fee.show(c) && !off('fee', `fee.${t.id}`)) {
    const f = t.fee, n = daysBetween(c.today, f.wire), gap = f.holiday && before(c.today, f.holiday.date) ? `，中间隔着${f.holiday.name}` : '';
    return { id: 'fee', tag: `fee.${t.id}`, soon: n <= 14, kick: n > 14 ? '离得最近的一件' : n >= 0 ? '这几天就要办' : '快到期了', title: `${t.name.replace(/^\d+ 年|学期$/g, '')}学费，${on(f.due)}到期`, lines: n >= 0 ? [`从国内汇，最晚 ${on(f.wire)}汇出。`, n === 0 ? '就是今天。' : `还有 ${n} 天${gap}。`] : ['从国内汇可能来不及了，还有别的办法。'], go: '看怎么交' };
  }
  // 孩子分享了毕业日期、而且就在这次典礼前后毕业的，才提毕业典礼
  if (t.commence && c.end && Math.abs(daysBetween(c.end, t.commence)) <= 45 && daysBetween(c.today, t.commence) > 14 && !off('visit', `visit.${t.id}`) && HELP.visit.show(c))
    return { id: 'visit', tag: `visit.${t.id}`, soon: false, kick: '可以早点准备的一件', title: `${on(t.commence)}，孩子的毕业典礼`, lines: [`还有 ${daysBetween(c.today, t.commence)} 天。想来的话，签证现在就能开始办。`], go: '看要办什么' };
  return null;
}
