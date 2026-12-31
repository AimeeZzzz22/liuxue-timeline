// 可以分享给爸妈的内容。ready 为 false 的项对应的功能还没做，界面上不显示；做好之后改成 true。
export interface ShareItem { key: string; label: string; note: string; ready: boolean }

export const SHARE_ITEMS: ShareItem[] = [
  { key: 'deadlines', label: '截止日期和进度', note: '最晚哪天、还剩几天、这一站走完了几小步。不会说是哪一步', ready: true },
  { key: 'status', label: '申请状态', note: '比如"已递交，等待审批"', ready: false },
  { key: 'safety', label: '报平安', note: '你最近一次报平安的时间。不显示位置，3 天后自动消失', ready: true },
  { key: 'unemployment', label: '失业天数', note: 'OPT 期间累计失业了几天', ready: false },
  { key: 'jobsearch', label: '找工作的进展', note: '', ready: false }
];

export const ALWAYS_SHARED = '当前阶段';
