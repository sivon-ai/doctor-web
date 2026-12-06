import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('your-project')
);

const resolvedUrl = supabaseUrl || 'https://placeholder.supabase.co';
const resolvedKey = supabaseAnonKey || 'placeholder-anon-key';

if (!isSupabaseConfigured) {
  console.warn(
    'Supabase environment variables are not configured. Copy .env.example to .env and set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  );
}

export const supabase: SupabaseClient = createClient(resolvedUrl, resolvedKey);

/**
 * Isolated non-persisting client used when creating guest walk-in records
 * so the active doctor/receptionist session in localStorage is never overwritten.
 */
export function createEphemeralClient(): SupabaseClient {
  return createClient(resolvedUrl, resolvedKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/** Format a phone number to E.164 with +91 default */
export function formatPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.startsWith('+') && trimmed.replace(/\D/g, '').length >= 10) {
    return `+${trimmed.replace(/\D/g, '')}`;
  }
  let digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  if (digits.startsWith('91') && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  return `+91${digits}`;
}

/** Resolve user display name across Flutter (`name`) and legacy (`full_name`) fields */
export function getUserDisplayName(
  user?: { name?: string | null; full_name?: string | null } | null,
  fallback = 'User'
): string {
  return user?.name?.trim() || user?.full_name?.trim() || fallback;
}

/** Resolve doctor display name across `doctor_name`, `name`, and joined `user` */
export function getDoctorDisplayName(
  doctor?: {
    doctor_name?: string | null;
    name?: string | null;
    clinic_name?: string;
    user?: { name?: string | null; full_name?: string | null } | null;
  } | null
): string {
  const raw =
    doctor?.doctor_name?.trim() ||
    doctor?.name?.trim() ||
    doctor?.user?.name?.trim() ||
    doctor?.user?.full_name?.trim();
  if (raw) {
    return /^dr\.?\s/i.test(raw) ? raw : `Dr. ${raw}`;
  }
  return doctor?.clinic_name?.trim() || 'Doctor';
}

/** Resolve full clinic address across Flutter (`address`) and web (`clinic_address`, `area`, `city`) */
export function getDoctorAddress(
  doctor?: {
    clinic_address?: string | null;
    address?: string | null;
    area?: string | null;
    city?: string | null;
  } | null
): string {
  if (!doctor) return '';
  const street = doctor.clinic_address?.trim() || doctor.address?.trim() || '';
  const area = doctor.area?.trim() || '';
  const city = doctor.city?.trim() || '';
  return [street, area, city].filter(Boolean).join(', ');
}

/** Average consultation time in minutes (for wait estimates) */
export const AVG_CONSULT_MINUTES = 10;

export const PENDING_AUTH_ROLE_KEY = 'pending_auth_role';
export const PENDING_AUTH_NAME_KEY = 'pending_auth_name';
export const PENDING_AUTH_MODE_KEY = 'pending_auth_mode';
export const PENDING_AUTH_REDIRECT_KEY = 'pending_auth_redirect';

export function clearPendingAuthStorage() {
  localStorage.removeItem(PENDING_AUTH_ROLE_KEY);
  localStorage.removeItem(PENDING_AUTH_NAME_KEY);
  localStorage.removeItem(PENDING_AUTH_MODE_KEY);
}
