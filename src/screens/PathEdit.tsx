// 出票之后改路线：和第一次打开时同一个选法。保存后路线上的站跟着变。
import { useEffect, useRef, useState } from 'react';
import { Header } from '../components/Parts';
import { PathPicker } from '../components/PathPicker';
import { todayLocal } from '../lib/dates';
import { pathChain, pathDone, type PathAnswers } from '../lib/path';
import { applyPath } from '../lib/progress';
import { SFX, haptic } from '../lib/sound';
import { update, useProfile } from '../lib/store';
import { useNav } from '../nav';

export function PathEdit() {
  const p = useProfile();
  const nav = useNav();
  // 从现在存的路线开始；老用户没存过，就从头选
  const [path, setPath] = useState<PathAnswers>(() => p.path
    ? { level: p.path.level, after: p.path.after, next: p.path.next, stem: p.path.after === 'work' ? (p.stem ? 'yes' : 'no') : undefined }
    : {});
  const box = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const done = pathDone(path);
  const chain = pathChain(path);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = box.current;
    if (!el) return;
    const t = setTimeout(() => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }), 260);
    return () => clearTimeout(t);
  }, [path]);

  const save = () => {
    if (!done) return;
    SFX.tick();
    haptic();
    update(applyPath(p, path, todayLocal()));
    nav.back();
  };

  return (
    <div className="screen">
      <Header title="改路线" sub="点雾里的那一条就能换" />
      <div className="scroll" ref={box}>
        <PathPicker value={path} onChange={setPath} />
        {done && (
          <div className="card pad pp-result">
            <span className="card-title">改完之后的路线</span>
            <span className="pp-chain">{chain.map((t, i) => <span key={i}><b>{t}</b>{i < chain.length - 1 && <i aria-hidden="true">→</i>}</span>)}</span>
            <span className="small muted">保存后路线上的站会跟着变。盖过的章都留着；如果现在这一站变了，这一站勾过的待办会清空。</span>
          </div>
        )}
      </div>
      <div className="footer">
        <button className="primary pressable" disabled={!done} onClick={save}>{done ? '保存' : '选完再保存'}</button>
      </div>
    </div>
  );
}
