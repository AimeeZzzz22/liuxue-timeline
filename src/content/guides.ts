// 每一站的"怎么办"：一步步的做法、要准备的材料、费用和等待、常见的坑。
// 由团队维护。每一条都要能在 sources 里列的官方页面上找到；金额会变，界面上写明"以官方页面为准"。
// school 里是某所学校自己的做法（目前只有 UIUC），只给选了这所学校的人看。
// 改内容时同时更新 GUIDES_VERIFIED_ON。

export const GUIDES_VERIFIED_ON = '2026-12-29';

/** schoolGrad：硕士、博士看到的学校说明（和本科不一样的地方才写） */
export interface Step { t: string; d?: string; school?: Record<string, string>; schoolGrad?: Record<string, string> }

export interface Guide {
  steps: Step[];
  docs: string[];
  costs: { k: string; v: string }[];
  pitfalls: string[];
  sources: { name: string; url: string }[];
}

const SDH = 'https://studyinthestates.dhs.gov/';
const ISSS = 'https://isss.illinois.edu/students/';
const PHOTO = 'https://www.uscis.gov/sites/default/files/document/policy-manual-updates/20251212-PhotographReuse.pdf';
const FEE_NOTE = '金额以 USCIS 页面为准';

export const GUIDES: Record<number, Guide> = {
  1: {
    steps: [
      { t: '收到 I-20 后先核对', d: '姓名、生日、专业、项目起止日期有错，马上请学校改，然后签字。' },
      { t: '缴 I-901 SEVIS 费', d: '缴完保存收据，面签和入境时都可能要看。' },
      { t: '填 DS-160，预约面签', d: '面谈一般要在居住国或国籍国预约。' },
      { t: '面签', d: '带护照、I-20、SEVIS 缴费收据和资金证明。' },
      { t: '入境', d: '最早可以在 I-20 上的开学日期前 30 天入境。I-20 和录取信随身带，不要托运。' }
    ],
    docs: ['护照', '签过字的 I-20', 'I-901 SEVIS 缴费收据', 'DS-160 确认页', '资金证明', '录取信'],
    costs: [
      { k: 'I-901 SEVIS 费（F-1）', v: '350 美元' },
      { k: '签证申请费', v: '185 美元，以使领馆页面为准' }
    ],
    pitfalls: [
      '部分理工科专业的签证会被行政审查，可能要多等 30 天以上，而且不能加急。',
      '2025 年的法律新增了一项 250 美元的“签证诚信费”，各使领馆是否已经开始收并不一致。缴费前看使领馆自己的页面。',
      'SEVIS 费和签证申请费是两笔钱，交给两个不同的机构。'
    ],
    sources: [
      { name: 'Study in the States', url: SDH + 'students/prepare/students-and-the-form-i-20' },
      { name: 'ICE · I-901 SEVIS 费', url: 'https://ice.gov/sevis/i901/faq' },
      { name: 'ISSS 官网 · 出入境', url: ISSS + 'f1j1-travel/' }
    ]
  },
  2: {
    steps: [
      { t: '入境后保存 I-94', d: '在 CBP 的 I-94 网站查到自己的入境记录，确认类别是 F-1，存一份。' },
      { t: '按学校通知的日期报到', d: '报到之后，学生身份的记录才会生效。', school: { uiuc: '在 iSTART 里完成，并登记你在美国的住址。' } },
      { t: '注册满全日制学分', school: { uiuc: '本科秋、春每学期至少 12 学分；网课只有一门（最多 3 学分）可以计入。暑假只有第一个或最后一个学期才要求全日制（6 学分）。' }, schoolGrad: { uiuc: '研究生秋、春每学期至少 8 学分；暑假只有第一个或最后一个学期才要求全日制（4 学分）。有助教、助研或只注册论文学分的另有规定，先问 ISSS。' } },
      { t: '之后每次搬家，10 天内更新地址', school: { uiuc: '在 iSTART 里更新。' } }
    ],
    docs: ['护照和签证', 'I-20', 'I-94 入境记录'],
    costs: [],
    pitfalls: [
      '不按时报到，学生身份的记录不会生效。',
      '网课选多了，可能凑不够“计入全日制”的学分。'
    ],
    sources: [
      { name: 'Study in the States', url: SDH + '2014/07/when-report-changes-your-dso' },
      { name: 'ISSS 官网 · 各类申请', url: ISSS + 'student-forms/' },
      { name: 'CBP · I-94', url: 'https://i94.cbp.dhs.gov' }
    ]
  },
  3: {
    steps: [
      { t: '每学期修满全日制学分', d: '确实要少修（生病、最后一个学期等），先向学校申请，批准之后再退课。' },
      { t: '校内打工，学期中每周不超过 20 小时' },
      { t: '出境前确认旅行签字还有效', d: '在读期间一次签字管 12 个月。', school: { uiuc: '在 iSTART 提交 Replace/Reprint I-20，原因选 travel，签好的 I-20 会发到邮箱。' } },
      { t: '护照保持有效', d: '再入境时，护照一般要在入境那天之后还有 6 个月有效期。' },
      { t: '毕不了业要提前申请延期', d: '在 I-20 上的项目结束日期之前向学校申请；过了日期就来不及了。' }
    ],
    docs: ['I-20（第 2 页有旅行签字）', '护照', '有效的 F-1 签证', '资金证明（强烈建议带）'],
    costs: [],
    pitfalls: [
      '先退课、后申请少修：顺序反了，身份会出问题。',
      '签证过期不等于身份过期。签证只管入境；人在美国、身份保持有效时，签证过期没有关系，但下次出境后要重新办。',
      '项目结束日期过了以后是 60 天宽限期，这期间出境，就不能用现在的身份再回来。'
    ],
    sources: [
      { name: 'Study in the States', url: SDH + 'schools/report/dsos-and-the-form-i-20' },
      { name: 'ISSS 官网 · 保持身份', url: ISSS + 'f1j1-nonimmstatus/' },
      { name: 'ISSS 官网 · 出入境', url: ISSS + 'f1j1-travel/' }
    ]
  },
  4: {
    steps: [
      { t: '确认读满了一学年', school: { uiuc: '要连续读满秋、春两个学期的全日制。' }, schoolGrad: { uiuc: '要连续读满秋、春两个学期的全日制。研究生的项目如果本身要求一入学就实习，可以不受这一条限制，先问 ISSS。' } },
      { t: '拿到 offer 后，先找学业导师谈', d: '实习要和专业直接相关，是学业的一部分。' },
      { t: '向学校提交 CPT 申请', school: { uiuc: '在 iSTART 填 CPT 申请；导师会收到邮件，在链接里填他的那部分。' } },
      { t: '等学校签发带 CPT 的新 I-20', school: { uiuc: 'ISSS 处理大约需要 10 个工作日。' } },
      { t: '到了 I-20 上的开始日期才能上班', d: '只能在 I-20 写明的日期范围内工作。' }
    ],
    docs: ['offer 信', '学业导师的同意', '当学期的注册（暑假通常也要）'],
    costs: [
      { k: '政府费用', v: '没有，CPT 由学校批准' },
      { k: '学校处理时间', v: '约 10 个工作日' },
      { k: '一次批多久', v: '最多一年，之后要重新申请' }
    ],
    pitfalls: [
      'CPT 不能倒签：新 I-20 到手之前不能开工，一天也不行。',
      '全职 CPT 累计满 12 个月，就不能再申请毕业后的 OPT。兼职 CPT 不影响。',
      '学期中一般只能兼职，而且和校内工作加起来每周不超过 20 小时。',
      '材料不全的申请会被退回，学校也不保证一定批准，所以要留足时间。'
    ],
    sources: [
      { name: 'Study in the States', url: SDH + 'students/work/applying-for-practical-training' },
      { name: 'ISSS 官网 · CPT', url: ISSS + 'employment/f1-cpt/' }
    ]
  },
  5: {
    steps: [
      { t: '先想好 OPT 从哪天开始', d: '可以选项目结束后 60 天内的任意一天。USCIS 会按实际情况定，不保证就是你选的那天。' },
      { t: '向学校申请带 OPT 推荐的新 I-20', d: '不需要已经有工作 offer。', school: { uiuc: '在 iSTART 提交 OPT I-20 申请，并缴 100 美元 OPT 管理费，缴了才会开始处理。' } },
      { t: '收到新 I-20，核对后签字' },
      { t: '备齐 I-765 的材料', d: '清单在下面“要准备的材料”里。' },
      { t: '30 天内递交 I-765', d: '从新 I-20 签发那天算起，30 天内 USCIS 必须收到。网上递交或邮寄，只选一种。' },
      { t: '收到收据，再等一张拍照的通知', d: '递交后两三周会收到收据（Notice of Action）。USCIS 还会约你去拍照、按指纹，带上护照和那张通知。' },
      { t: '等审批' },
      { t: '收到 EAD 卡，并且到了卡上的开始日期，才能上班' }
    ],
    docs: [
      'I-765 表（纸质要填全 7 页）',
      '照片：2025 年 12 月起，USCIS 不再用自己交的，会约你去拍。表上还留着交照片那一项的，照样附两张 2×2 英寸的',
      '新 I-20 的第 1、2 页，学校和你都签过字',
      'I-94 入境记录',
      '护照信息页，和最近一次的 F-1 签证页',
      '以前的 EAD 卡复印件（有的话）',
      '申请费'
    ],
    costs: [
      { k: 'I-765 申请费', v: '网上 470 美元，纸质 520 美元' },
      { k: '加急（可选）', v: '另加 1,780 美元（2026 年 3 月 1 日起），30 个工作日内出结果' },
      { k: '一般要等多久', v: '学校页面写的平均是 90 到 120 天。最近常常更久，要好几个月；以 USCIS 的处理时间页面为准' }
    ],
    pitfalls: [
      '超过 30 天 USCIS 还没收到：申请会被拒，只能请学校重新出 I-20 再来一次。',
      '网上和纸质各交一份：两份都可能被拒。',
      '必须人在美国境内时递交。',
      '递交之后不要退掉当学期的注册，否则学校必须终止你的学生记录。',
      '纸质表常见的错：签名写出了框；漏填以前用过的 SEVIS 号。',
      '按 90 到 120 天来定入职日期：最近审批偏慢。能早交就早交；入职日期不能拖的，考虑加急。'
    ],
    sources: [
      { name: 'USCIS · I-765', url: 'https://www.uscis.gov/i-765' },
      { name: 'USCIS · 处理时间查询', url: 'https://egov.uscis.gov/processing-times/' },
      { name: '联邦公报 · 加急费调整', url: 'https://www.govinfo.gov/content/pkg/FR-2026-01-12/html/2026-00321.htm' },
      { name: 'USCIS · 照片的新规定 PA-2025-29', url: PHOTO },
      { name: 'ISSS 官网 · OPT', url: ISSS + 'employment/f1-opt/' }
    ]
  },
  6: {
    steps: [
      { t: 'EAD 到手、到了开始日期，再开始工作' },
      { t: '开始工作 10 天内报告雇主信息', d: '不报告，系统会当作你没有工作，继续算失业天数。', school: { uiuc: '在 iSTART 提交 OPT Employer Information Update，并上传 EAD 卡的复印件。这是学校要求必须做的。' } },
      { t: '留意 SEVP 发来的开户邮件', d: 'OPT 批准、并且到了开始日期之后会收到，标题里有 Create an SEVP Portal account。链接只能用一次，14 天后失效；过期了可以请学校重发。', school: { uiuc: '在 SEVP Portal 上报告不是学校要求的；必须做的是在 iSTART 报告。' } },
      { t: '换工作、没工作了、搬家、换邮箱：都在 10 天内更新' },
      { t: '自己记着失业天数', d: 'OPT 的 12 个月里，累计不能超过 90 天。在“工具”里点“我现在没工作”，会算还剩几天。' },
      { t: '出境前检查证件', d: 'OPT 期间旅行签字只管 6 个月，还要带 EAD 和雇主证明。回国前，在“工具”里点“我要回国一趟”。' },
      { t: '理工科专业：EAD 到期前 90 天起，可以申请 STEM 延期' }
    ],
    docs: ['EAD 卡', '雇主的 offer 信或在职证明', 'I-20（旅行签字在 6 个月内）'],
    costs: [],
    pitfalls: [
      '工作要和专业相关；每周不到 20 小时的，不算就业。',
      '失业累计超过 90 天，学生记录会被系统自动终止。',
      'EAD 卡上写的开始日期之前上班，哪怕一天，也算违规工作。'
    ],
    sources: [
      { name: 'Study in the States · 失业天数', url: SDH + 'sevis-help-hub/student-records/fm-student-employment/unemployment-counter' },
      { name: 'Study in the States · 报告雇主', url: SDH + 'sevis-help-hub/student-records/fm-student-employment/add-edit-delete-opt-employer' },
      { name: 'Study in the States · 开 SEVP Portal 账号', url: SDH + 'create-an-sevp-portal-account' },
      { name: 'ISSS 官网 · OPT', url: ISSS + 'employment/f1-opt/' }
    ]
  },
  7: {
    steps: [
      { t: '确认两件事：专业在 STEM 清单里，雇主加入了 E-Verify', school: { uiuc: '专业的 CIP 代码印在 I-20 第一页，拿它去对 STEM 清单。' } },
      { t: '和雇主一起填 I-983 培训计划', d: '学校填的那几栏先空着。' },
      { t: '向学校申请 STEM OPT 的新 I-20', school: { uiuc: '在 iSTART 提交 OPT STEM I-20 申请，附上填好的 I-983。比可以递交的日子早几周开始。' } },
      { t: '递交 I-765', d: '最早在现有 EAD 到期前 90 天；要在新 I-20 签发后 60 天内、并且现有 EAD 到期之前被 USCIS 收到。' },
      { t: '等审批的时候可以继续上班', d: '只要是在 EAD 到期前递交的，可以继续工作最多 180 天，或者到出结果为止。收到拍照、按指纹的通知，要按时去。' },
      { t: '批下来之后按时报告', d: '每 6 个月报告一次；满 12 个月和 24 个月各交一次自我评估。', school: { uiuc: '都在 iSTART 里提交。' } }
    ],
    docs: [
      'I-765 表',
      '照片：2025 年 12 月起，USCIS 不再用自己交的，会约你去拍。表上还留着交照片那一项的，照样附两张 2×2 英寸的',
      '带 STEM OPT 推荐的新 I-20，签过字',
      '以前的 EAD 卡复印件',
      'I-94 入境记录',
      '护照信息页和 F-1 签证页',
      '学位证或成绩单',
      '申请费',
      'I-983（交给学校，不交给 USCIS）'
    ],
    costs: [
      { k: 'I-765 申请费', v: '网上 470 美元，纸质 520 美元' },
      { k: '加急（可选）', v: '另加 1,780 美元（2026 年 3 月 1 日起），30 个工作日内出结果' }
    ],
    pitfalls: [
      '必须是有薪工作，每周至少 20 小时，不能自雇。',
      '失业天数是合起来算的：OPT 的 90 天加上延期新给的 60 天，一共 150 天。',
      '换雇主要重新填 I-983，并在 10 天内报告。',
      '延期还在审批时想出境或换雇主，先问学校。',
      '一个人一生最多用两次 STEM 延期。'
    ],
    sources: [
      { name: 'USCIS · STEM OPT', url: 'https://www.uscis.gov/working-in-the-united-states/students-and-exchange-visitors/optional-practical-training-extension-for-stem-students-stem-opt' },
      { name: 'USCIS · 照片的新规定 PA-2025-29', url: PHOTO },
      { name: 'ISSS 官网 · STEM OPT', url: ISSS + 'employment/f1-opt-stem/' }
    ]
  },
  8: {
    steps: [
      { t: '提前和雇主确认愿不愿意担保', d: '最好在前一年的秋冬就问清楚，雇主需要时间准备。' },
      { t: '3 月：雇主在 USCIS 网上登记', d: '上一次的登记期是 2026 年 3 月 4 日到 19 日。下一次的日期 USCIS 还没有公布。' },
      { t: '3 月底前后出抽签结果', d: '上一次是 3 月 31 日前通知到雇主的账号里。' },
      { t: '抽中后，雇主递交正式申请' },
      { t: '没抽中：算一算 OPT 和 STEM 延期还剩多久', d: '还在有效期内的话，明年可以再登记。' }
    ],
    docs: ['护照信息（登记时用）', '学位证明', '雇主准备的其余材料'],
    costs: [
      { k: '登记费', v: '上一次是每人 215 美元，由雇主付' },
      { k: '下一次的日期和费用', v: 'USCIS 还没有公布' }
    ],
    pitfalls: [
      '抽中不等于批准，后面还要审正式申请。',
      '现在是按工资等级加权抽签：工资等级越高，被抽中的机会越多。',
      '登记只能由雇主来做，自己没法登记。'
    ],
    sources: [
      { name: 'USCIS · H-1B 登记', url: 'https://www.uscis.gov/working-in-the-united-states/temporary-workers/h-1b-specialty-occupations/h-1b-electronic-registration-process' },
      { name: 'USCIS 公告 · 2026 年登记期', url: 'https://content.govdelivery.com/accounts/USDHSCIS/bulletins/406da02' }
    ]
  },
  9: {
    steps: [
      { t: '拿到新项目的录取，看清开学日期', d: '新项目要在毕业（或 OPT 结束）之后 5 个月内开学，才能接着用现在的学生记录。' },
      { t: '留在本校：向学校申请新项目的 I-20', d: '要在毕业后 60 天的宽限期结束之前办好。', school: { uiuc: '研究生换学位或专业，在 iSTART 提交 Change of Graduate Program。本科毕业后接着在本校读研的，ISSS 的页面没有写用哪张表，先问 ISSS。一般最多 10 个工作日。' } },
      { t: '换学校：请现在的学校把记录转过去', d: '要选一个“转出日期”，一般在这边课程结束之后、新学校开学之前。已经毕业的，要在毕业后 60 天内、离开美国之前办。', school: { uiuc: '在 iSTART 提交 Transfer Out，附新学校的录取信和它的 SEVIS 学校代码；新学校要求的话，再加它的转入表。' } },
      { t: '换学校：向新学校要新的 I-20', d: '记录转过去之后，原来的学校就不能再给你出 I-20 了。' },
      { t: '开学后 15 天内向新学校报到' }
    ],
    docs: ['新项目的录取信（写明入学学期或开学日期）', '新学校的 SEVIS 学校代码（15 位，换学校才需要）', '新学校的转入表（对方要求才需要）', '资金证明（学校要求时）'],
    costs: [
      { k: '最晚什么时候办', v: '毕业后 60 天内' },
      { k: '两个项目之间最多隔多久', v: '不到 5 个月' },
      { k: '学校处理时间', v: 'UIUC 一般最多 10 个工作日' }
    ],
    pitfalls: [
      '过了毕业后 60 天还没办：学生记录会关闭，就转不了了。',
      '先离开美国再办转学：学校要求在离开美国之前办好。',
      '转出日期一到，原学校批的校内工作和 CPT 都要停，最后一个工作日是转出的前一天。',
      '正在 OPT 上的：先停止工作再转；等待期间失业天数不能超过 90 天。',
      '新项目超过 5 个月才开学：不能接着用现在的记录，要重新办一份全新的 I-20。'
    ],
    sources: [
      { name: 'Study in the States · 换学位', url: SDH + 'sevis-help-hub/student-records/certificates-of-eligibility/change-education-level' },
      { name: 'Study in the States · 转学', url: SDH + 'sevis-help-hub/student-records/transfers/manage-transfer-of-f-1-sevis-record' },
      { name: 'ISSS 官网 · 转出', url: ISSS + 'transferring-out/' },
      { name: 'ISSS 官网 · 表格', url: ISSS + 'student-forms/' }
    ]
  }
};

/** 有没有需要提醒"金额会变"的费用 */
export function hasFees(g: Guide): boolean {
  return g.costs.some((c) => c.v.includes('美元'));
}

export { FEE_NOTE };
