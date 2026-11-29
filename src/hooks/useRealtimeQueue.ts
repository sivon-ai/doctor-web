import { useEffect, useState, useCallback } from 'react';
import { supabase, createEphemeralClient, formatPhone, AVG_CONSULT_MINUTES } from '../lib/supabase';
import type { Appointment } from '../types';
import { format } from 'date-fns';

export interface WalkInInput {
  patientName: string;
  patientPhone?: string;
  visitReason?: string;
}

/**
 * Real-time queue hook for the doctor & receptionist dashboard.
 * Returns today's appointments with live Supabase Realtime sync & queue actions.
 */
export function useRealtimeQueue(doctorId: string | undefined) {
  const [queue, setQueue] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(() => Boolean(doctorId));
  const [isAccepting, setIsAccepting] = useState(true);
  const [currentToken, setCurrentToken] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'));

  const fetchQueue = useCallback(async () => {
    if (!doctorId) return;

    const { data, error } = await supabase
      .from('appointments')
      .select('*, patient:users!appointments_patient_id_fkey(*)')
      .eq('doctor_id', doctorId)
      .eq('scheduled_date', today)
      .order('token_number', { ascending: true });

    if (error) {
      setActionError(error.message);
    } else if (data) {
      setQueue(data as Appointment[]);
    }
    setLoading(false);
  }, [doctorId, today]);

  const fetchDoctorStatus = useCallback(async () => {
    if (!doctorId) return;
    const { data } = await supabase
      .from('doctors')
      .select('is_accepting_queue, current_token')
      .eq('id', doctorId)
      .maybeSingle();
    if (data) {
      setIsAccepting(data.is_accepting_queue);
      setCurrentToken(data.current_token ?? 0);
    }
  }, [doctorId]);

  useEffect(() => {
    if (!doctorId) return;

    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void fetchQueue();
        void fetchDoctorStatus();
      }
    });

    const channel = supabase
      .channel(`queue-${doctorId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appointments',
          filter: `doctor_id=eq.${doctorId}`,
        },
        () => fetchQueue()
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'doctors',
          filter: `id=eq.${doctorId}`,
        },
        () => fetchDoctorStatus()
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [doctorId, fetchQueue, fetchDoctorStatus]);

  const callPatient = useCallback(
    async (appointmentId: string) => {
      if (!doctorId) return;
      setActionError(null);

      const target = queue.find((a) => a.id === appointmentId);
      if (!target) return;

      // Complete any currently active consultation first
      const current = queue.find((a) => a.status === 'in_progress' && a.id !== appointmentId);
      if (current) {
        await supabase
          .from('appointments')
          .update({ status: 'completed', completed_at: new Date().toISOString() })
          .eq('id', current.id);
      }

      const { error: startErr } = await supabase
        .from('appointments')
        .update({ status: 'in_progress', started_at: new Date().toISOString() })
        .eq('id', target.id);

      if (startErr) {
        setActionError(startErr.message);
        return;
      }

      await supabase
        .from('doctors')
        .update({ current_token: target.token_number })
        .eq('id', doctorId);

      await Promise.all([fetchQueue(), fetchDoctorStatus()]);
    },
    [doctorId, queue, fetchQueue, fetchDoctorStatus]
  );

  const callNext = useCallback(async () => {
    const next = queue.find((a) => a.status === 'waiting');
    if (!next) return;
    await callPatient(next.id);
  }, [queue, callPatient]);

  const markDone = useCallback(
    async (appointmentId: string) => {
      setActionError(null);
      const { error } = await supabase
        .from('appointments')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', appointmentId);
      if (error) {
        setActionError(error.message);
        return;
      }
      await fetchQueue();
    },
    [fetchQueue]
  );

  const markNoShow = useCallback(
    async (appointmentId: string) => {
      setActionError(null);
      const { error } = await supabase
        .from('appointments')
        .update({ status: 'no_show' })
        .eq('id', appointmentId);
      if (error) {
        setActionError(error.message);
        return;
      }
      await fetchQueue();
    },
    [fetchQueue]
  );

  const cancelAppointment = useCallback(
    async (appointmentId: string) => {
      setActionError(null);
      const { error } = await supabase
        .from('appointments')
        .update({ status: 'cancelled' })
        .eq('id', appointmentId);
      if (error) {
        setActionError(error.message);
        return;
      }
      await fetchQueue();
    },
    [fetchQueue]
  );

  const toggleAccepting = useCallback(async () => {
    if (!doctorId) return;
    setActionError(null);
    const newVal = !isAccepting;
    const { error } = await supabase
      .from('doctors')
      .update({ is_accepting_queue: newVal })
      .eq('id', doctorId);
    if (error) {
      setActionError(error.message);
      return;
    }
    setIsAccepting(newVal);
  }, [doctorId, isAccepting]);

  const addWalkIn = useCallback(
    async ({ patientName, patientPhone, visitReason }: WalkInInput): Promise<{ error: string | null }> => {
      if (!doctorId) return { error: 'Doctor profile not loaded' };
      setActionError(null);

      // Query DB directly for latest token number to prevent duplicates
      const { data: latestRow } = await supabase
        .from('appointments')
        .select('token_number')
        .eq('doctor_id', doctorId)
        .eq('scheduled_date', today)
        .order('token_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextToken = (latestRow?.token_number ?? 0) + 1;
      const cleanName = patientName.trim();
      const cleanPhone = patientPhone?.trim() ? formatPhone(patientPhone) : null;

      // Primary path: insert walk-in directly using doctor/receptionist session
      const { error: directErr } = await supabase.from('appointments').insert({
        patient_id: null,
        patient_name: cleanName,
        patient_phone: cleanPhone,
        doctor_id: doctorId,
        token_number: nextToken,
        status: 'waiting',
        appointment_type: 'walk_in',
        visit_reason: visitReason?.trim() || null,
        scheduled_date: today,
      });

      if (!directErr) {
        await fetchQueue();
        return { error: null };
      }

      // Fallback path for legacy schemas where patient_id is NOT NULL:
      // Use an isolated ephemeral client so the active doctor session is untouched.
      const ephemeral = createEphemeralClient();
      const { data: anonData, error: anonErr } = await ephemeral.auth.signInAnonymously({
        options: { data: { name: cleanName, role: 'patient' } },
      });

      if (anonErr || !anonData?.user) {
        const msg = directErr.message || anonErr?.message || 'Unable to add walk-in patient';
        setActionError(msg);
        return { error: msg };
      }

      await ephemeral.from('users').upsert(
        {
          id: anonData.user.id,
          name: cleanName,
          phone: cleanPhone,
          role: 'patient',
        },
        { onConflict: 'id' }
      );

      const { error: fallbackInsertErr } = await supabase.from('appointments').insert({
        patient_id: anonData.user.id,
        patient_name: cleanName,
        patient_phone: cleanPhone,
        doctor_id: doctorId,
        token_number: nextToken,
        status: 'waiting',
        appointment_type: 'walk_in',
        visit_reason: visitReason?.trim() || null,
        scheduled_date: today,
      });

      if (fallbackInsertErr) {
        setActionError(fallbackInsertErr.message);
        return { error: fallbackInsertErr.message };
      }

      await fetchQueue();
      return { error: null };
    },
    [doctorId, today, fetchQueue]
  );

  const waiting = queue.filter((a) => a.status === 'waiting');
  const inProgress = queue.find((a) => a.status === 'in_progress');
  const completed = queue.filter((a) => a.status === 'completed');
  const skippedOrCancelled = queue.filter((a) => a.status === 'no_show' || a.status === 'cancelled');
  const estimatedWaitMinutes = waiting.length * AVG_CONSULT_MINUTES;

  return {
    queue,
    waiting,
    inProgress,
    completed,
    skippedOrCancelled,
    loading,
    isAccepting,
    currentToken,
    estimatedWaitMinutes,
    actionError,
    callNext,
    callPatient,
    markDone,
    markNoShow,
    cancelAppointment,
    toggleAccepting,
    addWalkIn,
    fetchQueue,
  };
}
