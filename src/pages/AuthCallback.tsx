import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { PENDING_AUTH_REDIRECT_KEY } from '../lib/supabase';
import { Loader2, AlertCircle } from 'lucide-react';

export default function AuthCallback() {
  const { user, session, needsDoctorSetup, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const oauthError =
    searchParams.get('error_description') || searchParams.get('error');

  useEffect(() => {
    if (oauthError || loading) return;

    if (user) {
      const savedRedirect = localStorage.getItem(PENDING_AUTH_REDIRECT_KEY);
      localStorage.removeItem(PENDING_AUTH_REDIRECT_KEY);
      const safeRedirect =
        savedRedirect && savedRedirect.startsWith('/') ? savedRedirect : null;

      if (user.role === 'doctor') {
        navigate(needsDoctorSetup ? '/dashboard/settings' : '/dashboard', { replace: true });
      } else if (user.role === 'receptionist') {
        navigate('/dashboard', { replace: true });
      } else {
        navigate(safeRedirect ?? '/doctors', { replace: true });
      }
      return;
    }

    // If session exists, AuthContext is still finalizing profile provisioning
    if (!session) {
      navigate('/login', { replace: true });
    }
  }, [user, session, needsDoctorSetup, loading, oauthError, navigate]);

  if (oauthError) {
    return (
      <div className="flex h-[80vh] items-center justify-center px-4">
        <div className="card max-w-md w-full text-center space-y-4">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Sign-In Could Not Complete</h1>
          <p className="text-sm text-slate-600">{oauthError}</p>
          <Link to="/login" className="btn-primary inline-flex text-sm">
            Back to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[80vh] items-center justify-center">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600 mx-auto mb-4" />
        <p className="text-slate-600 font-medium">Completing sign-in &amp; setting up your profile…</p>
      </div>
    </div>
  );
}
