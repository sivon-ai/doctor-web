import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, getDoctorDisplayName, getUserDisplayName } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Appointment, Prescription } from '../types';
import { PrescriptionView } from '../components/PrescriptionView';
import {
  Calendar, Loader2, ChevronDown, ChevronUp, Printer, Eye,
} from 'lucide-react';
import { clsx } from 'clsx';

function normalizePrescription(rx: Appointment['prescription']): Prescription | null {
  if (!rx) return null;
  if (Array.isArray(rx)) return rx[0] ?? null;
  return rx;
}

export default function MyAppointments() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    async function fetchData() {
      const { data } = await supabase
        .from('appointments')
        .select(`
          *,
          doctor:doctors!appointments_doctor_id_fkey(*, user:users!doctors_user_id_fkey(*)),
          prescription:prescriptions!prescriptions_appointment_id_fkey(*)
        `)
        .eq('patient_id', user!.id)
        .order('created_at', { ascending: false });
      if (data) setAppointments(data as Appointment[]);
      setLoading(false);
    }
    fetchData();
  }, [user]);

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  const badgeClass: Record<string, string> = {
    waiting: 'badge-waiting',
    in_progress: 'badge-in-progress',
    completed: 'badge-completed',
    cancelled: 'badge-cancelled',
    no_show: 'badge-no-show',
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="print:hidden flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">My Appointments &amp; Prescriptions</h1>
        <Link to="/doctors" className="btn-secondary text-sm py-2">
          Book New
        </Link>
      </div>

      {appointments.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">
          <Calendar className="h-10 w-10 mx-auto mb-3 text-slate-300" />
          <p className="font-medium text-slate-700">No appointments yet</p>
          <p className="text-sm mt-1">
            <Link to="/doctors" className="text-teal-700 font-medium hover:underline">
              Find a verified doctor
            </Link>{' '}
            to book your visit.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((appt) => {
            const rawRx = normalizePrescription(appt.prescription);
            const rxWithDoctor: Prescription | null = rawRx
              ? { ...rawRx, doctor: rawRx.doctor ?? appt.doctor ?? undefined }
              : null;
            const isExpanded = expandedId === appt.id;

            return (
              <div
                key={appt.id}
                className={clsx(
                  'card',
                  expandedId && !isExpanded ? 'print:hidden' : ''
                )}
              >
                <div className="print:hidden flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="token-display !h-12 !w-12 !text-lg shrink-0">
                      #{appt.token_number}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">
                        {getDoctorDisplayName(appt.doctor)}
                      </p>
                      <p className="text-sm text-slate-500">
                        {appt.doctor?.specialty} · {appt.doctor?.clinic_name}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {new Date(appt.scheduled_date).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                        {appt.scheduled_time && ` at ${appt.scheduled_time}`}
                        {appt.visit_reason && ` · ${appt.visit_reason}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={clsx('badge capitalize', badgeClass[appt.status])}>
                      {appt.status.replace('_', ' ')}
                    </span>
                    {(appt.status === 'waiting' || appt.status === 'in_progress') && (
                      <Link
                        to={`/token/${appt.id}`}
                        className="text-xs font-medium text-teal-700 hover:underline flex items-center gap-1"
                      >
                        <Eye className="h-3.5 w-3.5" /> Track Live
                      </Link>
                    )}
                  </div>
                </div>

                {rxWithDoctor && (
                  <div className="mt-4 border-t border-slate-100 pt-4 print:border-0 print:mt-0 print:pt-0">
                    <button
                      className="print:hidden text-sm text-teal-700 hover:text-teal-800 flex items-center gap-1 font-semibold"
                      onClick={() => setExpandedId(isExpanded ? null : appt.id)}
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                      {isExpanded ? 'Hide Prescription' : 'View Digital Prescription'}
                    </button>

                    {isExpanded && (
                      <div className="mt-4 print:mt-0">
                        <PrescriptionView
                          prescription={rxWithDoctor}
                          patientName={user ? getUserDisplayName(user) : undefined}
                          printable
                        />
                        <button
                          className="print:hidden btn-secondary text-sm mt-4"
                          onClick={() => window.print()}
                        >
                          <Printer className="h-4 w-4" /> Print Prescription
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
