// 里程碑：孩子可以"盖章"的进展，以及爸妈收到的那张卡片上写什么。
// parent 里的文字是示例文案，上线前需要再核对一遍。
// completes 为 true 表示盖了这个章，这一站就算走完了，可以进入下一站。

export interface Milestone {
  key: string;
  /** 孩子这边的选项，用"我"开头 */
  label: string;
  /** 章面上的字，越短越好 */
  seal: string;
  completes?: boolean;
  parent: { title: string; means: string; next: string };
}

export const MILESTONES: Record<number, Milestone[]> = {
  1: [
    { key: 'i20', label: '我收到 I-20 了', seal: 'I-20 到手', parent: { title: '孩子收到 I-20 了', means: 'I-20 是学校发的入学证明，有了它才能预约签证。', next: '接下来是缴 SEVIS 费、预约 F-1 面签。' } },
    { key: 'visa', label: '我的签证通过了', seal: '签证通过', completes: true, parent: { title: '孩子的 F-1 签证通过了', means: '孩子可以凭签证和 I-20 入境美国上学。', next: '最早可以在开学前 30 天入境。' } }
  ],
  2: [
    { key: 'arrived', label: '我到学校了', seal: '平安到校', parent: { title: '孩子已经到学校了', means: '人已经平安到了。', next: '接下来要到国际学生办公室报到、注册课程。' } },
    { key: 'checkin', label: '我报到完成了', seal: '报到完成', completes: true, parent: { title: '孩子完成了入学报到', means: '学生身份正式生效。', next: '接下来是选课和适应新环境，头一两个月会比较忙。' } }
  ],
  3: [
    { key: 'tax', label: '我把今年的税报完了', seal: '报税完成', parent: { title: '孩子把今年的税报完了', means: '每个国际学生每年都要给美国国税局寄一份表，没有收入也要寄。孩子按时办好了。', next: '明年 1 月到 6 月再办一次。您不用做什么，也不用出钱。' } },
    { key: 'semester', label: '这学期顺利结束了', seal: '学期结束', parent: { title: '孩子顺利读完了这个学期', means: '学分修够了，学生身份保持有效。', next: '假期如果回国，出发前孩子要办好旅行签字。' } }
  ],
  4: [
    { key: 'offer', label: '我拿到实习 offer 了', seal: '实习 offer', parent: { title: '孩子拿到了实习 offer', means: '有公司愿意让孩子去实习。', next: '接下来孩子要向学校申请 CPT，批下来才能上班。' } },
    { key: 'approved', label: '我的 CPT 批下来了', seal: 'CPT 获批', completes: true, parent: { title: '孩子的实习许可批下来了', means: '孩子可以在 I-20 写明的日期内去这家公司实习。', next: '实习结束后回学校继续上课。' } }
  ],
  5: [
    { key: 'filed', label: '我递交了 OPT 申请', seal: 'OPT 已递交', parent: { title: '孩子递交了 OPT 申请', means: '材料已经交到移民局，接下来是等审批。', next: '审批要几周到几个月，期间没有消息是正常的。' } },
    { key: 'approved', label: '我的 OPT 获批了', seal: 'OPT 获批', parent: { title: '孩子的 OPT 获批了', means: '孩子可以在毕业后合法工作一年。', next: '孩子会收到一张 EAD 工卡，拿到卡才能开始上班。' } },
    { key: 'ead', label: '我拿到 EAD 卡了', seal: 'EAD 到手', completes: true, parent: { title: '孩子拿到了 EAD 工卡', means: '从卡上写的开始日期起，孩子可以合法上班。', next: '接下来是入职，或者继续找工作。' } }
  ],
  6: [
    { key: 'offer', label: '我拿到工作 offer 了', seal: '工作 offer', parent: { title: '孩子拿到了工作 offer', means: '有工作之后，失业天数就不再累计。', next: '入职后孩子要向学校报告雇主信息。' } },
    { key: 'started', label: '我入职了', seal: '正式入职', parent: { title: '孩子正式入职了', means: '孩子开始凭 EAD 工卡上班。', next: '如果专业属于 STEM，OPT 到期前可以申请延期。' } }
  ],
  7: [
    { key: 'filed', label: '我递交了 STEM 延期', seal: '延期已递交', parent: { title: '孩子递交了 STEM OPT 延期申请', means: '材料已经交到移民局，接下来是等审批。', next: '审批期间能不能继续上班，以学校的说明为准。' } },
    { key: 'approved', label: '我的 STEM 延期获批了', seal: '延期获批', completes: true, parent: { title: '孩子的 STEM OPT 延期获批了', means: '工作许可再延长 24 个月。', next: '这段时间里，雇主可以每年帮孩子登记一次 H-1B 抽签。' } }
  ],
  8: [
    { key: 'registered', label: '雇主帮我登记抽签了', seal: '抽签已登记', parent: { title: '雇主帮孩子登记了 H-1B 抽签', means: '孩子进入了今年的抽签名单。', next: '结果出来前不用反复问，抽签结果谁也控制不了。' } },
    { key: 'selected', label: '我抽中 H-1B 了', seal: 'H-1B 抽中', parent: { title: '孩子抽中了 H-1B', means: '抽中只是第一步。', next: '接下来雇主要正式递交申请，批准后才算拿到工作签证。' } }
  ],
  9: [
    { key: 'admitted', label: '我拿到新项目的录取了', seal: '录取', parent: { title: '孩子拿到了下一个学位的录取', means: '毕业后可以接着读，学生身份不会断。', next: '接下来孩子要换一份新项目的 I-20。' } },
    { key: 'newi20', label: '我拿到新项目的 I-20 了', seal: '新 I-20', parent: { title: '孩子拿到了新项目的 I-20', means: '升学的手续办好了。', next: '开学后按时向学校报到就可以。' } }
  ]
};

export function milestone(station: number, key: string): Milestone | undefined {
  return (MILESTONES[station] ?? []).find((m) => m.key === key);
}
