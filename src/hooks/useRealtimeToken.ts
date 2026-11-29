import { useEffect, useState, useCallback } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase, AVG_CONSULT_MINUTES } from '../lib/supabase';
import type { Appointment, Doctor, QueuePosition } from '../types';

/**
 * Subscribe to real-time queue updates for a specific appointment.
 * Fetches the appointment first so the Realtime channel filter binds
 * to the resolved doctor_id cleanly.
 */
export function useRealtimeToken(appointmentId: string | undefined) {
  const [position, setPosition] = useState<QueuePosition | null>(null);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [loading, setLoading] = useState(() => Boolean(appointmentId));
  const [error, setError] = useState<string | null>(null);

  const computePosition = useCallback(async (myAppt: Appointment) => {
    const [docRes, aheadRes, totalRes] = await Promise.all([
      supabase
        .from('doctors')
        .select('*, user:users!doctors_user_id_fkey(*)')
        .eq('id', myAppt.doctor_id)
        .single(),
      supabase
        .from('appointments')
        .select('*', { count: 'exact', head: true })
        .eq('doctor_id', myAppt.doctor_id)
        .eq('scheduled_date', myAppt.scheduled_date)
        .eq('status', 'waiting')
        .lt('token_number', myAppt.token_number),
      supabase
        .from('appointments')
        .select('*', { count: 'exact', head: true })
        .eq('doctor_id', myAppt.doctor_id)
        .eq('scheduled_date', myAppt.scheduled_date)
        .eq('status', 'waiting'),
    ]);

    if (docRes.data) {
      setDoctor(docRes.data as Doctor);
    }

    const aheadCount = aheadRes.count ?? 0;
    const totalWaiting = totalRes.count ?? 0;
    const isWaiting = myAppt.status === 'waiting';
    // Position is number of people ahead while waiting (0 means next up)
    const estimatedWaitMinutes = isWaiting
      ? (aheadCount + 1) * AVG_CONSULT_MINUTES
      : 0;

    setAppointment(myAppt);
    setPosition({
      currentToken: docRes.data?.current_token ?? 0,
      myToken: myAppt.token_number,
      position: isWaiting ? aheadCount : 0,
      estimatedWaitMinutes,
      status: myAppt.status,
      totalWaiting,
    });
  }, []);

  useEffect(() => {
    if (!appointmentId) return;

    let isMounted = true;
    let channel: RealtimeChannel | null = null;

    async function init() {
      setError(null);

      const { data: myAppt, error: apptErr } = await supabase
        .from('appointments')
        .select('*')
        .eq('id', appointmentId)
        .maybeSingle();

      if (!isMounted) return;

      if (apptErr || !myAppt) {
        setError(apptErr?.message ?? 'Appointment not found');
        setLoading(false);
        return;
      }

      const typedAppt = myAppt as Appointment;
      await computePosition(typedAppt);
      if (!isMounted) return;
      setLoading(false);

      const refresh = async () => {
        const { data: latest } = await supabase
          .from('appointments')
          .select('*')
          .eq('id', appointmentId)
          .maybeSingle();
        if (isMounted && latest) {
          await computePosition(latest as Appointment);
        }
      };

      channel = supabase
        .channel(`token-${appointmentId}-${typedAppt.doctor_id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'appointments',
            filter: `doctor_id=eq.${typedAppt.doctor_id}`,
          },
          refresh
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'doctors',
            filter: `id=eq.${typedAppt.doctor_id}`,
          },
          refresh
        )
        .subscribe();
    }

    init();

    return () => {
      isMounted = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [appointmentId, computePosition]);

  const cancelToken = useCallback(async () => {
    if (!appointmentId) return { error: 'Missing appointment ID' };
    const { error: err } = await supabase
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', appointmentId);
    if (err) return { error: err.message };
    if (appointment) {
      await computePosition({ ...appointment, status: 'cancelled' });
    }
    return { error: null };
  }, [appointmentId, appointment, computePosition]);

  return { position, appointment, doctor, loading, error, cancelToken };
}
