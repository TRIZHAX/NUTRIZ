import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Apple, Bell, Bot, Calculator, ChevronLeft, ChevronRight, Database, Home, Info, KeyRound, LineChart, Menu, Moon, Palette, Search, Sun, User, Utensils, X } from 'lucide-react';
import { useTheme } from './context/ThemeContext';
import { useApp } from './context/AppContext';
import { useAi } from './context/AiContext';
import { ConfirmProvider, Empty } from './components/ui';
import { today } from './utils/data';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const CalculatorPage = lazy(() => import('./pages/Calculator'));
const Assistant = lazy(() => import('./pages/Assistant'));
const Meals = lazy(() => import('./pages/Meals'));
const Foods = lazy(() => import('./pages/Foods'));
const Progress = lazy(() => import('./pages/Progress'));
const ThemeSettings = lazy(() => import('./pages/ThemeSettings'));
const AiSettings = lazy(() => import('./pages/AiSettings'));
const DataPrivacy = lazy(() => import('./pages/DataPrivacy'));
const About = lazy(() => import('./pages/About'));

const NAV = [
  { to: '/', label: 'Dashboard', icon: Home, page: Dashboard },
  { to: '/calculator', label: 'Nutrition Calculator', icon: Calculator, page: CalculatorPage },
  { to: '/assistant', label: 'AI Assistant', icon: Bot, page: Assistant },
  { to: '/meals', label: 'Meal Planner', icon: Utensils, page: Meals },
  { to: '/foods', label: 'Food Database', icon: Apple, page: Foods },
  { to: '/progress', label: 'Progress Tracker', icon: LineChart, page: Progress },
  { to: '/theme', label: 'Theme Settings', icon: Palette, page: ThemeSettings },
  { to: '/ai-settings', label: 'AI API Settings', icon: KeyRound, page: AiSettings },
  { to: '/data', label: 'Privacy & Storage', icon: Database, page: DataPrivacy },
  { to: '/about', label: 'About NUTRIX AI', icon: Info, page: About },
];

export default function App() {
  const { theme, toggleMode } = useTheme();
  const { data, persist, outcome, storageError } = useApp();
  const { connected } = useAi();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState<'bell' | 'user' | null>(null);
  const [query, setQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setDrawer(false); setMenu(null); window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDrawer(false); setMenu(null); } };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);

  const notices = [
    outcome.ok && !outcome.result.feasible && { text: 'Your macro settings are impossible. Review the calculator.', to: '/calculator' },
    !data.profile.weight && { text: 'Enter your weight to get daily targets.', to: '/calculator' },
    !data.progress.some((e) => e.date === today() && e.weight !== undefined) && { text: 'No weight logged today.', to: '/progress' },
    !connected && { text: 'AI assistant is not connected (optional).', to: '/ai-settings' },
    !persist && (data.meals.length > 0 || data.progress.length > 0) && { text: 'Your entries will be lost on refresh. Turn on saving.', to: '/data' },
  ].filter(Boolean) as { text: string; to: string }[];

  const sidebar = (mini: boolean) => (
    <>
      <Link to="/" className="mb-5 flex flex-col items-center text-center" aria-label="NUTRIX AI home">
        <img
          src="/icons/nutrix-logo.png"
          alt="NUTRIX AI"
          className={mini ? "h-10 w-10 rounded-xl object-cover" : "h-16 w-16 rounded-2xl object-cover"}
          width={mini ? 40 : 64}
          height={mini ? 40 : 64}
          fetchPriority="high"
        />
        {!mini && <><span className="text-lg font-extrabold">NUTRIX <span style={{ color: 'var(--accent)' }}>AI</span></span><span className="muted text-[11px]">Train Smart. Eat Better.</span></>}
      </Link>
      <nav className="space-y-1" aria-label="Main">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end title={n.label} aria-label={n.label}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${mini ? 'justify-center' : ''}`}
            style={({ isActive }) => (isActive ? { background: 'var(--sidebar)', color: 'var(--on-sidebar)', fontWeight: 600 } : undefined)}>
            <n.icon size={19} className="shrink-0" />{!mini && n.label}
          </NavLink>
        ))}
      </nav>
    </>
  );

  return (
    <ConfirmProvider>
      <div className="flex min-h-screen">
        <aside className={`panel sticky top-0 hidden h-screen shrink-0 flex-col overflow-y-auto !rounded-none lg:flex ${collapsed ? 'w-20' : 'w-60'}`}>
          {sidebar(collapsed)}
          <button className="btn-ghost mt-auto" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <ChevronRight size={16} /> : <><ChevronLeft size={16} />Collapse</>}
          </button>
        </aside>
        {drawer && (
          <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/65 lg:hidden" onClick={() => setDrawer(false)}>
            <aside className="min-h-dvh w-72 max-w-[86vw] overflow-y-auto border-r p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] shadow-2xl" style={{ background: 'var(--card)', borderColor: 'var(--border)', touchAction: 'pan-y' }} onClick={(e) => { e.stopPropagation(); if ((e.target as Element).closest('a')) setDrawer(false); }} id="mobile-navigation" role="dialog" aria-modal="true" aria-label="Navigation">
              <button className="btn-ghost float-right" onClick={() => setDrawer(false)} aria-label="Close menu" autoFocus><X size={16} /></button>
              {sidebar(false)}
            </aside>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b p-3 pt-[calc(.75rem+env(safe-area-inset-top))]" style={{ borderColor: 'var(--border)', background: 'var(--background)' }}>
            <button type="button" className="btn-ghost lg:hidden shrink-0" onClick={() => setDrawer(true)} aria-label="Open navigation menu" aria-expanded={drawer} aria-controls="mobile-navigation">
              <Menu size={19} /><span className="text-sm">Menu</span>
            </button>
            <form role="search" className="relative order-last w-full min-w-0 sm:order-none sm:w-auto sm:max-w-sm sm:flex-1" onSubmit={(e) => { e.preventDefault(); navigate(`/foods?q=${encodeURIComponent(query)}`); setQuery(''); }}>
              <Search size={15} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input className="input !pl-9" type="search" aria-label="Search foods" placeholder="Search foods…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </form>
            <div className="ml-auto flex items-center gap-2">
              <button className="btn-ghost" onClick={toggleMode} aria-label={`Switch to ${theme.mode === 'dark' ? 'light' : 'dark'} mode`}>{theme.mode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
              <button className="btn-ghost" onClick={() => setMenu(menu === 'bell' ? null : 'bell')} aria-label={`Notifications (${notices.length})`} aria-expanded={menu === 'bell'}><Bell size={17} />{notices.length > 0 && <span className="text-xs">{notices.length}</span>}</button>
              <button className="btn-ghost" onClick={() => setMenu(menu === 'user' ? null : 'user')} aria-label="Guest profile" aria-expanded={menu === 'user'}><User size={17} /><span className="hidden sm:inline">Guest Mode</span></button>
            </div>
            {menu && (
              <div className="absolute right-3 top-full mt-1 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border p-3 text-sm shadow-xl" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                {menu === 'bell' ? (
                  notices.length ? <ul className="space-y-2">{notices.map((n) => <li key={n.text}><Link className="hover:underline" to={n.to} onClick={() => setMenu(null)}>{n.text}</Link></li>)}</ul> : <p>No notifications.</p>
                ) : (
                  <div className="space-y-2">
                    <p className="font-semibold">Guest Mode</p>
                    <p className="muted">No account needed. {persist ? 'Your data is saved in this browser.' : 'Your data lasts until you refresh or close this tab.'}</p>
                    <Link to="/data" className="btn-ghost w-full" onClick={() => setMenu(null)}>Manage my data</Link>
                  </div>
                )}
              </div>
            )}
          </header>
          <main className="stack mx-auto max-w-[1500px] p-3 sm:p-5">
            {storageError && <p className="alert" role="alert">This browser could not save your data (storage is full or blocked).</p>}
            <Suspense fallback={<div className="stack" role="status" aria-label="Loading page"><div className="skeleton h-24" /><div className="skeleton h-72" /></div>}>
              <Routes>
                {NAV.map((n) => <Route key={n.to} path={n.to} element={<n.page />} />)}
                <Route path="*" element={<Empty icon={Search} text="Page not found."><Link className="btn" to="/">Go to Dashboard</Link></Empty>} />
              </Routes>
            </Suspense>
          </main>
        </div>
      </div>
    </ConfirmProvider>
  );
}
