// "最近流传的说法"：家长在文章里常看到的说法，和我们核实后的结论。由团队维护，不用 AI 判断。
// 每条必须写明状态和来源。source 只写名称：这几条我们手上没有确认过的官方链接，不放猜出来的网址。
// stations：这条说法和哪几站有关；孩子正好在这一站时，会排在前面并标出来。
export type Verdict = 'true' | 'stayed' | 'proposed' | 'partial';

export interface Rumor {
  id: string;
  claim: string;
  verdict: Verdict;
  label: string;
  fact: string;
  impact: string;
  source: string;
  stations: number[];
}

export const RUMORS_VERIFIED_ON = '2026-12-29';

export const RUMORS: Rumor[] = [
  { id: 'opt-fee', claim: 'OPT 要额外收几万美元', verdict: 'proposed', label: '只是提案，没有生效', fact: '这是 2026 年 10 月公布的一份提案，还在走程序，没有生效。提案里这笔费用由学校承担。', impact: '现在申请 OPT 不受影响。', source: '联邦公报', stations: [5, 6, 7] },
  { id: 'ds', claim: '学生签证要改成固定期限', verdict: 'stayed', label: '已被法院叫停', fact: '这条规定在 2026 年 11 月被联邦法院撤销，目前仍按原来的办法执行。', impact: '暂时没有变化。', source: '法院裁定', stations: [3, 5] },
  { id: 'cpt', claim: 'CPT 实习被大幅收紧', verdict: 'stayed', label: '已被法院暂停', fact: '2026 年 8 月发布的两份通告，在 11 月被法院暂停执行。各学校的做法可能不同。', impact: '以学校国际学生办公室的要求为准。', source: '法院裁定、学校官网', stations: [4] },
  // 这一条只找到二手来源，所以标成"说法不完整"。找到官方原文之前不要改成别的结论。
  { id: 'h1b-fee', claim: 'H-1B 要交十万美元', verdict: 'partial', label: '说法不完整', fact: '确实有这项收费，但据报道不适用于已经在美国、转换身份的人。这一点我们还没有找到官方原文。', impact: '多数留学生毕业后属于在美国境内转身份。', source: '媒体报道，待官方确认', stations: [8] },
  { id: 'h1b-wage', claim: 'H-1B 抽签改成按工资高低', verdict: 'true', label: '属实，已经生效', fact: '抽签改成了按工资水平加权，工资级别高的中签机会更大。', impact: '走到抽签那一站时，会按新规则说明。', source: 'USCIS', stations: [8] }
];
