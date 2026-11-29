import { useState } from 'react';
import { Navigate, useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { PhoneOTPLogin } from '../components/PhoneOTPLogin';
import {
  PENDING_AUTH_ROLE_KEY,
  PENDING_AUTH_NAME_KEY,
  PENDING_AUTH_MODE_KEY,
  PENDING_AUTH_REDIRECT_KEY,
} from '../lib/supabase';
import { Activity, Stethoscope, User, UserCheck, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';

type SelectedRole = 'patient' | 'doctor';
type AuthMode = 'signin' | 'signup';

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function Login() {
  const { user, needsDoctorSetup, signInWithGoogle, signUpGuest } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const redirectParam = searchParams.get('redirect');
  const safeRedirect = redirectParam && redirectParam.startsWith('/') ? redirectParam : null;

  const [role, setRole] = useState<SelectedRole>(() => {
    const saved = localStorage.getItem(PENDING_AUTH_ROLE_KEY);
    return saved === 'doctor' ? 'doctor' : 'patient';
  });
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [guestLoading, setGuestLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Automatic post-auth routing once user profile is ready
  if (user) {
    if (user.role === 'doctor') {
      return <Navigate to={needsDoctorSetup ? '/dashboard/settings' : '/dashboard'} replace />;
    }
    if (user.role === 'receptionist') {
      return <Navigate to="/dashboard" replace />;
    }
    return <Navigate to={safeRedirect ?? '/doctors'} replace />;
  }

  const persistPendingAuth = (requireName: boolean): boolean => {
    setError(null);
    if (requireName && mode === 'signup' && !fullName.trim()) {
      setError(
        role === 'doctor'
          ? 'Please enter your Doctor Full Name before continuing.'
          : 'Please enter your Full Name before continuing.'
      );
      return false;
    }

    localStorage.setItem(PENDING_AUTH_ROLE_KEY, role);
    localStorage.setItem(PENDING_AUTH_MODE_KEY, mode);
    if (mode === 'signup' && fullName.trim()) {
      localStorage.setItem(PENDING_AUTH_NAME_KEY, fullName.trim());
    } else {
      localStorage.removeItem(PENDING_AUTH_NAME_KEY);
    }

    if (safeRedirect) {
      localStorage.setItem(PENDING_AUTH_REDIRECT_KEY, safeRedirect);
    }
    return true;
  };

  const handleRoleSelect = (nextRole: SelectedRole) => {
    setRole(nextRole);
    setError(null);
    localStorage.setItem(PENDING_AUTH_ROLE_KEY, nextRole);
  };

  const handleGoogleLogin = async () => {
    if (!persistPendingAuth(true)) return;
    setGoogleLoading(true);
    const { error: err } = await signInWithGoogle(safeRedirect ?? undefined);
    setGoogleLoading(false);
    if (err) setError(err.message);
  };

  const handleGuestExplore = async () => {
    setError(null);
    setGuestLoading(true);
    const guestName = mode === 'signup' && fullName.trim() ? fullName.trim() : 'Guest Patient';
    const { user: guestUser, error: err } = await signUpGuest(guestName);
    setGuestLoading(false);
    if (err) {
      setError(err);
      return;
    }
    if (guestUser) {
      navigate(safeRedirect ?? '/doctors', { replace: true });
    }
  };

  const isDoctor = role === 'doctor';

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 text-teal-700 mb-2">
            <Activity className="h-8 w-8" />
            <span className="text-2xl font-bold tracking-tight">DocQueue</span>
          </div>
        </div>

        <div className="card space-y-6">
          {/* 1. Unified Two-Card Role Selector */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Select Account Type
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleRoleSelect('patient')}
                className={clsx(
                  'flex flex-col items-center gap-2 rounded-xl border-2 p-3.5 text-center transition cursor-pointer',
                  role === 'patient'
                    ? 'border-teal-600 bg-teal-50/70 text-teal-900 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                )}
              >
                <div
                  className={clsx(
                    'flex h-10 w-10 items-center justify-center rounded-full',
                    role === 'patient' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
                  )}
                >
                  <User className="h-5 w-5" />
                </div>
                <span className="text-sm font-semibold">I am a Patient</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleSelect('doctor')}
                className={clsx(
                  'flex flex-col items-center gap-2 rounded-xl border-2 p-3.5 text-center transition cursor-pointer',
                  role === 'doctor'
                    ? 'border-teal-600 bg-teal-50/70 text-teal-900 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                )}
              >
                <div
                  className={clsx(
                    'flex h-10 w-10 items-center justify-center rounded-full',
                    role === 'doctor' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
                  )}
                >
                  <Stethoscope className="h-5 w-5" />
                </div>
                <span className="text-sm font-semibold">I am a Doctor</span>
              </button>
            </div>
          </div>

          {/* Dynamic Heading & Subtext */}
          <div className="border-b border-slate-100 pb-4">
            <h1 className="text-xl font-bold text-slate-900">
              {isDoctor ? 'Doctor / Clinic Access' : 'Patient Access'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {isDoctor
                ? 'Manage your live clinic queue, print QR posters, and write digital prescriptions.'
                : 'Book clinic tokens, track your live turn, and view your prescriptions.'}
            </p>
          </div>

          {/* 2. Sign In vs Create Account Segmented Toggle */}
          <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { key: 'signin' as const, label: 'Sign In' },
              { key: 'signup' as const, label: 'Create Account' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setMode(item.key);
                  setError(null);
                }}
                className={clsx(
                  'flex-1 rounded-md py-2 text-sm font-semibold transition cursor-pointer',
                  mode === item.key
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Full Name Field (Create Account only) */}
          {mode === 'signup' && (
            <div>
              <label className="label" htmlFor="full-name-input">
                {isDoctor ? 'Doctor Full Name *' : 'Full Name *'}
              </label>
              <input
                id="full-name-input"
                type="text"
                className="input"
                placeholder={isDoctor ? 'e.g. Dr. Ananya Sharma' : 'Enter your full name'}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
              />
            </div>
          )}

          {/* 3a. Primary Auth: Phone + 6-Digit SMS OTP */}
          <PhoneOTPLogin
            onBeforeSend={() => persistPendingAuth(true)}
            submitLabel={mode === 'signup' ? 'Create Account via OTP' : 'Send OTP'}
          />

          {/* OR Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 shrink text-xs font-semibold uppercase tracking-wider text-slate-400">
              OR
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          {/* 3b. Secondary Auth: Continue with Google */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            className="btn-secondary w-full"
          >
            {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
            Continue with Google
          </button>

          {error && (
            <p className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}

          {/* 3c. Guest Option (Patients Only) */}
          {role === 'patient' && (
            <div className="pt-3 border-t border-slate-100 text-center">
              <button
                type="button"
                onClick={handleGuestExplore}
                disabled={guestLoading}
                className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-teal-700 hover:text-teal-800 hover:underline cursor-pointer disabled:opacity-50"
              >
                {guestLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserCheck className="h-4 w-4" />
                )}
                Explore as Guest Patient
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
