import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FilePlus2, History, HelpCircle, Menu, X, FolderKanban, LogOut } from 'lucide-react';
import Logo from '../components/ui/Logo';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/ui/Toast';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/new', label: 'New Analysis', icon: FilePlus2 },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/history', label: 'Analysis History', icon: History },
  { to: '/how-it-works', label: 'How It Works', icon: HelpCircle },
];

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const notify = useToast();
  const navigate = useNavigate();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const signOut = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      notify(error.message || 'Could not sign out.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {open && <div className="fixed inset-0 z-30 bg-navy-900/30 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Main navigation"
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link to="/" aria-label="ClariScope home"><Logo /></Link>
          <button type="button" className="btn-ghost !p-2 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  isActive ? 'bg-sky-100 text-sky-700' : 'text-navy-700 hover:bg-sky-50'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-100 px-5 py-4">
          <p className="truncate text-xs font-semibold text-navy-700">{user?.email}</p>
          <p className="mt-1 text-xs leading-relaxed text-navy-500">Turning Unclear Requirements into Clear Decisions.</p>
          <button type="button" className="btn-ghost mt-3 w-full justify-start !px-2" onClick={signOut}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <div className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:hidden">
          <Logo size={28} />
          <button type="button" className="btn-ghost !p-2" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
        </div>
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
