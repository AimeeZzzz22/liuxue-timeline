import { useEffect, useMemo, useState } from 'react';
import { Flag, Grid, People, Person } from './components/Icons';
import { AdmitHost } from './components/Admit';
import { Keep, welcome } from './components/Install';
import { ToastBar } from './components/ToastBar';
import { SheetHost } from './components/Sheet';
import { TellHost } from './components/Tell';
import { schoolById } from './content/schools';
import { todayLocal } from './lib/dates';
import { pushIfChanged } from './lib/sharing';
import { readLink, snapshotToProfile, type LinkKind, type Snapshot } from './lib/snapshot';
import { getShare, syncEnabled, type GetResult } from './lib/sync';
import { setSoundOn } from './lib/sound';
import { arrivedTicket } from './lib/carry';
import { useInstall } from './lib/install';
import { hideToast, showToast } from './lib/toast';
import { ViewProfile, takeLost, useProfile } from './lib/store';
import { Navigator, type Route } from './nav';
import { PathEdit } from './screens/PathEdit';
import { About } from './screens/About';
import { AccountScreen } from './screens/AccountScreen';
import { startAccount, useAccount } from './lib/account';
import { useNav } from './nav';
import { Apply } from './screens/Apply';
import { Blank } from './screens/Blank';
import { Detail } from './screens/Detail';
import { DoScreen } from './screens/DoScreen';
import { Grad } from './screens/Grad';
import { GradPick } from './screens/GradPick';
import { EventScreen } from './screens/EventScreen';
import { MyPlan } from './screens/MyPlan';
import { Status } from './screens/Status';
import { Docs } from './screens/Docs';
import { Glossary } from './screens/Glossary';
import { ParentStation } from './screens/ParentStation';
import { Report } from './screens/Report';
import { Search } from './screens/Search';
import { Tools } from './screens/Tools';
import { Unemployed } from './screens/Unemployed';
import { Family } from './screens/Family';
import { Fica } from './screens/Fica';
import { FirstTicket } from './screens/FirstTicket';
import { Form8843 } from './screens/Form8843';
import { FormCell } from './screens/FormCell';
import { FormSend } from './screens/FormSend';
import { Home } from './screens/Home';
import { Me } from './screens/Me';
import { ParentCard } from './screens/ParentCard';
import { ParentHelp } from './screens/ParentHelp';
import { ParentHome } from './screens/ParentHome';
import { ParentLine } from './screens/ParentLine';
import { ParentThere } from './screens/ParentThere';
import { ParentTodo } from './screens/ParentTodo';
import { RouteScreen } from './screens/RouteScreen';
import { Rumors } from './screens/Rumors';
import { Setup } from './screens/Setup';
import { Share } from './screens/Share';
import { Shelf } from './screens/Shelf';
import { Welcome } from './screens/Welcome';

type Tab = 'route' | 'tools' | 'family' | 'me';

const TABS: { id: Tab; label: string; icon: () => React.JSX.Element }[] = [
  { id: 'route', label: '路线', icon: Flag },
  { id: 'tools', label: '工具', icon: Grid },
  { id: 'family', label: '家人', icon: People },
  { id: 'me', label: '我的', icon: Person }
];

function Root() {
  const p = useProfile();
  const [tab, setTab] = useState<Tab>('route');
  const acct = useAccount();
  const nav = useNav();
  const just = useInstall().just;
  // 第一次打开：还没出票，也没选"先看看示例"，就只有出票这一屏，没有底部导航
  if (p.demo && !p.peek) return <FirstTicket />;
  // 在浏览器或微信里刚出好票：先教他放到主屏幕，不然关掉就找不回来了
  if (just && !p.demo) return <Keep />;
  return (
    <>
      {acct.conflict && <button className="acct-banner pressable" onClick={() => nav.push({ name: 'account' })}><b>账号里的内容和这台手机上的不一样</b><span>去选留哪一份</span></button>}
      <div className="tab-body">
        {tab === 'route' && <Home />}
        {tab === 'tools' && <Tools />}
        {tab === 'family' && <Family />}
        {tab === 'me' && <Me />}
      </div>
      <nav className="tabs" aria-label="主导航">
        {TABS.map((t) => (
          <button key={t.id} className={'tab pressable' + (tab === t.id ? ' is-on' : '')} aria-current={tab === t.id ? 'page' : undefined} onClick={() => { if (tab !== t.id) hideToast(); setTab(t.id); }}>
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
  if (r.name === 'f8843') return <Form8843 />;
  if (r.name === 'f8843cell') return <FormCell k={r.key} run={r.run} />;
  if (r.name === 'f8843send') return <FormSend />;
  if (r.name === 'fica') return <Fica />;
  if (r.name === 'psky') return <ParentThere />;
  if (r.name === 'phelp') return <ParentHelp id={r.id} />;
  if (r.name === 'ptodo') return <ParentTodo />;
  if (r.name === 'pline') return <ParentLine />;
  if (r.name === 'rumors') return <Rumors />;
  if (r.name === 'welcome') return <Welcome />;
  if (r.name === 'search') return <Search q0={r.q} />;
  if (r.name === 'glossary') return <Glossary parent={r.parent} focus={r.focus} />;
  if (r.name === 'docs') return <Docs />;
  if (r.name === 'unemployed') return <Unemployed />;
  if (r.name === 'report') return <Report place={r.place} />;
  if (r.name === 'pstation') return <ParentStation id={r.id} />;
  if (r.name === 'about') return <About parent={r.parent} />;
  if (r.name === 'path') return <PathEdit />;
  if (r.name === 'account') return <AccountScreen start={r.start} />;
  if (r.name === 'apply') return <Apply kind={r.kind} />;
  if (r.name === 'event') return <EventScreen id={r.id} fill={r.fill} />;
  if (r.name === 'myplan') return <MyPlan />;
  if (r.name === 'grad') return <Grad />;
  if (r.name === 'gradpick') return <GradPick focus={r.focus} />;
  if (r.name === 'status') return <Status parent={r.parent} />;
  if (r.name === 'do') return <DoScreen id={r.id} k={r.key} a={r.a} />;
  if (r.name === 'blank') return <Blank id={r.id} k={r.key} run={r.run} fresh={r.fresh} a={r.a} />;
  if (r.name === 'shelf') return <Shelf />;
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
  // 打开时有话要说的：票跟着图标过来了；或者上次有一处存坏了，已经去掉
  useEffect(() => {
    const got = arrivedTicket(), lost = takeLost();
    const t = setTimeout(() => {
      if (lost) showToast(lost.length ? { title: '有一处存坏了，已经去掉', note: `${lost.join('、')}，要重新填一下。别的都在。`, place: 'top' } : { title: '之前填的读不出来了', note: '要重新出一次票。对不起。', place: 'top' });
      else if (got) welcome(got.signed);
    }, 700);
    return () => clearTimeout(t);
  }, []);
  // 登录了账号的话，开始和账号对齐；没登录时这一句什么都不做
  useEffect(() => startAccount(), []);
  // 放在后台过了一夜再打开：画面还是昨天的，日子、倒数、该来问的那一句，都要按新的一天重算
  const [, setDay] = useState(todayLocal);
  useEffect(() => {
    const check = () => setDay(todayLocal());
    const t = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, []);
  // 自动同步：有分享在进行时，内容一变就推到服务器（稍等一下再推，免得连点几下推好几次）；断网恢复后补推
  useEffect(() => {
    if (!syncEnabled || !p.sync?.token) return;
    const t = setTimeout(() => void pushIfChanged(p, todayLocal()), 1200);
    const onOnline = () => void pushIfChanged(p, todayLocal());
    window.addEventListener('online', onOnline);
    return () => { clearTimeout(t); window.removeEventListener('online', onOnline); };
  }, [p]);
  return (
    <SheetHost>
      <Navigator root={<Root />} render={render} />
      <ToastBar />
      <AdmitHost />
      <TellHost />
    </SheetHost>
  );
}

const SEEN_KEY = 'liuxue-timeline/parent-welcomed';

/** 爸妈从链接打开时看到的。没有底部导航，也不读写孩子那边的数据 */
function ParentApp({ kind, snap, live = false, updatedAt }: { kind: LinkKind; snap: Snapshot; live?: boolean; updatedAt?: string }) {
  const profile = useMemo(() => snapshotToProfile(snap), [snap]);
  useTheme(profile.school);
  // 欢迎页只在第一次出现；之后再点开新的链接，直接看内容
  const [welcomed, setWelcomed] = useState(() => { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return false; } });
  const start = () => { try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* 记不住也不要紧 */ } setWelcomed(true); };
  const root = kind === 'c' && snap.focus
    ? <ParentCard station={snap.focus.station} k={snap.focus.key} root />
    : welcomed ? <ParentHome sentAt={updatedAt ?? snap.at} live={live} /> : <Welcome onStart={start} />;
  const renderParent = (r: Route) => {
    if (r.name === 'parent') return <ParentHome sentAt={updatedAt ?? snap.at} live={live} pushed />;
    if (r.name === 'card') return <ParentCard station={r.station} k={r.key} />;
    if (r.name === 'psky') return <ParentThere />;
    if (r.name === 'phelp') return <ParentHelp id={r.id} />;
    if (r.name === 'ptodo') return <ParentTodo />;
    if (r.name === 'pline') return <ParentLine />;
    if (r.name === 'rumors') return <Rumors />;
    if (r.name === 'pstation') return <ParentStation id={r.id} />;
    if (r.name === 'glossary') return <Glossary parent focus={r.focus} />;
    if (r.name === 'status') return <Status parent />;
    if (r.name === 'about') return <About parent />;
    return null;
  };
  return (
    <ViewProfile.Provider value={profile}>
      <SheetHost>
        <Navigator root={root} render={renderParent} />
        <ToastBar />
      </SheetHost>
    </ViewProfile.Provider>
  );
}

function Notice({ title, text, action }: { title: string; text: string; action?: { label: string; run: () => void } }) {
  return (
    <div className="stack">
      <div className="bad-link">
        <h1>{title}</h1>
        <span>{text}</span>
        {action && <button className="primary pressable" onClick={action.run}>{action.label}</button>}
      </div>
    </div>
  );
}

/** 爸妈打开的是同步链接：内容从服务器取，所以是最新的；孩子让链接失效后，这里什么都不显示 */
function SyncedParent({ token, focus }: { token: string; focus?: { station: number; key: string } }) {
  const [res, setRes] = useState<GetResult | null>(null);
  const load = useMemo(() => () => { void getShare(token).then(setRes); }, [token]);
  useEffect(() => {
    load();
    // 从微信切回来时再取一次，保证看到的是新的
    const onShow = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [load]);

  if (!syncEnabled) return <Notice title="这个链接打不开" text="请让孩子重新发一次。" />;
  if (!res) return <Notice title="正在打开…" text="" />;
  if (res.status !== 'ok') {
    if (res.status === 'revoked') return <Notice title="这个链接已经失效" text="孩子停止了这次分享。需要的话，请孩子重新发一个。" />;
    if (res.status === 'offline') return <Notice title="暂时连不上" text="可能是网络不好。可以再试一次；一直不行的话，请孩子发一个离线版的链接。" action={{ label: '再试一次', run: () => { setRes(null); load(); } }} />;
    return <Notice title="这个链接打不开" text="链接可能不完整，或者在转发时被截断了。请让孩子重新发一次。" />;
  }
  // 链接指定了某张好消息卡片，但孩子后来没有分享它：就打开主屏
  const hasFocus = focus && res.snap.stamps.some((x) => x.station === focus.station && x.key === focus.key);
  const snap: Snapshot = hasFocus ? { ...res.snap, focus } : res.snap;
  return <ParentApp kind={hasFocus ? 'c' : 'p'} snap={snap} live updatedAt={res.updatedAt} />;
}

export function App() {
  // 网址 # 后面带着 /p/ 或 /c/ 的，是孩子发给爸妈的链接
  const hash = location.hash;
  const link = useMemo(() => readLink(hash), [hash]);
  const looksLikeLink = /^#\/[pcs]\//.test(hash);
  return (
    <div className="app">
      {link?.type === 'sync' ? <SyncedParent token={link.token} focus={link.focus} />
        : link?.type === 'offline' ? <ParentApp kind={link.kind} snap={link.snap} />
        : looksLikeLink ? <Notice title="这个链接打不开" text="链接可能不完整，或者在转发时被截断了。请让孩子重新发一次。" />
        : <KidApp />}
    </div>
  );
}
