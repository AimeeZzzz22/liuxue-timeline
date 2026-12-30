// 孩子这边的搜索。只在我们整理好的内容里找，不联网，不用 AI。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chevron, Search as SearchIcon } from '../components/Icons';
import { Header } from '../components/Parts';
import { buildIndex, search, splitMarks } from '../lib/search';
import { useProfile } from '../lib/store';
import { useNav } from '../nav';

const TRY = ['I-765', '旅行签字', '失业天数', '加急', '开始日期', '照片', 'I-983', '网课'];

function Marked({ text, q }: { text: string; q: string }) {
  return <>{splitMarks(text, q).map((x, i) => (x.hit ? <mark key={i}>{x.s}</mark> : x.s))}</>;
}

export function Search({ q0 = '' }: { q0?: string }) {
  const p = useProfile();
  const nav = useNav();
  const [q, setQ] = useState(q0);
  const input = useRef<HTMLInputElement>(null);
  const index = useMemo(() => buildIndex(p.school), [p.school]);
  const hits = useMemo(() => search(q, index), [q, index]);
  // 等页面滑进来再把光标放进去，不然键盘弹出会和滑动抢
  useEffect(() => { const t = setTimeout(() => { if (!q0) input.current?.focus(); }, 380); return () => clearTimeout(t); }, [q0]);
  const asked = q.trim();

  return (
    <div className="screen">
      <Header title="搜一搜" sub="在整理好的内容里找，不联网" />
      <div className="scroll">
        <label className="search">
          <SearchIcon />
          <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="比如 I-765、旅行签字、加急" aria-label="搜索" enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
        </label>

        {!asked && (
          <>
            <span className="label">试试这些</span>
            <div className="try">{TRY.map((t) => <button key={t} className="pressable" onClick={() => setQ(t)}>{t}</button>)}</div>
            <div className="card list">
              <button className="nav-row pressable" onClick={() => nav.push({ name: 'glossary' })}><span><b>名词表</b><small>看不懂的词，先来这里查</small></span><Chevron /></button>
            </div>
          </>
        )}

        {asked && hits.length > 0 && <span className="label">找到 {hits.length} 条{hits.length === 40 ? '以上，可以多打几个字' : ''}</span>}
        {hits.map((h) => {
          const body = <><span className="hit-top"><span className="chip chip-soft">{h.kind}</span>{h.go && <Chevron />}</span><b><Marked text={h.title} q={asked} /></b>{h.text && <span className="t"><Marked text={h.text} q={asked} /></span>}</>;
          return h.go
            ? <button key={h.id} className="card hit pressable" onClick={() => nav.push(h.go!)}>{body}</button>
            : <div key={h.id} className="card hit">{body}</div>;
        })}

        {asked && hits.length === 0 && (
          <div className="card pad">
            <span className="card-title">没有找到“{asked}”</span>
            <span>换一个说法试试，或者只打关键词。这里只收录我们核对过的内容，没有收录的不代表不存在。</span>
          </div>
        )}
        {asked && <button className="report-link pressable" onClick={() => nav.push({ name: 'report', place: `搜索：${asked}`.slice(0, 80) })}>没找到想要的？告诉我们该补什么</button>}
        <p className="footnote">这里的内容是整理好的说明，不是法律意见。具体情况以学校国际学生办公室和官方页面为准。</p>
      </div>
    </div>
  );
}
