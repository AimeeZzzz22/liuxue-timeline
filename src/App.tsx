import { useEffect, useMemo, useState } from 'react';
import { Flag, People, Person } from './components/Icons';
import { SheetHost } from './components/Sheet';
import { schoolById } from './content/schools';
import { readLink, snapshotToProfile, type LinkKind, type Snapshot } from './lib/snapshot';
import { setSoundOn } from './lib/sound';
import { ViewProfile, useProfile } from './lib/store';
import { Navigator, type Route } from './nav';
import { Ask } from './screens/Ask';
import { Detail } from './screens/Detail';
import { Family } from './screens/Family';
import { Home } from './screens/Home';
import { Me } from './screens/Me';
import { ParentCard } from './screens/ParentCard';
import { ParentHome } from './screens/ParentHome';
import { Remind } from './screens/Remind';
import { RouteScreen } from './screens/RouteScreen';
import { Rumors } from './screens/Rumors';
import { Setup } from './screens/Setup';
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

function useTheme(school: string) {
  const theme = schoolById(school).theme;
  useEffect(() => {
    const el = document.documentElement.style;
    el.setProperty('--primary', theme.primary);
    el.setProperty('--accent', theme.accent);
    el.setProperty('--soft', theme.soft);
  }, [theme]);
}

/** 孩子自己用的 app */
function KidApp() {
  const p = useProfile();
  useTheme(p.school);
  useEffect(() => setSoundOn(p.sound), [p.sound]);
  return (
    <SheetHost>
      <Navigator root={<Root />} render={render} />
    </SheetHost>
  );
}

const SEEN_KEY = 'liuxue-timeline/parent-welcomed';

/** 爸妈从链接打开时看到的。没有底部导航，也不读写孩子那边的数据 */
function ParentApp({ kind, snap }: { kind: LinkKind; snap: Snapshot }) {
  const profile = useMemo(() => snapshotToProfile(snap), [snap]);
  useTheme(profile.school);
  // 欢迎页只在第一次出现；之后再点开新的链接，直接看内容
  const [welcomed, setWelcomed] = useState(() => { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return false; } });
  const start = () => { try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* 记不住也不要紧 */ } setWelcomed(true); };
  const root = kind === 'c' && snap.focus
    ? <ParentCard station={snap.focus.station} k={snap.focus.key} root />
    : welcomed ? <ParentHome sentAt={snap.at} /> : <Welcome onStart={start} />;
  const renderParent = (r: Route) => {
    if (r.name === 'parent') return <ParentHome sentAt={snap.at} pushed />;
    if (r.name === 'card') return <ParentCard station={r.station} k={r.key} />;
    if (r.name === 'ask') return <Ask />;
    if (r.name === 'rumors') return <Rumors />;
    return null;
  };
  return (
    <ViewProfile.Provider value={profile}>
      <SheetHost>
        <Navigator root={root} render={renderParent} />
      </SheetHost>
    </ViewProfile.Provider>
  );
}

function BadLink() {
  return (
    <div className="bad-link">
      <h1>这个链接打不开</h1>
      <span>链接可能不完整，或者在转发时被截断了。请让孩子重新发一次。</span>
    </div>
  );
}

export function App() {
  // 网址 # 后面带着 /p/ 或 /c/ 的，是孩子发给爸妈的链接
  const hash = location.hash;
  const link = useMemo(() => readLink(hash), [hash]);
  const looksLikeLink = /^#\/[pc]\//.test(hash);
  return (
    <div className="app">
      {link ? <ParentApp kind={link.kind} snap={link.snap} /> : looksLikeLink ? <div className="stack"><BadLink /></div> : <KidApp />}
    </div>
  );
}
