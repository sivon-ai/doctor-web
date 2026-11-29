import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Doctor } from '../types';

const STORAGE_KEY = 'docqueue_selected_doctor_id';

/**
 * Resolves the active doctor record for the signed-in doctor or receptionist.
 */
export function useActiveDoctor() {
  const { user } = useAuth();
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDoctors = useCallback(async () => {
    if (!user) {
      setDoctor(null);
      setDoctors([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    if (user.role === 'doctor') {
      const { data } = await supabase
        .from('doctors')
        .select('*, user:users!doctors_user_id_fkey(*)')
        .eq('user_id', user.id)
        .maybeSingle();

      const resolved = (data as Doctor | null) ?? null;
      setDoctor(resolved);
      setDoctors(resolved ? [resolved] : []);
      setLoading(false);
      return;
    }

    // Receptionist: resolve assigned clinic doctor or allow choosing from clinic doctors
    if (user.clinic_doctor_id) {
      const { data } = await supabase
        .from('doctors')
        .select('*, user:users!doctors_user_id_fkey(*)')
        .eq('id', user.clinic_doctor_id)
        .maybeSingle();

      const resolved = (data as Doctor | null) ?? null;
      setDoctor(resolved);
      setDoctors(resolved ? [resolved] : []);
      setLoading(false);
      return;
    }

    const { data: list } = await supabase
      .from('doctors')
      .select('*, user:users!doctors_user_id_fkey(*)')
      .order('clinic_name', { ascending: true });

    const all = (list as Doctor[]) ?? [];
    setDoctors(all);

    const savedId = sessionStorage.getItem(STORAGE_KEY);
    const matched = all.find((d) => d.id === savedId) ?? all[0] ?? null;
    setDoctor(matched);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) {
        await loadDoctors();
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadDoctors]);

  const selectDoctor = useCallback(
    (doctorId: string) => {
      const found = doctors.find((d) => d.id === doctorId) ?? null;
      setDoctor(found);
      if (found) {
        sessionStorage.setItem(STORAGE_KEY, found.id);
      }
    },
    [doctors]
  );

  return {
    doctor,
    doctors,
    loading,
    selectDoctor,
    refreshDoctor: loadDoctors,
  };
}
