import { useEffect, useState } from 'react';
import { Flag, People, Person } from './components/Icons';
import { schoolById } from './content/schools';
import { useProfile } from './lib/store';
import { Navigator, type Route } from './nav';
import { Detail } from './screens/Detail';
import { Home } from './screens/Home';
import { RouteScreen } from './screens/RouteScreen';
import { Me } from './screens/Me';
import { Setup } from './screens/Setup';
import { Soon } from './screens/Soon';

type Tab = 'route' | 'family' | 'me';

const TABS: { id: Tab; label: string; icon: () => React.JSX.Element }[] = [
  { id: 'route', label: '路线', icon: Flag },
  { id: 'family', label: '家人', icon: People },
  { id: 'me', label: '我的', icon: Person }
];

function Root() {
  const [tab, setTab] = useState<Tab>('route');
  return (
    <>
      <div className="tab-body">
        {tab === 'route' && <Home />}
        {tab === 'family' && <Soon title="家人" lines={['下一批会加上：邀请爸妈、决定他们能看到什么。', '爸妈不用下载 app，在微信里点开链接就能看。']} />}
        {tab === 'me' && <Me />}
      </div>
      <nav className="tabs" aria-label="主导航">
        {TABS.map((t) => (
          <button key={t.id} className={'tab pressable' + (tab === t.id ? ' is-on' : '')} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <t.icon />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}

function render(r: Route) {
  if (r.name === 'route') return <RouteScreen />;
  if (r.name === 'setup') return <Setup />;
  return <Detail id={r.id} />;
}

export function App() {
  const p = useProfile();
  const theme = schoolById(p.school).theme;
  useEffect(() => {
    const el = document.documentElement.style;
    el.setProperty('--primary', theme.primary);
    el.setProperty('--accent', theme.accent);
    el.setProperty('--soft', theme.soft);
  }, [theme]);
  return (
    <div className="app">
      <Navigator root={<Root />} render={render} />
    </div>
  );
}
