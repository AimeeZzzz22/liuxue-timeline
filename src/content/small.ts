// 每一站里的小路线：一步一步办什么，办完了怎么说。
// 文字都从核对过的规则里来（guides.ts、stations.ts），改了那边的规则，这里要一起改。
// 第 3 站（在读）按学期排；第 9 站（升学）看留在本校还是换学校。这两站的步骤在 lib/small.ts 里算，这里只放文字。

export interface SmallText {
  key: string;
  /** 现在要做的，或者在等的 */
  now: string;
  /** 办完以后怎么说 */
  did: string;
  /** 按钮上的字：说发生了什么 */
  yes: string;
  /** 一两句：现在怎么办 */
  note: string;
  /** UIUC 的人看到的说法，换掉 note；grad 是硕士、博士看到的 */
  uiuc?: string;
  grad?: string;
  /** 还没轮到的时候，右边写大概什么时候 */
  w?: string;
  /** 等别人的：现在不用做什么 */
  wait?: boolean;
  /** 是个好消息：盖哪个章，能告诉爸妈（milestones.ts） */
  seal?: string;
  /** 以前首页上那三条待办的第几条：勾过的算办过 */
  old?: number;
}

export const SMALL: Record<number, SmallText[]> = {
  1: [
    { key: 'i20', now: '等 I-20', did: 'I-20 到了', yes: '到了', wait: true, seal: 'i20', old: 0, note: '到手先核对姓名、生日、专业和起止日期。有错马上请学校改，没错就签字。' },
    { key: 'fee', now: '缴 SEVIS 费', did: 'SEVIS 费缴了', yes: '缴了', w: '面签之前', note: '350 美元。收据存好，面签和入境时都可能要看。' },
    { key: 'book', now: '约面签', did: '面签约好了', yes: '约好了', old: 1, note: '先填 DS-160，再约时间。一般要在国籍国或居住国约。' },
    { key: 'visa', now: '去面签', did: '签证过了', yes: '过了', seal: 'visa', note: '带护照、I-20、SEVIS 收据和资金证明。部分理工科会被行政审查，可能多等 30 天以上。' }
  ],
  2: [
    { key: 'arrive', now: '去学校', did: '到学校了', yes: '到了', seal: 'arrived', w: '开学前 30 天内', note: '最早开学前 30 天能入境。I-20 和录取信随身带，不要托运。' },
    { key: 'i94', now: '存好 I-94', did: 'I-94 存好了', yes: '存好了', w: '入境以后', old: 2, note: '在 CBP 的 I-94 网站查到自己的入境记录，看清类别是 F-1，存一份。' },
    { key: 'checkin', now: '去报到', did: '报到完了', yes: '报到了', seal: 'checkin', old: 0, w: '学校通知的那天', note: '按学校通知的日期，去国际学生办公室报到。报到以后，学生身份的记录才生效。', uiuc: '按学校通知的日期，在 iSTART 里办，顺便登记在美国的住址。' },
    { key: 'credits', now: '注册满学分', did: '学分注册满了', yes: '注册满了', old: 1, note: '要注册满全日制的学分。网课选多了，可能凑不够。', uiuc: '每学期至少 12 学分，网课只有一门能算进去。', grad: '每学期至少 8 学分。有助教、助研的另有规定，先问 ISSS。' }
  ],
  4: [
    { key: 'offer', now: '找实习', did: '拿到 offer 了', yes: '拿到了', seal: 'offer', note: '要和专业直接相关，而且先读满一学年。', uiuc: '要和专业直接相关，而且先连续读满秋季和春季两个学期。' },
    { key: 'adv', now: '找学业导师谈', did: '和导师谈过了', yes: '谈过了', note: '实习算学业的一部分，要导师同意。' },
    { key: 'cpt', now: '交 CPT 申请', did: 'CPT 申请交了', yes: '交了', old: 0, w: '开工前两周', note: '向学校交，附上 offer。', uiuc: '在 iSTART 交，附上 offer。导师会收到邮件，填他的那部分。' },
    { key: 'i20', now: '等新 I-20', did: '带 CPT 的 I-20 到了', yes: '到了', wait: true, seal: 'approved', old: 1, w: '学校处理完', note: '到手之前不能上班，早一天也不行。', uiuc: '大约 10 个工作日。到手之前不能上班，早一天也不行。' },
    { key: 'work', now: '去实习', did: '实习结束了', yes: '结束了', w: 'I-20 上写的日期', note: '只能在 I-20 写明的日期里上班。全职的加起来别满 12 个月，满了就不能再申请 OPT。' }
  ],
  5: [
    { key: 'asked', now: '向学校要新 I-20', did: '新 I-20 的申请交了', yes: '交了', old: 0, note: '找国际学生办公室申请。要选 OPT 从哪天开始：毕业后 60 天内，哪天都行。', uiuc: '在 iSTART 申请，缴 100 美元。要选 OPT 从哪天开始：毕业后 60 天内，哪天都行。' },
    { key: 'i20', now: '等新 I-20', did: '新 I-20 到了', yes: '到了', wait: true, w: '学校处理完', note: '到手后核对、签字。', uiuc: '学校最多 10 个工作日。到手后核对、签字。' },
    { key: 'filed', now: '交 I-765', did: 'I-765 交了', yes: '交了', old: 1, seal: 'filed', w: '30 天以内', note: '网上交，470 美元。新 I-20 签发后 30 天内，USCIS 要收到。' },
    { key: 'receipt', now: '等收据', did: '收据到了', yes: '收到了', wait: true, w: '交了以后两三周', note: '一般两三周，USCIS 会发 Notice of Action。' },
    { key: 'approved', now: '等批准', did: 'OPT 批了', yes: '批了', wait: true, seal: 'approved', w: '交了以后几个月', note: '平均最长 120 天，最近常常更久。' },
    { key: 'card', now: '等 EAD 卡', did: 'EAD 卡到了', yes: '到了', wait: true, seal: 'ead', w: '批准以后', note: '会寄到申请里写的美国地址。' }
  ],
  6: [
    { key: 'offer', now: '找工作', did: '工作定了', yes: '定了', seal: 'offer', note: '每周至少 20 小时、和专业相关的才算。没工作的日子，累计不能超过 90 天。' },
    { key: 'start', now: '第一天上班', did: '开始上班了', yes: '开始了', seal: 'started', note: '卡到手、也到了卡上的开始日期，才能开始。' },
    { key: 'report', now: '报告雇主', did: '雇主报告了', yes: '报告了', old: 1, w: '上班后 10 天内', note: '上班后 10 天以内告诉学校。不报告，会一直算你没工作。', uiuc: '上班后 10 天以内，在 iSTART 里报告，附上 EAD 卡的复印件。' },
    { key: 'ext', now: '和公司谈延期', did: '和公司谈好延期了', yes: '谈好了', w: '到期前 90 天起', note: 'EAD 到期前 90 天起能交。先问公司加没加入 E-Verify。' },
    { key: 'h1b', now: '问公司抽不抽 H-1B', did: '公司答应帮你抽了', yes: '答应了', w: '3 月之前', note: '每年 3 月登记，只能由公司来办。最好前一年秋冬就问清楚。' }
  ],
  7: [
    { key: 'i983', now: '和公司填 I-983', did: 'I-983 填好了', yes: '填好了', old: 1, note: '一份培训计划，要和公司一起填。先确认专业在 STEM 名单里，公司也加入了 E-Verify。' },
    { key: 'asked', now: '要 STEM 的新 I-20', did: '新 I-20 的申请交了', yes: '交了', note: '找国际学生办公室申请，附上填好的 I-983。', uiuc: '在 iSTART 申请，附上填好的 I-983。' },
    { key: 'i20', now: '等新 I-20', did: '新 I-20 到了', yes: '到了', wait: true, w: '学校处理完', note: '到手后 60 天内，要交延期的 I-765。', uiuc: '学校最多 10 个工作日。到手后 60 天内，要交延期的 I-765。' },
    { key: 'filed', now: '交延期的 I-765', did: '延期的 I-765 交了', yes: '交了', old: 2, seal: 'filed', w: '60 天以内', note: '拿到新 I-20 后 60 天内，而且要在 EAD 到期之前。' },
    { key: 'approved', now: '等批准', did: '延期批了', yes: '批了', wait: true, seal: 'approved', w: '交了以后几个月', note: '等的时候可以接着上班，最多 180 天。' },
    { key: 'card', now: '等新的 EAD 卡', did: '新的 EAD 卡到了', yes: '到了', wait: true, w: '批准以后', note: '会寄到申请里写的美国地址。' }
  ],
  8: [
    { key: 'ask', now: '问公司帮不帮你抽', did: '公司答应帮你抽了', yes: '答应了', old: 0, note: '提前问，别等到 3 月。' },
    { key: 'reg', now: '等公司登记', did: '公司登记好了', yes: '登记了', wait: true, seal: 'registered', old: 1, w: '3 月', note: '3 月由公司在 USCIS 网上登记，你不用自己办。' },
    { key: 'sel', now: '等抽签结果', did: '抽中了', yes: '抽中了', wait: true, seal: 'selected', w: '3 月底前后', note: '3 月底前后出，会通知到公司。' },
    { key: 'appr', now: '等 H-1B 批准', did: 'H-1B 批了', yes: '批了', wait: true, w: '4 月以后', note: '公司 4 月起递正式申请。批了以后，最早 10 月 1 日生效。' }
  ],
  9: [
    { key: 'admit', now: '等录取', did: '录取了', yes: '录取了', wait: true, seal: 'admitted', note: '还没选学校的，先去选：截止日和大概什么时候出结果，都会排好。' },
    { key: 'where', now: '定下去哪所', did: '去哪所定了', yes: '定了', note: '留在本校和换学校，办的东西不一样。' },
    // 留在本校
    { key: 'new', now: '办新项目的 I-20', did: '新 I-20 办好了', yes: '办好了', seal: 'newi20', w: '毕业后 60 天内', note: '找国际学生办公室。', uiuc: '本科接着读研的，先问 ISSS 用哪张表。', grad: '在 iSTART 交 Change of Graduate Program。' },
    { key: 'begin', now: '新学期开学', did: '开学了', yes: '开学了', w: '毕业后 5 个月内', note: '开学以后，注册满全日制的学分。' },
    // 换学校
    { key: 'out', now: '把记录转到新学校', did: '转出办好了', yes: '办好了', w: '毕业后 60 天内', note: '找现在的学校办，附上录取信和新学校的 SEVIS 代码。', uiuc: '在 iSTART 交 Transfer Out，附上录取信和新学校的 SEVIS 代码。' },
    { key: 'newi20', now: '等新学校的 I-20', did: '新学校的 I-20 到了', yes: '到了', wait: true, seal: 'newi20', w: '转过去以后', note: '记录转过去以后，由新学校出。' },
    { key: 'report', now: '去新学校报到', did: '报到完了', yes: '报到了', old: 2, w: '开学后 15 天内', note: '开学后 15 天以内。' }
  ]
};

/** 最后一步办完以后，线流到哪。没有下一大站的，写终点 */
export const FINISH: Record<number, { name: string; seal: string }> = {
  8: { name: '工作签证到手', seal: 'H-1B 批了' },
  9: { name: '新的学位开始了', seal: '新的学位' }
};

/** 从这一站走出去时落的章，和“到下一站发生了什么”说的不是一回事的 */
export const SEAL_OUT: Record<number, string> = { 4: '实习结束', 7: '延期办好' };

/** 到每一大站之前发生的那件事：“其实已经走到更后面了”里点的就是它。seal 是换票时落下的章 */
export const FACTS: Record<number, { t: string; seal: string }> = {
  1: { t: '拿到录取了', seal: '录取' },
  2: { t: '签证过了', seal: '签证通过' },
  3: { t: '报到完了', seal: '报到完成' },
  4: { t: '找到实习了', seal: '实习 offer' },
  5: { t: '开始办 OPT 了', seal: '开始办 OPT' },
  6: { t: 'EAD 卡到了', seal: 'EAD 到手' },
  7: { t: '开始办 STEM 延期了', seal: '开始延期' },
  8: { t: '公司要帮我抽签了', seal: '要抽签了' },
  9: { t: '下一个学位录取了', seal: '录取' }
};
