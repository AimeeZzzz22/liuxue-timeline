// 名词表：孩子版和爸妈版用同一批词。kid 是给孩子看的一句话；parent 是给爸妈看的，多一层解释。
// stations：这个词主要在哪几站出现，用来排序和在站点页面里列出来。
// parent 里的文字是示例文案，上线前要再核对一遍。

export interface Term {
  id: string;
  term: string;
  /** 中文叫法 */
  cn: string;
  kid: string;
  parent: string;
  stations: number[];
}

export const TERMS: Term[] = [
  { id: 'f1', term: 'F-1', cn: '学生身份', stations: [1, 2, 3], kid: '全日制留学生的身份类别。签证只管入境，身份管的是你在美国期间能做什么。', parent: '孩子在美国读书的合法身份。只要按时上课、修够学分，这个身份就一直有效。' },
  { id: 'i20', term: 'I-20', cn: '学校发的身份证明', stations: [1, 2, 3, 4, 5, 7], kid: '学校签发的文件，写着专业、项目起止日期和 SEVIS 号。办签证、入境、申请 CPT 和 OPT 都要用，每次有变化学校会出一份新的。', parent: '学校发给孩子的一份文件，可以理解成“在读证明”。办签证、入境、申请实习和工作许可都要用到它。有变化时学校会重新出一份，这是正常的。' },
  { id: 'sevis', term: 'SEVIS', cn: '国际学生信息系统', stations: [1, 2, 6], kid: '美国政府记录国际学生信息的系统。每个人有一个 N 开头的 SEVIS 号，印在 I-20 右上角。', parent: '美国政府用来记录留学生信息的系统。学校把孩子的在读情况报到这里，不需要家里做什么。' },
  { id: 'dso', term: 'DSO', cn: '学校负责国际学生的老师', stations: [2, 3, 4, 5], kid: 'Designated School Official。能在 SEVIS 里更新你的记录、签发 I-20 的人。', parent: '学校里专门负责留学生身份的老师。孩子办实习、工作许可、旅行签字，都要通过他们。' },
  { id: 'isss', term: 'ISSS', cn: 'UIUC 的国际学生办公室', stations: [2, 3, 4, 5, 6, 7], kid: 'International Student and Scholar Services，UIUC 的 DSO 都在这里。', parent: '孩子学校的国际学生办公室。拿不准的事，孩子会去问他们。' },
  { id: 'istart', term: 'iSTART', cn: 'UIUC 的网上办事系统', stations: [2, 3, 4, 5, 6, 7], kid: 'UIUC 国际学生提交各种申请的网站：旅行签字、CPT、OPT、更新地址和雇主，都在这里。', parent: '孩子学校的网上办事系统。孩子说“在 iSTART 里交了申请”，意思就是已经向学校提交了。' },
  { id: 'i94', term: 'I-94', cn: '入境记录', stations: [2, 3, 5], kid: '每次入境生成的电子记录，在 CBP 的 I-94 网站可以查和打印。申请 OPT 时要附一份。', parent: '孩子每次入境美国时，海关生成的一条电子记录。' },
  { id: 'fulltime', term: 'Full course load', cn: '全日制学分', stations: [2, 3], kid: '保持身份要求的最低学分。UIUC 本科是每学期 12 学分，研究生是 8 学分。', parent: '每学期最少要修的学分。修够了，学生身份才有效。' },
  { id: 'travelsig', term: 'Travel signature', cn: '旅行签字', stations: [3, 6], kid: '学校在 I-20 第 2 页的签字，出境后再入境时要有效。在读期间管 12 个月，OPT 期间管 6 个月。', parent: '孩子回国前要请学校在文件上签的一个字，回美国入境时要看。在读时一年签一次就够，毕业后工作期间是半年一次。' },
  { id: 'grace', term: 'Grace period', cn: '宽限期', stations: [3, 5, 6], kid: '项目结束或 OPT 结束后的 60 天。可以留在美国准备离境、转学或换身份，但不能工作；这期间出境就不能用现在的身份回来。', parent: '毕业或工作许可到期之后，还可以在美国停留的 60 天，用来收拾和安排下一步。' },
  { id: 'cpt', term: 'CPT', cn: '在读期间的实习许可', stations: [4], kid: 'Curricular Practical Training。在读期间、和专业相关的校外实习，由学校批准，写在新 I-20 上。', parent: '孩子在读期间去校外实习的许可，由学校批准，不需要移民局审批。' },
  { id: 'opt', term: 'OPT', cn: '毕业后的工作许可', stations: [5, 6], kid: 'Optional Practical Training。和专业相关的工作许可，一般 12 个月，要向 USCIS 申请。', parent: '孩子毕业后可以合法工作一年的许可，要向移民局申请，审批通常要等几个月。' },
  { id: 'uscis', term: 'USCIS', cn: '移民局', stations: [5, 7, 8], kid: 'U.S. Citizenship and Immigration Services，审批 OPT、STEM 延期和 H-1B 的机构。', parent: '美国审批工作许可和工作签证的政府机构，也就是常说的移民局。' },
  { id: 'i765', term: 'I-765', cn: '工作许可申请表', stations: [5, 7], kid: '向 USCIS 申请 EAD 用的表。申请 OPT 和 STEM 延期都是填它。', parent: '孩子申请工作许可时填的那张表。' },
  { id: 'ead', term: 'EAD', cn: '工卡', stations: [5, 6, 7], kid: 'Employment Authorization Document。卡上写着可以工作的起止日期，到了开始日期才能上班。', parent: '移民局批准后寄给孩子的一张卡，上面写着可以工作的起止日期。孩子说“卡到了”，指的就是它。' },
  { id: 'noa', term: 'Notice of Action', cn: '收据或批准通知', stations: [5, 7], kid: 'USCIS 寄来的通知（I-797）。递交后先收到收据，上面有查进度用的 receipt number。', parent: '移民局寄来的通知。先来的是“已收到申请”的收据，之后才是结果。' },
  { id: 'rfe', term: 'RFE', cn: '补材料通知', stations: [5, 7], kid: 'Request for Evidence。USCIS 要求补充材料，通知上会写截止日期。', parent: '移民局要求补充材料的通知。收到它不代表被拒，按要求补上就可以。' },
  { id: 'premium', term: 'Premium Processing', cn: '加急', stations: [5, 7], kid: '多交一笔费用，USCIS 在 30 个工作日内给结果。可以递交时一起申请，也可以之后再加。', parent: '多交一笔钱，让移民局在大约六周内给结果。不是必须的，孩子会根据入职时间决定。' },
  { id: 'sevpportal', term: 'SEVP Portal', cn: 'OPT 期间的报告网站', stations: [6], kid: 'OPT 批准、到了开始日期之后，政府会发邮件让你开账号（链接 14 天后失效），之后可以在上面更新住址和雇主信息。学校要求在自己的系统里报告的，以学校为准：UIUC 必须在 iSTART 报告，这里不是必须的。', parent: '孩子工作期间，用来向政府更新住址和雇主信息的网站。' },
  { id: 'unemployment', term: 'Unemployment days', cn: '失业天数', stations: [6, 7], kid: 'OPT 期间没有工作的天数会累计。12 个月的 OPT 最多 90 天；有 STEM 延期的话，前后一共 150 天。', parent: '孩子拿到工作许可后，没有工作的日子会被累计，最多 90 天。所以毕业后找工作有一个时间上的限度。' },
  { id: 'stemopt', term: 'STEM OPT', cn: '理工科的延期', stations: [7], kid: '专业在 STEM 清单上的，可以把 OPT 再延长 24 个月。', parent: '理工科专业的孩子，可以把工作许可再延长两年。' },
  { id: 'i983', term: 'I-983', cn: '培训计划表', stations: [7], kid: 'STEM 延期要交的培训计划，和雇主一起填，交给学校。', parent: '申请延期时，孩子和雇主一起填的一份计划表。' },
  { id: 'everify', term: 'E-Verify', cn: '雇主核实系统', stations: [7], kid: '雇主核实员工工作资格用的政府系统。申请 STEM 延期，雇主必须加入了它。', parent: '一个政府系统。孩子的雇主加入了它，孩子才能申请两年的延期。' },
  { id: 'cip', term: 'CIP code', cn: '专业代码', stations: [7], kid: '专业的分类代码，印在 I-20 第一页。它决定你的专业算不算 STEM。', parent: '孩子专业的分类编号，决定这个专业算不算理工科。' },
  { id: 'f8843', term: 'Form 8843', cn: '免税天数声明', stations: [3, 6], kid: '每个 F-1 每年都要寄给国税局的一张表，没有收入也要寄。没有工资的，6 月 15 日截止。在“工具”的“报税”里能一格一格填好。', parent: '孩子每年要寄给美国国税局的一张表，没有收入也要寄，不用交钱。孩子自己就能办。' },
  { id: 'w2', term: 'W-2', cn: '一年的工资单', stations: [3, 4, 6], kid: '公司在每年 2 月 1 日前后发的表，写着去年一共发了多少工资、扣了多少税。报税要用。', parent: '公司每年年初发的一张表，写着孩子去年赚了多少、交了多少税。' },
  { id: 'nr1040', term: '1040-NR', cn: '非居民报税表', stations: [3, 4, 6], kid: 'F-1 前五个日历年里，有收入的人用的联邦报税表，4 月 15 日截止。不是美国人用的 1040，所以别用 TurboTax。', parent: '留学生在美国有收入时用的报税表，每年 4 月 15 日截止。' },
  { id: 'fica', term: 'FICA', cn: '社保和医保税', stations: [4, 6], kid: '工资单上的 Social Security（6.2%）和 Medicare（1.45%）。F-1 前五个日历年不用交，包括 CPT 和 OPT。扣了可以要回来。', parent: '美国人工资里要扣的社保和医保，加起来 7.65%。留学生前五年一般不用交，多扣了能要回来。' },
  { id: 'h1b', term: 'H-1B', cn: '工作签证', stations: [8], kid: '需要雇主担保的工作签证。每年名额有限，3 月由雇主登记，按工资等级加权抽签。', parent: '正式的工作签证，要雇主出面申请。每年名额有限，要靠抽签，一次没抽中很常见。' },
  { id: 'capgap', term: 'Cap-gap', cn: '抽中后的衔接期', stations: [8], kid: 'H-1B 申请按时递交后，如果 OPT 在 H-1B 生效前到期，身份和工作许可可以自动延长一段。延到哪天以学校的说明为准。', parent: '孩子抽中工作签证后，如果工作许可先到期，中间这段可以自动延长，不会断档。' }
];

export function termById(id: string): Term | undefined {
  return TERMS.find((t) => t.id === id);
}

export function termsFor(station: number): Term[] {
  return TERMS.filter((t) => t.stations.includes(station));
}
