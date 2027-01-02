// 报税。日子和表上的每一格，都对着国税局 2026 年的 8843 表和官网写的。
// 每年一月要做三件事：打开新一年的表对一遍每一格，核对日子，再在 TAX_YEARS 里加一年。没收进来的年份，工具自己不出现。
export const TAX_ON = '2027-01-01';
export interface TaxYear {
  year: number;
  /** 没有工资的，最晚哪天寄出 8843 */
  no: string;
  /** 有工资的，最晚哪天报税 */
  yes: string;
  /** 公司最晚哪天给 W-2 */
  w2: string;
  /** 学校的报税软件大概什么时候能用 */
  soft: string;
  /** 1042-S 最晚哪天给 */
  s1042: string;
}
export const TAX_YEARS: Record<number, TaxYear> = {
  2026: { year: 2026, no: '2027-06-15', yes: '2027-04-15', w2: '2027-02-01', soft: '2027-02-15', s1042: '2027-03-15' }
};

/** 8843 单独寄的时候寄到哪（表的第 3 页“When and Where To File”） */
export const MAIL_TO = 'Department of the Treasury\nInternal Revenue Service Center\nAustin, TX 73301-0215';
export const FORM_PDF = 'https://www.irs.gov/pub/irs-pdf/f8843.pdf';
export const TAX_SOURCES: { name: string; url: string; uiuc?: boolean }[] = [
  { name: '国税局，8843 表和说明', url: FORM_PDF },
  { name: '国税局，非居民报税的日子', url: 'https://www.irs.gov/individuals/international-taxpayers/taxation-of-nonresident-aliens' },
  { name: 'UIUC 国际学生办公室，报税', url: 'https://isss.illinois.edu/resources/income-tax/', uiuc: true }
];
export const FICA_SOURCE = { name: '国税局，外国学生的 Social Security 和 Medicare', url: 'https://www.irs.gov/individuals/international-taxpayers/foreign-student-liability-for-Social-Security-and-Medicare-taxes' };

export type CellKey = 'name' | 'tin' | 'addr' | 'entry' | 'status' | 'cit' | 'ppc' | 'pass' | 'days' | 'excl' | 'school' | 'adv' | 'held' | 'five' | 'green' | 'sign';
export interface Cell {
  key: CellKey;
  /** 表上印的编号 */
  no: string;
  /** 表上印的英文，缩短了的 */
  en: string;
  /** 这一格在问什么 */
  ask: string;
  why: string;
  /** hand：我们不问也不存，打印出来以后自己手写 */
  hand?: boolean;
}
// 5 到 8 格是给老师的，14 格只有 13 格选了 Yes 的人填，15 到 18 格是给运动员和病人的：都空着
export const CELLS: Cell[] = [
  { key: 'name', no: '姓名', en: 'Your first name and initial / Last name', ask: '你的名字', why: '照护照上的拼音写。表上分两格：左边写名，中间写姓。' },
  { key: 'tin', no: 'TIN', en: 'U.S. taxpayer identification number, if any', ask: 'SSN 或 ITIN', why: '有就自己手写，没有就空着，不用为了这张表去办。我们不问，也不存。', hand: true },
  { key: 'addr', no: '地址', en: 'Address in country of residence / in the United States', ask: '两个地址', why: '都用英文写。国内的用拼音，从小到大：门牌、路、市、省、邮编、China。' },
  { key: 'entry', no: '1a', en: 'Type of U.S. visa and date you entered the United States', ask: '最近一次，哪天进的美国？', why: '签证类型写 F-1，后面写入境的日子，I-94 上有。表上没说写第一次还是最近一次，各校教法不一样，多数学校写最近一次。拿不准就问国际学生办公室。' },
  { key: 'status', no: '1b', en: 'Current nonimmigrant status', ask: '现在的身份', why: '一直是 F-1，就写 F-1。在美国境内换过身份的，还要写哪天换的、以前是什么。' },
  { key: 'cit', no: '2', en: 'Of what country were you a citizen during the tax year?', ask: '哪国公民', why: '有两个国籍的，都写上。' },
  { key: 'ppc', no: '3a', en: 'What country issued you a passport?', ask: '护照是哪国发的', why: '有两本护照的，都写上。' },
  { key: 'pass', no: '3b', en: 'Enter your passport number', ask: '护照号', why: '打印出来以后，自己照着护照手写。我们不问，也不存。', hand: true },
  { key: 'days', no: '4a', en: 'Actual number of days you were present in the United States', ask: '每一年在美国待了几天', why: '离开美国那天、回来那天，都算在美国。中间在外面的日子才减掉。' },
  { key: 'excl', no: '4b', en: 'Number of days you claim you can exclude', ask: '不计算的天数', why: '学生的日子不按居民算，所以和 4a 里今年这一格一样。' },
  { key: 'school', no: '9', en: 'Name, address, and telephone number of the academic institution', ask: '学校的名字、地址、电话', why: '写你那年上学的学校。地址和电话用的是国际学生办公室的。' },
  { key: 'adv', no: '10', en: 'Name, address, and telephone number of the director of the program', ask: '项目负责人', why: '不少学校让学生写国际学生办公室，伊利诺伊大学春田分校也这么教。想写系里的老师，改成老师的名字、地址、电话。' },
  { key: 'held', no: '11', en: 'Type of U.S. visa (F, J, M, or Q) you held during', ask: '哪几年拿着学生签证', why: '拿着 F-1 的年份写 F，还没来的年份空着。以前拿过 J-1 的，那几年写 J。' },
  { key: 'five', no: '12', en: 'Were you exempt for any part of more than 5 calendar years?', ask: '当学生超过五个日历年了吗', why: '没超过，选 No。超过的人不能用这个工具往下填。' },
  { key: 'green', no: '13', en: 'Did you apply for lawful permanent resident status?', ask: '那年申请过绿卡吗', why: '没申请过，选 No，下面第 14 格空着。申请过的先停下，去问学校，别自己往下填。' },
  { key: 'sign', no: '签名', en: 'Your signature / Date', ask: '签名和日期', why: '在第 2 页最下面，用笔签，写当天的日期。不签，等于没寄。', hand: true }
];
