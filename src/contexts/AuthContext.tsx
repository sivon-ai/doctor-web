import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import type { Session, AuthError, User as AuthUser } from '@supabase/supabase-js';
import {
  supabase,
  formatPhone,
  isSupabaseConfigured,
  PENDING_AUTH_ROLE_KEY,
  PENDING_AUTH_NAME_KEY,
  PENDING_AUTH_MODE_KEY,
  PENDING_AUTH_REDIRECT_KEY,
  clearPendingAuthStorage,
} from '../lib/supabase';
import type { User, UserRole } from '../types';

interface ProvisionResult {
  user: User | null;
  needsDoctorSetup: boolean;
}

interface AuthState {
  session: Session | null;
  user: User | null;
  needsDoctorSetup: boolean;
  loading: boolean;
  sendOTP: (phone: string) => Promise<{ error: AuthError | null }>;
  verifyOTP: (phone: string, token: string) => Promise<{ error: AuthError | null }>;
  signInWithGoogle: (redirectPath?: string) => Promise<{ error: { message: string } | null }>;
  signUpGuest: (
    name?: string,
    phone?: string
  ) => Promise<{ user: User | null; error: string | null; isAnonymousDisabled?: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

function readPendingAuth(): {
  pendingRole: 'patient' | 'doctor' | null;
  pendingName: string | null;
  pendingMode: 'signin' | 'signup' | null;
} {
  const rawRole = localStorage.getItem(PENDING_AUTH_ROLE_KEY);
  const pendingRole = rawRole === 'doctor' || rawRole === 'patient' ? rawRole : null;
  const rawName = localStorage.getItem(PENDING_AUTH_NAME_KEY);
  const pendingName = rawName?.trim() || null;
  const rawMode = localStorage.getItem(PENDING_AUTH_MODE_KEY);
  const pendingMode = rawMode === 'signin' || rawMode === 'signup' ? rawMode : null;
  return { pendingRole, pendingName, pendingMode };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [needsDoctorSetup, setNeedsDoctorSetup] = useState(false);
  const [loading, setLoading] = useState(() => isSupabaseConfigured);

  const inFlightProvisions = useRef<Map<string, Promise<ProvisionResult>>>(new Map());

  const ensureStarterDoctorRow = useCallback(
    async (userId: string, doctorName: string): Promise<boolean> => {
      const { data: existingDoc } = await supabase
        .from('doctors')
        .select('id, clinic_name')
        .eq('user_id', userId)
        .maybeSingle();

      if (!existingDoc) {
        const { error: docErr } = await supabase.from('doctors').insert({
          user_id: userId,
          name: doctorName,
          specialty: 'General Physician',
          clinic_name: '',
          clinic_address: '',
          city: '',
          consultation_fee: 0,
          working_hours: {},
          is_accepting_queue: false,
          is_verified: true,
        });
        if (docErr) {
          console.error('Failed to create starter doctor row:', docErr.message);
        }
        return true;
      }

      return !existingDoc.clinic_name?.trim();
    },
    []
  );

  const runProvision = useCallback(
    async (authUser: AuthUser): Promise<ProvisionResult> => {
      const { pendingRole, pendingName, pendingMode } = readPendingAuth();

      const { data: existing, error: fetchErr } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (fetchErr && fetchErr.code !== 'PGRST116') {
        console.error('Error fetching user profile:', fetchErr.message);
      }

      const metadataName =
        (authUser.user_metadata?.name as string | undefined)?.trim() ||
        (authUser.user_metadata?.full_name as string | undefined)?.trim();

      let profile: User | null = (existing as User | null) ?? null;

      if (!profile) {
        const resolvedRole: UserRole = pendingRole ?? 'patient';
        const resolvedName =
          pendingName ||
          metadataName ||
          authUser.phone ||
          authUser.email?.split('@')[0] ||
          (resolvedRole === 'doctor' ? 'Doctor' : 'Patient');

        const { data: created, error: insertError } = await supabase
          .from('users')
          .insert({
            id: authUser.id,
            phone: authUser.phone || null,
            email: authUser.email || null,
            name: resolvedName,
            role: resolvedRole,
            avatar_url: (authUser.user_metadata?.avatar_url as string | undefined) || null,
          })
          .select()
          .single();

        if (insertError) {
          console.error('Failed to create user profile:', insertError.message);
          return { user: null, needsDoctorSetup: false };
        }

        profile = created as User;
      } else {
        // Handle case where DB trigger created a default row milliseconds before client synced
        const createdMs = Date.parse(profile.created_at ?? '');
        const isJustCreated = !Number.isNaN(createdMs) && Date.now() - createdMs < 120_000;
        const shouldApplyPending = Boolean(
          (pendingRole || pendingName) && (pendingMode === 'signup' || isJustCreated)
        );

        if (shouldApplyPending) {
          const updates: Partial<User> = {};
          if (pendingName && (isJustCreated || !profile.name || profile.name === profile.phone)) {
            updates.name = pendingName;
          }
          if (pendingRole && isJustCreated && profile.role !== pendingRole) {
            updates.role = pendingRole;
          }

          if (Object.keys(updates).length > 0) {
            const { data: updated } = await supabase
              .from('users')
              .update(updates)
              .eq('id', authUser.id)
              .select()
              .single();
            if (updated) {
              profile = updated as User;
            }
          }
        }
      }

      let doctorNeedsSetup = false;
      if (profile.role === 'doctor') {
        const docName = pendingName || profile.name || metadataName || 'Doctor';
        doctorNeedsSetup = await ensureStarterDoctorRow(authUser.id, docName);
      }

      if (pendingRole || pendingName || pendingMode) {
        clearPendingAuthStorage();
      }

      return { user: profile, needsDoctorSetup: doctorNeedsSetup };
    },
    [ensureStarterDoctorRow]
  );

  const ensureProfile = useCallback(
    async (authUser: AuthUser): Promise<ProvisionResult> => {
      const existingPromise = inFlightProvisions.current.get(authUser.id);
      if (existingPromise) {
        return existingPromise;
      }

      const promise = runProvision(authUser).finally(() => {
        inFlightProvisions.current.delete(authUser.id);
      });
      inFlightProvisions.current.set(authUser.id, promise);
      return promise;
    },
    [runProvision]
  );

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return;
    const result = await ensureProfile(session.user);
    setUser(result.user);
    setNeedsDoctorSetup(result.needsDoctorSetup);
  }, [session, ensureProfile]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;

    supabase.auth.getSession().then(async ({ data: { session: s } }) => {
      if (!active) return;
      setSession(s);
      if (s?.user) {
        const result = await ensureProfile(s.user);
        if (active) {
          setUser(result.user);
          setNeedsDoctorSetup(result.needsDoctorSetup);
        }
      }
      if (active) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!active) return;
      setSession(s);
      if (s?.user) {
        ensureProfile(s.user).then((result) => {
          if (active) {
            setUser(result.user);
            setNeedsDoctorSetup(result.needsDoctorSetup);
          }
        });
      } else {
        setUser(null);
        setNeedsDoctorSetup(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [ensureProfile]);

  const sendOTP = useCallback(async (phone: string) => {
    const formatted = formatPhone(phone);
    const { pendingRole, pendingName } = readPendingAuth();

    const { error } = await supabase.auth.signInWithOtp({
      phone: formatted,
      options: {
        data: {
          role: pendingRole ?? 'patient',
          ...(pendingName ? { name: pendingName, full_name: pendingName } : {}),
        },
      },
    });
    return { error };
  }, []);

  const verifyOTP = useCallback(
    async (phone: string, token: string) => {
      const formatted = formatPhone(phone);
      const { data, error } = await supabase.auth.verifyOtp({
        phone: formatted,
        token: token.trim(),
        type: 'sms',
      });
      if (!error && data.user) {
        const result = await ensureProfile(data.user);
        setUser(result.user);
        setNeedsDoctorSetup(result.needsDoctorSetup);
      }
      return { error };
    },
    [ensureProfile]
  );

  const signInWithGoogle = useCallback(async (redirectPath?: string) => {
    if (redirectPath && redirectPath.startsWith('/')) {
      localStorage.setItem(PENDING_AUTH_REDIRECT_KEY, redirectPath);
    } else {
      localStorage.removeItem(PENDING_AUTH_REDIRECT_KEY);
    }
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        skipBrowserRedirect: true,
      },
    });
    if (error) {
      return { error };
    }
    if (!data?.url) {
      return { error: { message: 'Unable to start Google sign-in.' } };
    }

    try {
      const res = await fetch(data.url, { redirect: 'manual' });
      if (res.type !== 'opaqueredirect' && res.status >= 400) {
        const payload = (await res.json().catch(() => null)) as
          | { msg?: string; message?: string }
          | null;
        const msg =
          payload?.msg ||
          payload?.message ||
          'Google sign-in is not configured properly in Supabase.';
        return {
          error: {
            message: msg.includes('missing OAuth secret')
              ? 'Google Web OAuth is missing the Client Secret in Supabase (Authentication → Providers → Google). Add your Google Web Client ID & Secret in Supabase Dashboard, or use Phone OTP.'
              : msg,
          },
        };
      }
    } catch {
      // Fall back to standard browser navigation if the preflight check is blocked
    }

    window.location.assign(data.url);
    return { error: null };
  }, []);

  const signUpGuest = useCallback(
    async (
      name?: string,
      phone?: string
    ): Promise<{ user: User | null; error: string | null; isAnonymousDisabled?: boolean }> => {
      const guestName = name?.trim() || 'Guest Patient';
      const { data, error } = await supabase.auth.signInAnonymously({
        options: {
          data: { name: guestName, role: 'patient' },
        },
      });

      if (error || !data.user) {
        const rawMsg = error?.message ?? '';
        const isAnonymousDisabled =
          error?.code === 'anonymous_provider_disabled' ||
          /anonymous.*disabled/i.test(rawMsg);

        return {
          user: null,
          isAnonymousDisabled,
          error: isAnonymousDisabled
            ? 'Anonymous sign-ins are disabled in Supabase (Authentication → Settings → Allow anonymous sign-ins).'
            : rawMsg || 'Guest sign-in is currently unavailable. Please sign in with Phone OTP or Google.',
        };
      }

      const formattedPhone = phone?.trim() ? formatPhone(phone.trim()) : null;
      const { data: profile, error: profileErr } = await supabase
        .from('users')
        .upsert(
          {
            id: data.user.id,
            name: guestName,
            phone: formattedPhone,
            role: 'patient' as UserRole,
          },
          { onConflict: 'id' }
        )
        .select()
        .single();

      if (profileErr) {
        return { user: null, error: profileErr.message };
      }

      clearPendingAuthStorage();
      const typed = profile as User;
      setUser(typed);
      setNeedsDoctorSetup(false);
      return { user: typed, error: null };
    },
    []
  );

  const signOut = useCallback(async () => {
    clearPendingAuthStorage();
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setNeedsDoctorSetup(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        needsDoctorSetup,
        loading,
        sendOTP,
        verifyOTP,
        signInWithGoogle,
        signUpGuest,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
