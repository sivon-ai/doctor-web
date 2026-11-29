-- ============================================================================
-- DocQueue Shared Schema Check & RLS Setup (Idempotent / Safe to Re-Run)
-- Compatible with both the Flutter mobile app and React web portal.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── 1. USERS TABLE ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone TEXT,
  email TEXT,
  name TEXT NOT NULL DEFAULT 'User',
  role TEXT NOT NULL DEFAULT 'patient' CHECK (role IN ('patient', 'doctor', 'receptionist')),
  avatar_url TEXT,
  clinic_doctor_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT 'User';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'patient';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS clinic_doctor_id UUID;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- ─── 2. DOCTORS TABLE ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT,
  specialty TEXT NOT NULL DEFAULT 'General Physician',
  bio TEXT,
  clinic_name TEXT NOT NULL DEFAULT '',
  clinic_address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  area TEXT,
  consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  working_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_accepting_queue BOOLEAN NOT NULL DEFAULT TRUE,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  current_token INTEGER NOT NULL DEFAULT 0,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.doctors ALTER COLUMN clinic_name SET DEFAULT '';
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS clinic_address TEXT NOT NULL DEFAULT '';
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT '';
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS area TEXT;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS working_hours JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS is_accepting_queue BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS current_token INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.doctors ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- ─── 3. APPOINTMENTS TABLE ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  doctor_id UUID NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  token_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'in_progress', 'completed', 'cancelled', 'no_show')),
  appointment_type TEXT NOT NULL DEFAULT 'walk_in'
    CHECK (appointment_type IN ('walk_in', 'scheduled')),
  visit_reason TEXT,
  patient_name TEXT,
  patient_phone TEXT,
  scheduled_date DATE NOT NULL DEFAULT CURRENT_DATE,
  scheduled_time TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.appointments ALTER COLUMN patient_id DROP NOT NULL;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS visit_reason TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS patient_name TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS patient_phone TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS scheduled_date DATE NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS scheduled_time TEXT;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- ─── 4. PRESCRIPTIONS TABLE ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  diagnosis TEXT NOT NULL,
  medicines JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.prescriptions ALTER COLUMN patient_id DROP NOT NULL;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS medicines JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.prescriptions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- ─── 5. INDEXES ─────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_doctors_user_id ON public.doctors(user_id);
CREATE INDEX IF NOT EXISTS idx_doctors_verified ON public.doctors(is_verified);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON public.appointments(doctor_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON public.appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_appointment_id ON public.prescriptions(appointment_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON public.prescriptions(patient_id);

-- ─── 6. UPDATED_AT TRIGGERS & AUTH PROFILE SYNC ─────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated_at') THEN
    CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_doctors_updated_at') THEN
    CREATE TRIGGER trg_doctors_updated_at BEFORE UPDATE ON public.doctors
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_appointments_updated_at') THEN
    CREATE TRIGGER trg_appointments_updated_at BEFORE UPDATE ON public.appointments
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_prescriptions_updated_at') THEN
    CREATE TRIGGER trg_prescriptions_updated_at BEFORE UPDATE ON public.prescriptions
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END;
$$;

-- Automatically create a public.users row when a user signs up via OTP / Google / Anonymous
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, phone, email, name, role, avatar_url)
  VALUES (
    NEW.id,
    NEW.phone,
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.phone,
      split_part(NEW.email, '@', 1),
      'Patient'
    ),
    COALESCE(NEW.raw_user_meta_data->>'role', 'patient'),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created') THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END;
$$;

-- Helper function to avoid RLS recursion when checking staff roles
CREATE OR REPLACE FUNCTION public.is_clinic_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
      AND role IN ('doctor', 'receptionist')
  );
$$;

-- ─── 7. ROW LEVEL SECURITY (RLS) ────────────────────────────────────────────
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

-- Users policies
DROP POLICY IF EXISTS "users_read_public_doctors_and_self" ON public.users;
CREATE POLICY "users_read_public_doctors_and_self" ON public.users
  FOR SELECT USING (
    auth.uid() = id
    OR role = 'doctor'
    OR public.is_clinic_staff()
  );

DROP POLICY IF EXISTS "users_insert_self" ON public.users;
CREATE POLICY "users_insert_self" ON public.users
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "users_update_self" ON public.users;
CREATE POLICY "users_update_self" ON public.users
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Doctors policies
DROP POLICY IF EXISTS "doctors_read_verified_or_staff" ON public.doctors;
CREATE POLICY "doctors_read_verified_or_staff" ON public.doctors
  FOR SELECT USING (
    is_verified = TRUE
    OR user_id = auth.uid()
    OR public.is_clinic_staff()
  );

DROP POLICY IF EXISTS "doctors_insert_owner" ON public.doctors;
CREATE POLICY "doctors_insert_owner" ON public.doctors
  FOR INSERT WITH CHECK (user_id = auth.uid() AND public.is_clinic_staff());

DROP POLICY IF EXISTS "doctors_update_owner_or_receptionist" ON public.doctors;
CREATE POLICY "doctors_update_owner_or_receptionist" ON public.doctors
  FOR UPDATE USING (
    user_id = auth.uid()
    OR public.is_clinic_staff()
  );

-- Appointments policies
DROP POLICY IF EXISTS "appointments_read_own_staff_or_today_queue" ON public.appointments;
CREATE POLICY "appointments_read_own_staff_or_today_queue" ON public.appointments
  FOR SELECT USING (
    patient_id = auth.uid()
    OR public.is_clinic_staff()
    OR (scheduled_date = CURRENT_DATE AND status IN ('waiting', 'in_progress'))
  );

DROP POLICY IF EXISTS "appointments_insert_patient_or_staff" ON public.appointments;
CREATE POLICY "appointments_insert_patient_or_staff" ON public.appointments
  FOR INSERT WITH CHECK (
    patient_id = auth.uid()
    OR public.is_clinic_staff()
  );

DROP POLICY IF EXISTS "appointments_update_patient_or_staff" ON public.appointments;
CREATE POLICY "appointments_update_patient_or_staff" ON public.appointments
  FOR UPDATE USING (
    patient_id = auth.uid()
    OR public.is_clinic_staff()
  );

-- Prescriptions policies
DROP POLICY IF EXISTS "prescriptions_read_patient_or_staff" ON public.prescriptions;
CREATE POLICY "prescriptions_read_patient_or_staff" ON public.prescriptions
  FOR SELECT USING (
    patient_id = auth.uid()
    OR public.is_clinic_staff()
    OR EXISTS (
      SELECT 1 FROM public.appointments a
      WHERE a.id = prescriptions.appointment_id
        AND a.patient_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "prescriptions_insert_staff" ON public.prescriptions;
CREATE POLICY "prescriptions_insert_staff" ON public.prescriptions
  FOR INSERT WITH CHECK (public.is_clinic_staff());

DROP POLICY IF EXISTS "prescriptions_update_staff" ON public.prescriptions;
CREATE POLICY "prescriptions_update_staff" ON public.prescriptions
  FOR UPDATE USING (public.is_clinic_staff());

-- ─── 8. REALTIME PUBLICATION ────────────────────────────────────────────────
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
EXCEPTION WHEN duplicate_object THEN NULL;
END;
$$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.doctors;
EXCEPTION WHEN duplicate_object THEN NULL;
END;
$$;
