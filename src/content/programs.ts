// 学校项目库：选了项目，截止日和要求就有，不用自己抄。
// 只收在学校官网上亲眼看到的，每一条带网址和核对日期。页面上没写、或者没核到的，就不写这一项（界面上写“看官网”），不猜。
// 读者是已经在美国读书的 F-1 学生：学校分国际生和本地生、分人在美国和在国外的，due 写的是“人在美国的国际生”那一天。
// 学校会改日期。改了这里，选过这个项目的人会看到“学校改了日期”，计划也跟着变。

export type Field = 'cs' | 'ds' | 'eng' | 'info' | 'math' | 'econ' | 'bio';
export const FIELDS: [Field, string][] = [['cs', '计算机'], ['ds', '数据和 AI'], ['eng', '工程'], ['info', '信息'], ['math', '统计'], ['econ', '经济'], ['bio', '生物']];

export interface Result {
  /** 后面接“出结果”念得通：3 月到 5 月、2 月中下旬起陆续 */
  text: string;
  /** 从这天起可能有结果 */
  from?: string;
  /** 最晚哪天 */
  to?: string;
  /** 滚动录取：交了以后随时可能出，按交的那天往后算 */
  roll?: boolean;
}

export interface Program {
  /** 最后三位是哪一届入学（f27 是 2027 年秋季）。换到下一届时用新的编号，不改旧的，已经交过的人不受影响 */
  id: string;
  /** 短名，列表里最显眼的字 */
  school: string;
  name: string;
  /** 更短的叫法：同一所学校选了两个时，计划里靠它分开 */
  abbr: string;
  /** 官网上的全称，方便对照 */
  full: string;
  fields: Field[];
  /** 最后截止：人在美国的国际生按这天 */
  due: string;
  dueNote?: string;
  tz?: string;
  /** 更早的一个日子：赶在这天之前交更好 */
  early?: { date: string; why: string };
  /** 推荐信几封。0 是不用；opt 是可交可不交；不填是没核到 */
  letters?: number | 'opt';
  lettersNote?: string;
  gre?: 'yes' | 'opt' | 'no';
  /** 托福、雅思。free 为 true：官网写明，英语授课读完学位的可以不交 */
  english?: { free?: boolean; text: string };
  /** 国际生的申请费，美元 */
  fee?: number;
  /** 推荐信、成绩单、简历之外，还要单独准备的 */
  extra?: string[];
  /** 学校自己写的，大概什么时候出结果。没看到学校写的，不填；网上同学报的日子不算 */
  result?: Result;
  note?: string;
  sources: { name: string; url: string }[];
  /** 哪天在官网核对的 */
  on: string;
}

const SIEBEL = 'https://siebelschool.illinois.edu/';
const D = '2026-12-31';
const BU = { name: 'BU 文理学院 · 硕士申请', url: 'https://www.bu.edu/cas/admissions/ma-ms/apply/' };
const BU_FAQ = { name: 'BU 文理学院 · 常见问题', url: 'https://www.bu.edu/cas/admissions/ma-ms/frequently-asked-questions/' };
const BU_CS = { name: 'BU 计算机系 · 硕士常见问题', url: 'https://bu.edu/cs/masters/program/faq' };
const DUKE = { name: 'Duke 工程学院 · 申请日期', url: 'https://masters.pratt.duke.edu/apply/deadlines/' };
const PRIORITY = '这天之前交的，保证会审';
const ROOM = '优先截止日之后交的，看还有没有名额。';

export const TERM = '2027 年秋季';

/** 图上那条线和录取时那张票的颜色。按学校公开的品牌色取的近似值，没有用任何学校的标志。ink 画线，base 是票面，on 是票面上的字 */
export interface Colors { ink: string; base: string; on: string; /** 图上放不下全名的，用大家平时叫的短名 */ tag?: string }
const WHITE = '#FFFFFF', DARK = '#1A1A1A';
export const COLORS: Record<string, Colors> = {
  UIUC: { ink: '#13294B', base: '#FF5F05', on: DARK },
  'UC Irvine': { ink: '#0064A4', base: '#0064A4', on: WHITE },
  USC: { ink: '#990000', base: '#990000', on: WHITE },
  UMich: { ink: '#00274C', base: '#FFCB05', on: DARK },
  Northwestern: { ink: '#4E2A84', base: '#4E2A84', on: WHITE },
  UChicago: { ink: '#800000', base: '#800000', on: WHITE },
  Duke: { ink: '#00539B', base: '#00539B', on: WHITE },
  'Boston University': { ink: '#B80000', base: '#B80000', on: WHITE, tag: 'BU' },
  Northeastern: { ink: '#A6192E', base: '#A6192E', on: WHITE }
};
/** 自己加的学校，用 app 现在的主色 */
export const PLAIN: Colors = { ink: 'var(--primary)', base: 'var(--primary)', on: WHITE };

export const PROGRAMS: Program[] = [
  {
    id: 'uiuc-mcs-f27', school: 'UIUC', name: 'MCS 计算机', abbr: 'MCS', full: 'Master of Computer Science', fields: ['cs'],
    due: '2027-05-01', tz: '美国中部时间', early: { date: '2027-03-15', why: '学校强烈建议国际生在这天之前交' },
    letters: 0, gre: 'no', english: { text: '国际生要交。能不能免，看研究生院的规定' }, extra: ['相关的课程和工作经历（代替推荐信）'], result: { text: '最晚 6 月 30 日', to: '2027-06-30' },
    note: '申请费也要在截止前交上，晚了不收。Urbana 和 Chicago 两个校区，日子一样。',
    sources: [{ name: 'Siebel School · 申请截止日', url: SIEBEL + 'admissions/graduate/application-deadlines' }, { name: 'Siebel School · MCS 申请说明', url: SIEBEL + 'academics/graduate/professional-mcs/app-info' }], on: D
  },
  {
    id: 'uiuc-bioinfo-f27', school: 'UIUC', name: '生物信息 MS', abbr: '生物信息', full: 'M.S. in Bioinformatics', fields: ['bio', 'cs'],
    due: '2027-01-15', tz: '美国中部时间', letters: 3, gre: 'no', english: { text: '国际生要交。能不能免，看研究生院的规定' }, result: { text: '最晚 3 月 15 日', to: '2027-03-15' },
    sources: [{ name: 'Siebel School · 申请截止日', url: SIEBEL + 'admissions/graduate/application-deadlines' }, { name: 'Siebel School · 材料清单', url: SIEBEL + 'admissions/graduate/application-checklist' }], on: D
  },
  {
    id: 'uci-mcs-f27', school: 'UC Irvine', name: 'MCS 计算机', abbr: 'MCS', full: 'Master of Computer Science', fields: ['cs'],
    due: '2027-01-15', dueNote: '这是国际生的截止日，美国本地学生是 2 月 15 日。', letters: 3, lettersNote: '建议至少两封来自老师',
    gre: 'opt', english: { text: '国际生要交。能不能免，看研究生院的规定' }, fee: 155, extra: ['两篇文书（申请陈述、个人经历）'],
    sources: [{ name: 'UC Irvine MCS · 怎么申请', url: 'https://mcs.ics.uci.edu/how-to-apply/' }], on: D
  },
  {
    id: 'uci-mds-f27', school: 'UC Irvine', name: 'MDS 数据科学', abbr: 'MDS', full: 'Master of Data Science', fields: ['ds'],
    due: '2027-01-15', dueNote: '这是国际生的截止日，美国本地学生是 3 月 15 日。', letters: 3,
    gre: 'no', english: { free: true, text: '本科学校只用英语授课的，可以不交' }, extra: ['计算机、数学、统计课的清单', '两篇文书（申请陈述、个人经历）'],
    sources: [{ name: 'UC Irvine MDS · 怎么申请', url: 'https://mds.ics.uci.edu/admissions/' }], on: D
  },
  {
    id: 'usc-cs-f27', school: 'USC', name: '计算机 MS', abbr: 'CS', full: 'M.S. in Computer Science', fields: ['cs'],
    due: '2027-01-15', tz: '美国太平洋时间', gre: 'no', fee: 120, result: { text: '1 月到 6 月之间', from: '2027-01-01', to: '2027-06-30' },
    note: '早交晚交，不影响哪天出结果。一次申请费可以报两个项目。奖学金那一轮 12 月 15 日已经截止。',
    sources: [{ name: 'USC Viterbi · 申请截止日', url: 'https://viterbigradadmission.usc.edu/programs/masters/apply/' }, { name: 'USC Viterbi · 常见问题', url: 'https://viterbigradadmission.usc.edu/faq/' }], on: D
  },
  {
    id: 'umich-msi-f27', school: 'UMich', name: 'MSI 信息', abbr: 'MSI', full: 'Master of Science in Information', fields: ['info'],
    due: '2027-01-15', dueNote: '这是国际生的截止日。已经在密歇根大学读书的，是 3 月 1 日。', letters: 3, gre: 'no',
    english: { free: true, text: '整个学位都是英语授课的，可以不交' }, fee: 90, extra: ['250 词以内的短文', '1 到 2 页的个人陈述'],
    result: { text: '2 月中下旬起陆续', from: '2027-02-15' }, note: '奖学金 3 月起陆续通知。',
    sources: [{ name: 'UMich 信息学院 · 怎么申请', url: 'https://si.umich.edu/programs/master-science-information/how-do-i-apply-master-science-information' }, { name: 'UMich 信息学院 · 常见问题', url: 'https://si.umich.edu/programs/master-science-information/frequently-asked-questions-master-science-information-program' }], on: D
  },
  {
    id: 'nu-mlds-f27', school: 'Northwestern', name: '机器学习与数据科学 MS', abbr: 'MLDS', full: 'M.S. in Machine Learning and Data Science', fields: ['ds'],
    due: '2027-01-15', tz: '美国中部时间', letters: 2, lettersNote: '学校建议交 3 封', english: { text: '一部分国际生要交，看官网的说明' },
    extra: ['个人陈述', 'GitHub 或作品的链接'], result: { text: '3 月到 5 月', from: '2027-03-01', to: '2027-05-31' }, note: '视频可交可不交。',
    sources: [{ name: 'Northwestern MLDS · 申请', url: 'https://www.mccormick.northwestern.edu/machine-learning-data-science/admissions/' }], on: D
  },
  {
    id: 'uchicago-ads-f27', school: 'UChicago', name: '应用数据科学 MS', abbr: '应用数据科学', full: 'M.S. in Applied Data Science', fields: ['ds'],
    due: '2027-01-26', dueNote: '需要学校发 I-20 的国际生，按这天。', letters: 2, lettersNote: '建议至少一封来自实习或工作的上级', gre: 'no',
    english: { text: '托福 102 分（新版 5 分）或雅思 7 分。能不能免，看官网的规定' }, fee: 90,
    extra: ['一段一分半左右的视频', '编程补充材料，R 或 Python，两页以内', '700 词以内的陈述'], note: '招满了会提前关。',
    result: { text: '截止后 1 到 2 个月', from: '2027-02-26', to: '2027-03-26' },
    sources: [{ name: 'UChicago 应用数据科学 · 怎么申请', url: 'https://datascience.uchicago.edu/education/masters-programs/ms-in-applied-data-science/how-to-apply/' }, { name: 'UChicago 应用数据科学 · 常见问题', url: 'https://datascience.uchicago.edu/education/masters-programs/ms-in-applied-data-science/faqs/' }], on: D
  },
  {
    id: 'duke-bme-f27', school: 'Duke', name: '生物医学工程 MS', abbr: 'BME', full: 'M.S. in Biomedical Engineering', fields: ['bio', 'eng'],
    due: '2027-02-01', note: ROOM + '这一轮的优先日已经过了。', sources: [DUKE], on: D
  },
  {
    id: 'duke-ece-f27', school: 'Duke', name: '电子与计算机工程 MS', abbr: 'ECE', full: 'M.S. in Electrical and Computer Engineering', fields: ['eng', 'cs'],
    due: '2027-02-25', early: { date: '2027-01-16', why: PRIORITY }, note: ROOM, sources: [DUKE], on: D
  },
  {
    id: 'duke-cee-f27', school: 'Duke', name: '土木与环境工程 MS', abbr: 'CEE', full: 'M.S. in Civil and Environmental Engineering', fields: ['eng'],
    due: '2027-02-25', early: { date: '2027-01-10', why: PRIORITY }, note: ROOM, sources: [DUKE], on: D
  },
  {
    id: 'duke-mems-f27', school: 'Duke', name: '机械与材料 MS', abbr: '机械与材料', full: 'M.S. in Mechanical Engineering and Materials Science', fields: ['eng'],
    due: '2027-02-26', early: { date: '2027-01-19', why: PRIORITY }, note: ROOM, sources: [DUKE], on: D
  },
  {
    id: 'duke-meng-f27', school: 'Duke', name: 'MEng 工程硕士', abbr: 'MEng', full: 'Master of Engineering', fields: ['eng'],
    due: '2027-03-17', dueNote: '这是第三轮，也是最后一轮。', early: { date: '2027-01-19', why: '第二轮的截止日' }, note: '在校读的几个方向，都按这几轮。', sources: [DUKE], on: D
  },
  {
    id: 'duke-mem-f27', school: 'Duke', name: 'MEM 工程管理', abbr: 'MEM', full: 'Master of Engineering Management', fields: ['eng'],
    due: '2027-03-17', dueNote: '这是第三轮，也是最后一轮。', early: { date: '2027-01-19', why: '第二轮的截止日' }, sources: [DUKE], on: D
  },
  {
    id: 'bu-cs-f27', school: 'Boston University', name: '计算机 MS', abbr: 'CS', full: 'M.S. in Computer Science', fields: ['cs'],
    due: '2027-03-15', early: { date: '2027-01-15', why: '学校强烈建议国际生在这天之前交齐' }, letters: 2, gre: 'no', fee: 95,
    result: { text: '12 月起陆续', from: '2026-12-01', roll: true }, note: '网络安全、数据计算两个方向，日子一样。', sources: [BU, BU_CS, BU_FAQ], on: D
  },
  {
    id: 'bu-ai-f27', school: 'Boston University', name: '人工智能 MS', abbr: 'AI', full: 'M.S. in Artificial Intelligence', fields: ['ds', 'cs'],
    due: '2027-03-15', early: { date: '2027-01-15', why: '学校强烈建议国际生在这天之前交齐' }, letters: 2, gre: 'no', fee: 95,
    result: { text: '12 月起陆续', from: '2026-12-01', roll: true }, sources: [BU, BU_CS, BU_FAQ], on: D
  },
  {
    id: 'bu-stat-f27', school: 'Boston University', name: '统计 MS', abbr: '统计', full: 'M.S. in Statistics', fields: ['math', 'ds'],
    due: '2027-03-15', early: { date: '2027-01-15', why: '优先截止日' }, letters: 2, lettersNote: '都要来自老师', gre: 'no', fee: 95,
    result: { text: '截止以后陆续', from: '2027-03-16' }, sources: [BU, BU_FAQ], on: D
  },
  {
    id: 'bu-econ-f27', school: 'Boston University', name: '经济硕士', abbr: '经济', full: 'Economics (MS / MA)', fields: ['econ'],
    due: '2027-03-15', early: { date: '2027-01-15', why: '学校强烈建议国际生在这天之前交齐' }, letters: 2, lettersNote: '都要来自老师', gre: 'yes', fee: 95,
    result: { text: '截止以后陆续', from: '2027-03-16' }, note: '应用经济与数据、经济政策、发展经济、数量经济，四个方向日子一样。', sources: [BU, BU_FAQ], on: D
  },
  {
    id: 'neu-cs-f27', school: 'Northeastern', name: '计算机 MS', abbr: 'CS', full: 'M.S. in Computer Science', fields: ['cs'],
    due: '2027-07-01', dueNote: '人在美国的国际生按这天，人在国外是 6 月 15 日。', letters: 'opt', gre: 'opt', english: { free: true, text: '本科是英语授课的，可以不交' },
    result: { text: '交了以后陆续', roll: true }, note: '学校写明，日期可能会改；要等多久出结果，没有写。',
    sources: [{ name: 'Northeastern Khoury · 计算机 MS', url: 'https://www.khoury.northeastern.edu/programs/computer-science-ms/' }, { name: 'Northeastern Khoury · 硕士申请', url: 'https://www.khoury.northeastern.edu/apply/masters-apply' }], on: D
  }
];

export const programById = (id: string | undefined): Program | undefined => (id ? PROGRAMS.find((x) => x.id === id) : undefined);
/** 官网写明有机会保证录取的那一个 */
export const SURE_ID = 'uiuc-mcs-f27';
/** 这一批是哪天在官网核对的 */
export const PROGRAMS_ON = D;

/** UIUC 学生申请本校 MCS：满足条件的，官网写明保证录取。别的学校的学生看不到这一条 */
export const UIUC_SURE = {
  title: '本校学生，有机会保证录取',
  lead: '在校生和校友都算。两条都满足、材料交齐，学校写明保证录取：',
  items: [
    '读的是 CS、CS + X、数学与 CS、统计与 CS 或计算机工程，或者辅修 CS',
    '上过 CS 374，外加 CS 340、CS 341、ECE 391 里的一门；连同其他 CS 课，GPA 在 3.4 以上'
  ],
  source: { name: 'Siebel School · MCS', url: SIEBEL + 'academics/graduate/professional-mcs' },
  on: D
};
