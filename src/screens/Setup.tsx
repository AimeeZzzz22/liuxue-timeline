import { useState } from 'react';
import { DateInput } from '../components/Calendar';
import { Header } from '../components/Parts';
import { SCHOOLS } from '../content/schools';
import { fmtCN, optWindow, todayLocal } from '../lib/dates';
import { inferCurrent, moveTo, visibleStations } from '../lib/progress';
import { update, useProfile } from '../lib/store';
import { useNav } from '../nav';

type Stem = 'yes' | 'no' | 'unsure';
const STEM_OPTIONS: [Stem, string][] = [['yes', '是'], ['no', '不是'], ['unsure', '不确定']];
const STEM_NOTE: Record<Stem, string> = {
  yes: '路线里会包含 STEM OPT 延期这一站。',
  no: '路线里不包含 STEM OPT 延期。',
  unsure: '看 I-20 第一页的 CIP 代码，对照 STEM 清单确认。先按不是来算，随时可以改。'
};

export function Setup() {
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();
  const [step, setStep] = useState<1 | 2>(1);
  const [school, setSchool] = useState(p.demo ? 'uiuc' : p.school);
  const [end, setEnd] = useState(p.demo ? '' : p.programEnd);
  const [stem, setStem] = useState<Stem>(p.demo ? 'yes' : p.stem ? 'yes' : 'no');
  const [current, setCurrent] = useState<number | null>(p.demo ? null : p.current);

  const isStem = stem === 'yes';
  // 和首页用同一套规则：继续读书的路线没有工作那几站，多一站“毕业后升学”
  const list = visibleStations({ ...p, stem: isStem });
  const win = end ? optWindow(end) : null;
  const guess = end ? inferCurrent(end, today) : 3;
  const picked = current !== null && list.some((s) => s.id === current) ? current : guess;

  const finish = () => {
    // 换了毕业日期，等于换了一个项目：之前的勾选和日期不再适用。只是换站的话，都留着
    const same = !p.demo && p.programEnd === end;
    const from = { ...p, stem: isStem, checked: same ? p.checked : {}, small: same ? p.small : undefined, stamps: p.demo ? [] : p.stamps, took: p.demo ? undefined : p.took, ...(p.demo ? { current: list[0].id } : {}) };
    update({
      school, programEnd: end, stem: isStem, demo: false,
      ...moveTo(from, picked).patch,
      checked: same ? p.checked : {},
      small: same ? p.small : undefined,
      nag: same ? p.nag : undefined,
      i20Issued: same ? p.i20Issued : undefined,
      doneWhen: p.demo ? {} : p.doneWhen,
      stamps: p.demo ? [] : p.stamps,
      // 看示例时点过的几件事，是按示例的毕业日期算的，不能带过来
      ...(p.demo ? { docs: undefined, jobs: undefined, events: undefined, app: undefined, plan: undefined, trip: undefined, calendar: undefined } : {})
    });
    nav.back();
  };

  return (
    <div className="screen">
      <Header title={step === 1 ? '先告诉我们三件事' : '你现在走到哪一站'} sub={step === 1 ? '一分钟，之后随时可以改' : '我们按日期猜了一个，不对就改'} />
      <div className="scroll">
        <div className="steps" role="img" aria-label={`第 ${step} 步，共 2 步`}><i className="is-on" /><i className={step === 2 ? 'is-on' : ''} /></div>

        {step === 1 ? (
          <>
            <span className="label">你的学校</span>
            <div className="card choices" role="radiogroup" aria-label="你的学校">
              {Object.values(SCHOOLS).map((s) => (
                <button key={s.id} className={'choice pressable' + (school === s.id ? ' is-on' : '')} role="radio" aria-checked={school === s.id} onClick={() => setSchool(s.id)}>
                  <span><b>{s.short}</b><small>{s.covered ? '已收录学校要求' : '暂时只显示全美通用的规则'}</small></span>
                  <i />
                </button>
              ))}
            </div>

            <span className="label">项目结束日期</span>
            <div className="card field col">
              <small>看 I-20 第一页的 Program End Date</small>
              <DateInput label="项目结束日期" value={end || undefined} onChange={(v) => setEnd(v ?? '')} />
            </div>

            <span className="label">你的专业是 STEM 吗</span>
            <div className="seg" role="radiogroup" aria-label="你的专业是 STEM 吗">
              {STEM_OPTIONS.map(([v, text]) => (
                <button key={v} className={'pressable' + (stem === v ? ' is-on' : '')} role="radio" aria-checked={stem === v} onClick={() => setStem(v)}>{text}</button>
              ))}
            </div>
            <span className="hint">{STEM_NOTE[stem]}</span>

            <div className="soft-card">
              <span className="soft-title">我们会替你算好</span>
              <div className="kv"><span>OPT 最早可以递交</span><b>{win ? fmtCN(win.earliest) : '填了日期就能算'}</b></div>
              <div className="kv"><span>OPT 最晚必须递交</span><b>{win ? fmtCN(win.latest) : '填了日期就能算'}</b></div>
              <div className="kv"><span>你的路线</span><b>共 {list.length} 站</b></div>
            </div>
          </>
        ) : (
          <div className="card choices" role="radiogroup" aria-label="你现在走到哪一站">
            {list.map((s, i) => (
              <button key={s.id} className={'choice pressable' + (picked === s.id ? ' is-on' : '')} role="radio" aria-checked={picked === s.id} onClick={() => setCurrent(s.id)}>
                <span><b>第 {i + 1} 站 · {s.name}</b><small>{s.goal}</small></span>
                <i />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="footer">
        {step === 1 ? (
          <button className="primary pressable" disabled={!end} onClick={() => setStep(2)}>{end ? '下一步' : '先填项目结束日期'}</button>
        ) : (
          <>
            <button className="primary pressable" onClick={finish}>生成我的路线</button>
            <button className="text-btn pressable" onClick={() => setStep(1)}>上一步</button>
          </>
        )}
      </div>
    </div>
  );
}
