// 工具：出入境前检查。按"哪天回美国"和证件有效期里填的日期，逐项判断够不够。
import { DateRow, Mark } from '../components/Fields';
import { Header, Source } from '../components/Parts';
import { GUIDES_VERIFIED_ON } from '../content/guides';
import { schoolById } from '../content/schools';
import { todayLocal } from '../lib/dates';
import { SFX, haptic } from '../lib/sound';
import { setTrip, useProfile } from '../lib/store';
import { defaultTripMode, tripChecks, type TripMode } from '../lib/tools';
import { useNav } from '../nav';

const MODES: { id: TripMode; label: string }[] = [{ id: 'study', label: '在读' }, { id: 'pending', label: 'OPT 审批中' }, { id: 'opt', label: 'OPT 期间' }];

export function Trip() {
  const p = useProfile();
  const nav = useNav();
  const today = todayLocal();
  const school = schoolById(p.school);
  const mode = p.trip?.mode ?? defaultTripMode(p);
  const back = p.trip?.back;
  const packed = p.trip?.packed ?? {};
  const checks = tripChecks(p, mode, back);
  const count = (s: string) => checks.filter((x) => x.state === s).length;
  const unknown = count('unknown'), fix = count('fix'), ok = count('ok');
  const toggle = (key: string) => { const on = !packed[key]; setTrip({ packed: { ...packed, [key]: on } }); if (on) SFX.tick(); else SFX.untick(); haptic(); };

  return (
    <div className="screen">
      <Header title="出入境前检查" sub="订机票之前先对一遍" />
      <div className="scroll">
        <span className="label">你现在的情况</span>
        <div className="seg" role="radiogroup" aria-label="你现在的情况">
          {MODES.map((m) => <button key={m.id} role="radio" aria-checked={mode === m.id} className={'pressable' + (mode === m.id ? ' is-on' : '')} onClick={() => setTrip({ mode: m.id })}>{m.label}</button>)}
        </div>

        <div className="card pad">
          <DateRow label="打算哪天回到美国" value={back} min={today} onChange={(v) => setTrip({ back: v })} />
        </div>

        <div className="tally">
          {fix > 0 && <span className="chip st-expired">{fix} 项要处理</span>}
          {ok > 0 && <span className="chip st-ok">{ok} 项没问题</span>}
          {unknown > 0 && <span className="chip st-empty">{unknown} 项还判断不了</span>}
        </div>

        <div className="card checks">
          {checks.map((x) => x.state === 'todo' ? (
            <button key={x.key} className="check pressable" role="checkbox" aria-checked={!!packed[x.key]} onClick={() => toggle(x.key)}>
              <Mark state="todo" on={!!packed[x.key]} />
              <span><b>{x.title}</b><small>{x.detail}</small></span>
            </button>
          ) : (
            <div key={x.key} className="check">
              <Mark state={x.state} />
              <span><b>{x.title}</b><small>{x.detail}</small></span>
            </div>
          ))}
        </div>

        {unknown > 0 && <button className="outline pressable" onClick={() => nav.push({ name: 'docs' })}>去填证件有效期</button>}

        <div className="soft-card">
          <span className="soft-title">只去加拿大或墨西哥</span>
          <span>不到 30 天的短途，签证过期了也可能可以直接回来（自动重新生效），但有例外，比如在当地申请了新签证的人。出发前打印好 I-94，并向学校确认。</span>
          {school.covered && <Source name={school.officeName + ' · 出入境'} url="https://isss.illinois.edu/students/f1j1-travel/" on={GUIDES_VERIFIED_ON} />}
        </div>
        <p className="footnote">能不能入境最后由海关决定。这里只帮你核对证件的日期，不是法律意见；拿不准时先问学校国际学生办公室。</p>
      </div>
    </div>
  );
}
