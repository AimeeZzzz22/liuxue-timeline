// 名词表。孩子版和爸妈版是同一批词；爸妈版多一层解释。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Fold } from '../components/Accordion';
import { Search as SearchIcon } from '../components/Icons';
import { Header } from '../components/Parts';
import { TERMS } from '../content/glossary';
import { norm } from '../lib/search';
import { useIsPreview, useViewProfile } from '../lib/store';

export function Glossary({ parent = false, focus }: { parent?: boolean; focus?: string }) {
  const p = useViewProfile();
  const preview = useIsPreview();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(focus ?? null);
  const root = useRef<HTMLDivElement>(null);
  // 和现在这一站有关的词排在前面
  const list = useMemo(() => {
    const key = norm(q);
    const hit = TERMS.filter((t) => !key || norm(t.term + t.cn + t.kid + t.parent).includes(key));
    return [...hit].sort((a, b) => Number(b.stations.includes(p.current)) - Number(a.stations.includes(p.current)));
  }, [q, p.current]);
  useEffect(() => {
    if (!focus || !root.current) return;
    // 只滚这一页自己的滚动区。不用 scrollIntoView：它会连外层一起滚，把整个 app 顶上去
    const t = setTimeout(() => {
      const sc = root.current, el = sc?.querySelector(`[data-term="${focus}"]`);
      if (!sc || !el) return;
      const a = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
      sc.scrollTop += a.top - b.top - Math.max(0, (b.height - a.height) / 2);
    }, 360);
    return () => clearTimeout(t);
  }, [focus]);

  return (
    <div className={'screen' + (parent ? ' parent' : '')}>
      <Header title="名词表" sub={parent ? (preview ? '爸妈版预览 · ' : '') + '孩子说的这些词是什么意思' : '看不懂的词，先来这里查'} />
      <div className="scroll" ref={root}>
        <label className="search">
          <SearchIcon />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜一个词，比如 EAD、宽限期" aria-label="搜索名词" enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
        </label>
        {list.map((t) => (
          <div key={t.id} data-term={t.id}>
            <Fold open={open === t.id} onToggle={() => setOpen(open === t.id ? null : t.id)} head={<span className="term-head"><b>{t.term}</b><small>{t.cn}{t.stations.includes(p.current) ? ' · 现在这一站会遇到' : ''}</small></span>}>
              <span>{parent ? t.parent : t.kid}</span>
            </Fold>
          </div>
        ))}
        {list.length === 0 && <div className="card pad"><span className="card-title">没有找到</span><span>换一个词试试。</span></div>}
        <p className="footnote">这里的解释是为了方便理解，不是法律上的定义。具体情况以学校国际学生办公室和官方页面为准。</p>
      </div>
    </div>
  );
}
