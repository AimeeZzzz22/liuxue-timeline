// 报告内容过时或有错。只发"哪一页、写了什么、可选的链接"，不带任何个人信息。
import { useState } from 'react';
import { Header } from '../components/Parts';
import { sendReport } from '../lib/report';
import { SFX } from '../lib/sound';
import { useNav } from '../nav';

export function Report({ place }: { place: string }) {
  const nav = useNav();
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [state, setState] = useState<'edit' | 'sending' | 'done' | 'offline' | 'busy'>('edit');
  const ready = body.trim().length >= 5;

  const send = async () => {
    if (!ready || state === 'sending') return;
    setState('sending');
    const r = await sendReport(place, body, link);
    if (r === 'ok') { setState('done'); SFX.chime(); }
    else setState(r === 'busy' ? 'busy' : 'offline');
  };

  if (state === 'done') {
    return (
      <div className="screen">
        <Header title="收到了" sub={place} />
        <div className="scroll">
          <div className="card pad">
            <span className="card-title">谢谢你告诉我们</span>
            <span>我们会对照官方页面核实。确认之后会改掉这一处，并更新页面上的“核对于”日期。</span>
          </div>
          <button className="primary pressable" onClick={nav.back}>好的</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <Header title="告诉我们哪里不对" sub={place} />
      <div className="scroll">
        <span className="label">哪里不对，或者现在应该是什么</span>
        <textarea value={body} maxLength={600} onChange={(e) => { setBody(e.target.value); if (state !== 'edit') setState('edit'); }} placeholder="比如：申请费已经涨了；学校现在要求先做另一件事…" aria-label="哪里不对" />
        <span className="label">官方页面的链接（可选）</span>
        <input type="url" value={link} maxLength={300} onChange={(e) => setLink(e.target.value)} placeholder="https://" aria-label="官方页面的链接" inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck={false} />

        {state === 'offline' && <div className="alert is-bad"><span><b>没有发出去</b><small>可能是网络不好。你写的内容还在，可以再试一次。</small></span></div>}
        {state === 'busy' && <div className="alert"><span><b>今天收到的报告太多了</b><small>你写的内容还在，请明天再发一次。</small></span></div>}

        <button className="primary pressable" disabled={!ready || state === 'sending'} onClick={send}>{state === 'sending' ? '正在发送…' : '发送'}</button>
        <p className="footnote">只会发送这一页的名字和你写的内容，不带你的学校、日期或任何个人信息。请不要在这里写自己的证件号码。</p>
      </div>
    </div>
  );
}
