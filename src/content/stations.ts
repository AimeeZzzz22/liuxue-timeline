// 知识库：全美通用的 8 站，外加一站“毕业后升学”（id 9，只在选了“毕业后继续读书”的路线上出现，排在实习之后）。
// 由团队维护，不是用户生成的内容。
// 每条规则都要有官方来源和核对日期；改内容时同时更新 VERIFIED_ON。
// parent 字段是父母版的解释文字（示例文案，上线前需要再核对一遍）。

export const VERIFIED_ON = '2026-12-29';

export type PolicyStatus = 'effective' | 'stayed' | 'proposed';

export interface Station {
  id: number;
  name: string;
  /** 票面上的起点和终点，各 2 到 4 个字 */
  from: string;
  to: string;
  /** 票面上的一句话说明 */
  goal: string;
  /** 这一站大概在什么时候 */
  when: string;
  deadline: string;
  todos: string[];
  source: { name: string; url: string };
  policy?: { name: string; status: PolicyStatus };
  parent: { alias: string; what: string; normal: string; help: string };
}

const SDH = 'https://studyinthestates.dhs.gov/';

export const STATIONS: Station[] = [
  {
    id: 1, name: '签证与 I-20', from: '录取', to: '签证', goal: '拿到 I-20，办好 F-1 签证', when: '入学前',
    deadline: '最早开学前 30 天入境',
    todos: ['核对 I-20 上的信息并签字', '缴 SEVIS 费，预约 F-1 面签', '入境时随身带 I-20 和录取信'],
    source: { name: 'Study in the States', url: SDH + 'students/prepare/students-and-the-form-i-20' },
    parent: { alias: '学生签证', what: 'I-20 是学校发的入学证明，孩子凭它办学生签证。', normal: '签证偶尔会被行政审查，多等几周很常见。', help: '帮孩子备好资金证明，其余让孩子自己办。' }
  },
  {
    id: 2, name: '入学报到', from: '签证', to: '报到', goal: '到校登记，学生身份正式生效', when: '开学时',
    deadline: '到校后按学校通知的日期报到',
    todos: ['到国际学生办公室报到', '注册满全日制学分', '保存 I-94 入境记录'],
    source: { name: 'Study in the States', url: SDH + '2014/07/when-report-changes-your-dso' },
    parent: { alias: '开学登记', what: '到校后要向学校登记，学生身份才算正式生效。', normal: '头一两个月最忙，回消息慢是常态。', help: '约一个固定的每周通话时间，比天天问更好。' }
  },
  {
    id: 3, name: '保持学生身份', from: '报到', to: '在读', goal: '按时上课、修够学分，身份一直有效', when: '在读期间',
    deadline: '每次出境前确认 I-20 旅行签字有效',
    todos: ['每学期修满全日制学分', '回国前找学校在 I-20 上签字', '搬家后 10 天内向学校更新地址'],
    source: { name: 'Study in the States', url: SDH + 'schools/report/dsos-and-the-form-i-20' },
    parent: { alias: '在读期间', what: '只要按时上课、修够学分，身份就一直有效。', normal: '选课、换专业都是孩子和学校之间的事。', help: '回国机票订好之前，提醒孩子办旅行签字。' }
  },
  {
    id: 4, name: 'CPT 实习', from: '在读', to: 'CPT', goal: '学校批准的校外实习许可', when: '读满一学年后',
    deadline: '拿到 offer 后、上班前办好',
    todos: ['读满一学年、拿到 offer 后向学校申请 CPT', '新 I-20 上有 CPT 才能开始上班', '全职 CPT 累计不要满 12 个月'],
    source: { name: 'Study in the States', url: SDH + 'students/work/applying-for-practical-training' },
    policy: { name: '收紧 CPT 的联邦通告', status: 'stayed' },
    parent: { alias: '实习许可', what: 'CPT 是学校批准的校外实习许可，不用移民局审批。', normal: '一时没找到实习很常见，不代表之后找不到工作。', help: '不拿别人家的孩子比较，问问生活费够不够周转。' }
  },
  {
    id: 5, name: '申请 OPT', from: '在读', to: 'OPT', goal: '申请毕业后的工作许可', when: '毕业前后',
    deadline: '毕业前 90 天到毕业后 60 天内递交',
    todos: ['向学校申请带 OPT 推荐的新 I-20', '30 天内递交 I-765 并缴费', '选好 OPT 的开始日期'],
    source: { name: 'USCIS', url: 'https://www.uscis.gov/i-765' },
    policy: { name: 'OPT 额外收费', status: 'proposed' },
    parent: { alias: '毕业后的工作许可', what: 'OPT 是毕业后合法工作一年的许可，要向移民局申请。', normal: '审批要等几周到几个月，期间没有消息是正常的。', help: '材料由孩子和学校准备，家里不用寄任何东西。' }
  },
  {
    id: 6, name: 'OPT 第一年', from: 'OPT', to: '工作', goal: '凭 EAD 工卡工作，累计失业不超过 90 天', when: '毕业后',
    deadline: '累计失业不能超过 90 天',
    todos: ['收到 EAD 卡之后才能开始工作', '开始工作、换工作后 10 天内报告雇主信息', '留意自己的失业天数'],
    source: { name: 'Study in the States', url: SDH + 'sevis-help-hub/student-records/fm-student-employment/unemployment-counter' },
    parent: { alias: '凭工卡工作', what: '这一年孩子凭 EAD 工卡上班，工作要和专业相关。', normal: '毕业后过几个月才找到工作的人很多。', help: '少问“找到没有”，多问“需要我做什么”。' }
  },
  {
    id: 7, name: 'STEM OPT 延期', from: '工作', to: 'STEM', goal: '理工科专业可以把 OPT 再延长 24 个月', when: 'OPT 到期前',
    deadline: 'OPT 到期前 90 天内、学校推荐后 60 天内递交',
    todos: ['确认专业在 STEM 列表、雇主有 E-Verify', '和雇主一起填好 I-983 培训计划', '拿到新 I-20 后递交 I-765'],
    source: { name: 'USCIS', url: 'https://www.uscis.gov/working-in-the-united-states/students-and-exchange-visitors/optional-practical-training-extension-for-stem-students-stem-opt' },
    parent: { alias: '工作许可延长两年', what: 'STEM OPT 是给理工科专业的延期，能把 OPT 再延长 24 个月。', normal: '审批期间能不能继续上班，以学校的说明为准。', help: '这一步主要靠雇主配合，家里不需要准备材料。' }
  },
  {
    id: 8, name: 'H-1B 抽签', from: '工作', to: 'H-1B', goal: '正式的工作签证，名额有限，要靠抽签', when: '每年 3 月',
    deadline: '3 月登记，由雇主提交',
    todos: ['提前和雇主确认是否愿意担保', '3 月由雇主完成抽签登记', '没抽中时，看 STEM OPT 还剩几次机会'],
    source: { name: 'USCIS', url: 'https://www.uscis.gov/working-in-the-united-states/temporary-workers/h-1b-specialty-occupations/h-1b-electronic-registration-process' },
    policy: { name: '按工资加权抽签', status: 'effective' },
    parent: { alias: '工作签证抽签', what: 'H-1B 是正式的工作签证，名额有限，要靠抽签。', normal: '一次没抽中很常见，理工科通常可以抽好几年。', help: '结果出来前不用反复问，抽签结果谁也控制不了。' }
  },
  {
    id: 9, name: '毕业后升学', from: '毕业', to: '升学', goal: '换成新项目的 I-20，接着读下一个学位', when: '毕业前后',
    deadline: '毕业后 60 天内办好；新项目要在 5 个月内开学',
    todos: ['拿到录取后，确认是留在本校还是换学校', '毕业后 60 天内：本校换新 I-20，或把记录转到新学校', '开学后 15 天内向新学校报到'],
    source: { name: 'Study in the States', url: SDH + 'sevis-help-hub/student-records/certificates-of-eligibility/change-education-level' },
    parent: { alias: '接着读书', what: '孩子毕业后接着读下一个学位。学生身份可以接着用，但要换一份新项目的 I-20。', normal: '两个学位之间隔一个暑假很常见，只要新项目在 5 个月内开学就可以。', help: '新的 I-20 有时要重新提供资金证明，孩子开口要材料时帮忙准备。' }
  }
];

export const POLICY_LABEL: Record<PolicyStatus, string> = {
  effective: '已生效',
  stayed: '已被法院暂停',
  proposed: '仅提案，未生效'
};

export function stationById(id: number): Station {
  const s = STATIONS.find((x) => x.id === id);
  if (!s) throw new Error('没有这一站：' + id);
  return s;
}
