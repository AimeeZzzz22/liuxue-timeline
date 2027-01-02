// 身份说明：F-1 身份本身，和毕业后的几条路。孩子版和爸妈版同一批内容，爸妈版用更平常的话。
import { useState } from 'react';
import { Fold } from '../components/Accordion';
import { Header } from '../components/Parts';
import { F1_BASICS, PATHS, STATUS_SOURCES, STATUS_VERIFIED_ON } from '../content/status';
import { fmtShortCN } from '../lib/dates';
import { useIsPreview } from '../lib/store';

export function Status({ parent = false }: { parent?: boolean }) {
  const preview = useIsPreview();
  const [open, setOpen] = useState<string | null>('visa');
  return (
    <div className={'screen' + (parent ? ' parent' : '')}>
      <Header title={parent ? '孩子在美国是什么身份' : '身份说明'} sub={parent ? (preview ? '爸妈版预览 · ' : '') + '合不合法、能待多久、以后有哪些路' : 'F-1 身份本身，和毕业后的几条路'} />
      <div className="scroll">
        <section>
          <div className="section-head"><h2>{parent ? '学生身份（F-1）' : 'F-1 身份本身'}</h2></div>
          {F1_BASICS.map((x) => (
            <Fold key={x.id} open={open === x.id} onToggle={() => setOpen(open === x.id ? null : x.id)} head={x.title}><span>{parent ? x.parent : x.kid}</span></Fold>
          ))}
        </section>
        <section>
          <div className="section-head"><h2>毕业后的几条路</h2><span className="small muted">前四步通常一步接一步</span></div>
          <div className="card pad">
            <ol className="how path-list">
              {PATHS.map((x) => <li key={x.id}><b>{x.title}</b><span>{parent ? x.parent : x.kid}</span></li>)}
            </ol>
          </div>
        </section>
        <div className="sources">
          {STATUS_SOURCES.map((s) => s.url
            ? <a key={s.name} className="source" href={s.url} target="_blank" rel="noopener noreferrer">来源：{s.name} · <span className="nb">核对于 {fmtShortCN(STATUS_VERIFIED_ON)}</span></a>
            : <span key={s.name} className="source-plain">来源：{s.name} · <span className="nb">核对于 {fmtShortCN(STATUS_VERIFIED_ON)}</span></span>)}
        </div>
        <p className="footnote">这里只讲大的规则，不是法律意见，也不替代律师。每个人的情况不一样，尤其是工作签证和绿卡，办之前要问学校、雇主的律师或移民律师。</p>
      </div>
    </div>
  );
}
