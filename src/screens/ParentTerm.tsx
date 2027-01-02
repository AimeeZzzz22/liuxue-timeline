// 爸妈版：这学期学校的日子，整个学期的。首页上只放接下来的三个。
import { Header, Source } from '../components/Parts';
import { TermDays } from '../components/There';
import { useParentNow } from '../lib/parentday';
import { useIsPreview } from '../lib/store';

export function ParentTerm() {
  const preview = useIsPreview(), { school, there, ctx } = useParentNow(), t = ctx.term;
  if (!t) return null;
  return (
    <div className="screen parent">
      <Header title="这学期学校的日子" sub={(preview ? '爸妈版预览 · ' : '') + `${school.short} · ${t.name}`} />
      <div className="scroll">
        <div className="ph-card">
          <span className="ph-mut">点一个日子，看和您有什么关系。</span>
          <TermDays days={t.days} today={there?.day ?? ctx.today} />
        </div>
        <div className="sources"><Source name={t.source.name} url={t.source.url} on={t.on} /></div>
      </div>
    </div>
  );
}
