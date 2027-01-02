// 学校层：每所学校自己的要求。目前只收录 UIUC。
// 颜色是按学校公开的品牌色取的近似值，没有使用任何学校的标志。
import type { Place } from '../lib/there';
import { VERIFIED_ON } from './stations';

export interface Theme { primary: string; accent: string; soft: string }

export interface School {
  id: string;
  short: string;
  theme: Theme;
  covered: boolean;
  /** 学校出新 I-20 最多需要几个工作日；没收录的学校不填 */
  i20BusinessDays?: number;
  officeName: string;
  /** 每一站的学校要求和来源页面，按站点 id 索引 */
  notes: Record<number, { text: string; url: string }>;
  /** 硕士、博士看到的学校说明：只写和本科不一样的站，没写的用 notes */
  gradNotes?: Record<number, { text: string; url: string }>;
  /** 给父母看的学校说明，按站点 id 索引 */
  parentNotes: Record<number, string>;
  verifiedOn: string;
  /** 校历里的假期。go 是放假那天，back 是开学前最后一天。过了的自动不出现；新学年的校历出来后要补 */
  breaks?: { id: string; name: string; go?: string; back: string }[];
  /** 开学第一天 */
  termStarts?: string[];
  /** 学期：第一天上课到最后一天考试。f 是秋季，s 是春季。没收进来的学年按大概的月份说；新学年的校历出来后要补 */
  terms?: Record<string, { start: string; end: string }>;
  /** 学校在哪座城市：爸妈那边用来算“孩子那边几点了”。说的是学校，不是孩子的位置 */
  place?: Place;
}

const ISSS = 'https://isss.illinois.edu/students/';

export const SCHOOLS: Record<string, School> = {
  uiuc: {
    id: 'uiuc', short: 'UIUC', covered: true, i20BusinessDays: 10, officeName: 'ISSS 官网', verifiedOn: VERIFIED_ON,
    theme: { primary: '#13294B', accent: '#FF5F05', soft: '#E8EDF4' },
    // 2026–27 学年校历：senate.illinois.edu/academic_calendars/2026-2027ac.pdf，2026-12-30 核对
    breaks: [
      { id: 'win27', name: '寒假，开学前回来', back: '2027-01-18' },
      { id: 'spr27', name: '春假', go: '2027-03-13', back: '2027-03-21' }
    ],
    termStarts: ['2027-01-19'],
    // 天气是美国国家气象局按格子报的，ILX/97,72 是校园所在的那一格
    place: { city: '厄巴纳', tz: 'America/Chicago', lat: 40.11, lon: -88.21, wx: 'ILX/97,72' },
    // 同一份校历，2026-12-31 核对：秋季 8 月 24 日到 12 月 17 日，春季 1 月 19 日到 5 月 13 日
    terms: { f2026: { start: '2026-08-24', end: '2026-12-17' }, s2027: { start: '2027-01-19', end: '2027-05-13' } },
    parentNotes: {
      4: '孩子的学校要求先连续读满秋、春两个学期，才能申请实习许可。',
      5: '孩子的学校出新 I-20 最多需要 10 个工作日，所以要提前开始准备。'
    },
    notes: {
      2: { text: '各类申请都在 iSTART 系统里提交，一般最多需要 10 个工作日。到校后在 iSTART 登记美国地址。', url: ISSS + 'student-forms/' },
      3: { text: '本科秋、春每学期至少 12 学分，只有一门网课（最多 3 学分）可以计入。旅行签字在 iSTART 申请，电子版会发到邮箱。', url: ISSS + 'f1j1-nonimmstatus/' },
      4: { text: '要先连续读满秋、春两个学期。先找学业导师，再在 iSTART 申请，导师批准后约 10 个工作日。学期中一般只能兼职。申请前先向 ISSS 确认。', url: ISSS + 'employment/f1-cpt/' },
      5: { text: '在 iSTART 提交 OPT I-20 申请，学校最多 10 个工作日出新 I-20。新 I-20 签发后 30 天内 USCIS 必须收到申请。不需要工作 offer。', url: ISSS + 'employment/f1-opt/' },
      6: { text: 'OPT 期间旅行签字的有效期是 6 个月，不是 12 个月。雇主信息必须在 iSTART 里向 ISSS 报告；SEVP Portal 不是学校要求的。', url: ISSS + 'f1j1-travel/missed-endorsements/' },
      7: { text: '专业的 CIP 代码印在 I-20 第一页，对照 STEM 清单确认。工作须有薪、每周至少 20 小时，不能自雇。', url: ISSS + 'employment/f1-opt-stem/' },
      9: { text: '换学校：在 iSTART 提交 Transfer Out，附录取信和新学校的 SEVIS 代码。留在本校：研究生用 Change of Graduate Program。一般最多 10 个工作日。', url: ISSS + 'transferring-out/' }
    },
    gradNotes: {
      3: { text: '研究生秋、春每学期至少 8 学分；暑假只有第一个或最后一个学期才要求全日制（4 学分）。有助教、助研或只注册论文学分的另有规定，先问 ISSS。旅行签字在 iSTART 申请，电子版会发到邮箱。', url: ISSS + 'f1j1-nonimmstatus/' }
    }
  },
  other: {
    id: 'other', short: '其他学校', covered: false, officeName: '学校国际学生办公室', verifiedOn: VERIFIED_ON,
    theme: { primary: '#0B5C4F', accent: '#FFD166', soft: '#E1EFEA' },
    notes: {},
    parentNotes: {}
  }
};

export const UNCOVERED_NOTE = '这所学校还没有收录，目前只显示全美通用的规则。学校的具体要求请以国际学生办公室为准。';

export function schoolById(id: string): School {
  return SCHOOLS[id] ?? SCHOOLS.other;
}
