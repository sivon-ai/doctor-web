import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getUserDisplayName } from '../lib/supabase';
import { Activity, LogOut, Menu, X, User } from 'lucide-react';
import { useState } from 'react';

export function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    setOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-teal-700 font-semibold' : 'text-slate-600 hover:text-teal-700'
    }`;

  return (
    <header className="print:hidden sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-teal-700 font-bold text-xl">
          <Activity className="h-6 w-6" />
          <span>DocQueue</span>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          <NavLink to="/doctors" className={navLinkClass}>
            Find Doctors
          </NavLink>
          {user && user.role === 'patient' && (
            <NavLink to="/my-appointments" className={navLinkClass}>
              My Appointments
            </NavLink>
          )}
          {user && (user.role === 'doctor' || user.role === 'receptionist') && (
            <NavLink to="/dashboard" className={navLinkClass}>
              Clinic Dashboard
            </NavLink>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-sm">
                <div className="h-8 w-8 rounded-full bg-teal-100 flex items-center justify-center">
                  <User className="h-4 w-4 text-teal-700" />
                </div>
                <div className="leading-tight">
                  <p className="font-medium text-slate-800">{getUserDisplayName(user)}</p>
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">{user.role}</p>
                </div>
              </div>
              <button
                onClick={handleSignOut}
                className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-primary text-sm py-2">
              Sign In
            </Link>
          )}
        </div>

        <button
          className="md:hidden p-2 text-slate-600 rounded-lg hover:bg-slate-100"
          onClick={() => setOpen(!open)}
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <Link to="/doctors" className="block py-1 text-sm font-medium text-slate-700" onClick={() => setOpen(false)}>
            Find Doctors
          </Link>
          {user && user.role === 'patient' && (
            <Link to="/my-appointments" className="block py-1 text-sm font-medium text-slate-700" onClick={() => setOpen(false)}>
              My Appointments
            </Link>
          )}
          {user && (user.role === 'doctor' || user.role === 'receptionist') && (
            <Link to="/dashboard" className="block py-1 text-sm font-medium text-slate-700" onClick={() => setOpen(false)}>
              Clinic Dashboard
            </Link>
          )}
          <div className="pt-2 border-t border-slate-100">
            {user ? (
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">{getUserDisplayName(user)}</span>
                <button onClick={handleSignOut} className="text-sm font-medium text-red-600">
                  Sign Out
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn-primary w-full text-sm" onClick={() => setOpen(false)}>
                Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
