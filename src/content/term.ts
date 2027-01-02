// 一个学期里，和家里有关系的日子。每个日子都在学校官网上看过；新学期的校历出来后，在这里补下一组。
// 春季校历上写着“日期可能会微调”，所以开学前要再核一遍。
export interface TermDay {
  date: string;
  name: string;
  /** 和爸妈有什么关系 */
  why: string;
  /** 首页最上面那件大事已经写着这个日子了：那时候首页的日子里就不再写一遍 */
  help?: 'fee' | 'visit';
}
export interface Fee {
  /** 账单出来 */
  bill: string;
  /** 到期 */
  due: string;
  /** 从国内汇，最晚哪天汇出：到期前至少 10 个工作日 */
  wire: string;
  /** 分期：哪天之前登记能分最多个月；最晚哪天还能登记；每学期的登记费；扣款失败一次收多少 */
  split: { by: string; months: number; last: string; fee: number; back: number };
  /** 中间隔着的长假，银行不上班 */
  holiday?: { date: string; name: string };
}
export interface Term { id: string; name: string; days: TermDay[]; fee: Fee; /** 毕业典礼 */ commence?: string; /** 期末考试 */ finals: [string, string]; on: string; source: { name: string; url: string } }

export const TERMS: Record<string, Term[]> = {
  uiuc: [
    {
      id: 's2027', name: '2027 年春季学期', on: '2026-12-31', commence: '2027-05-15', finals: ['2027-05-07', '2027-05-13'],
      source: { name: 'UIUC 教务处 · 春季校历', url: 'https://www.registrar.illinois.edu/faculty-staff/calendars/academic-calendars/academic-calendars-archive/spring-academic-calendar-27/' },
      // paymybill.illinois.edu：账单、到期日、国际汇款提前 10 个工作日；paymentplan：分期
      fee: { bill: '2027-01-11', due: '2027-02-28', wire: '2027-02-12', split: { by: '2027-01-19', months: 5, last: '2027-02-28', fee: 40, back: 25 }, holiday: { date: '2027-02-06', name: '春节' } },
      days: [
        { date: '2027-01-11', name: '学费账单出来', why: '学校只发邮件给孩子，不寄纸质账单。' },
        { date: '2027-01-19', name: '春季学期开学', why: '头两周要换课、适应新课表，回消息慢是正常的。' },
        { date: '2027-02-01', name: '加课的最后一天', why: '过了这天不能再加课，退课也不再退学费。5 月要毕业的本科生，还要在这天之前自己上网报名毕业，可以提醒一句。' },
        { date: '2027-02-12', help: 'fee', name: '从国内汇学费，最晚这天', why: '学校要求国际汇款至少提前 10 个工作日。2 月 6 日是初一，银行放假，春节前办完最稳。' },
        { date: '2027-02-28', help: 'fee', name: '学费到期', why: '没交清会有滞纳金。欠 1,500 美元以上，会被锁住，不能选课。' },
        { date: '2027-03-12', name: '退课不留记录的最后一天', why: '说的是本科生。这天之后再退，成绩单上会多一个 W。孩子说想退课，先听听原因。' },
        { date: '2027-03-13', name: '春假，放到 21 日', why: '想出去玩的孩子多。要是出美国，得先看旅行签字。' },
        { date: '2027-04-05', name: '开始选下学期的课', why: '好选的课先到先得，这几天他会盯着电脑。' },
        { date: '2027-04-15', name: '报税截止', why: '有收入的，这天截止。没有收入，也要寄一张 8843 表，6 月 15 日截止。孩子自己办，不用您出钱出力。' },
        { date: '2027-05-05', name: '最后一天上课', why: '接下来是复习和交作业，最累的一段。' },
        { date: '2027-05-07', name: '期末考试，考到 13 日', why: '这几天别约长电话，发句“加油”就好。' },
        { date: '2027-05-15', help: 'visit', name: '毕业典礼', why: '孩子这学期毕业的话，可以来参加。' },
        { date: '2027-05-21', name: '老师交成绩，第二天能查', why: '学校不能直接告诉家长，要孩子愿意给您看才行。' }
      ]
    }
  ]
};

/** 现在这学期：最后一个日子还没过的那一组。都过完了、学校没收录，就没有 */
export const termOf = (school: string, today: string): Term | undefined => (TERMS[school] ?? []).find((t) => t.days[t.days.length - 1].date >= today);
