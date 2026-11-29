import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getUserDisplayName } from '../lib/supabase';
import {
  LayoutDashboard, QrCode, Settings, Activity, LogOut,
  ChevronLeft, ChevronRight, ExternalLink,
} from 'lucide-react';
import { useState } from 'react';

const links = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Live Queue', end: true },
  { to: '/dashboard/qr', icon: QrCode, label: 'Clinic QR Poster', end: false },
  { to: '/dashboard/settings', icon: Settings, label: 'Clinic Settings', end: false },
];

export function DashboardLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={`print:hidden hidden lg:flex flex-col border-r border-slate-200 bg-white transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-4">
          <Activity className="h-6 w-6 text-teal-700 shrink-0" />
          {!collapsed && <span className="font-bold text-teal-700 text-lg">DocQueue</span>}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <l.icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span>{l.label}</span>}
            </NavLink>
          ))}

          <div className="pt-4 mt-4 border-t border-slate-100">
            <Link
              to="/doctors"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition"
            >
              <ExternalLink className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Public Directory</span>}
            </Link>
          </div>
        </nav>

        <div className="border-t border-slate-200 p-4">
          {!collapsed && user && (
            <div className="mb-3">
              <p className="text-sm font-semibold text-slate-800 truncate">
                {(() => {
                  const displayName = getUserDisplayName(user);
                  if (user.role !== 'doctor') return displayName;
                  return /^dr\.?\s/i.test(displayName) ? displayName : `Dr. ${displayName}`;
                })()}
              </p>
              <p className="text-xs uppercase tracking-wider text-teal-600 font-medium">
                {user.role}
              </p>
            </div>
          )}
          <div className="flex items-center justify-between">
            <button
              onClick={handleSignOut}
              className="flex items-center gap-2 text-sm text-slate-500 hover:text-red-600 transition"
              title="Sign Out"
            >
              <LogOut className="h-5 w-5" />
              {!collapsed && <span>Sign Out</span>}
            </button>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile / Tablet Top Header */}
        <header className="print:hidden lg:hidden flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4">
          <Link to="/dashboard" className="flex items-center gap-2 text-teal-700">
            <Activity className="h-5 w-5" />
            <span className="font-bold">DocQueue</span>
          </Link>
          <div className="flex items-center gap-2">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                title={l.label}
                className={({ isActive }) =>
                  `p-2 rounded-lg transition ${
                    isActive ? 'bg-teal-50 text-teal-700' : 'text-slate-400 hover:text-slate-600'
                  }`
                }
              >
                <l.icon className="h-5 w-5" />
              </NavLink>
            ))}
            <button
              onClick={handleSignOut}
              className="p-2 rounded-lg text-slate-400 hover:text-red-600"
              title="Sign Out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
