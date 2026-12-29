import { useEffect, useState } from 'react';
import { Flag, People, Person } from './components/Icons';
import { SheetHost } from './components/Sheet';
import { schoolById } from './content/schools';
import { setSoundOn } from './lib/sound';
import { useProfile } from './lib/store';
import { Navigator, type Route } from './nav';
import { Ask } from './screens/Ask';
import { Detail } from './screens/Detail';
import { Family } from './screens/Family';
import { Home } from './screens/Home';
import { Remind } from './screens/Remind';
import { RouteScreen } from './screens/RouteScreen';
import { Rumors } from './screens/Rumors';
import { Me } from './screens/Me';
import { ParentHome } from './screens/ParentHome';
import { Setup } from './screens/Setup';
import { ParentCard } from './screens/ParentCard';
import { Share } from './screens/Share';
import { Welcome } from './screens/Welcome';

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
        {tab === 'family' && <Family />}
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
  if (r.name === 'share') return <Share />;
  if (r.name === 'parent') return <ParentHome />;
  if (r.name === 'card') return <ParentCard station={r.station} k={r.key} />;
  if (r.name === 'ask') return <Ask />;
  if (r.name === 'rumors') return <Rumors />;
  if (r.name === 'welcome') return <Welcome />;
  if (r.name === 'remind') return <Remind />;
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
  useEffect(() => setSoundOn(p.sound), [p.sound]);
  return (
    <div className="app">
      <SheetHost>
        <Navigator root={<Root />} render={render} />
      </SheetHost>
    </div>
  );
}
