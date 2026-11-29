import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useRealtimeToken } from '../hooks/useRealtimeToken';
import { getDoctorDisplayName } from '../lib/supabase';
import {
  Hash, Users, Clock, Loader2, CheckCircle2, XCircle,
  AlertTriangle, MapPin, Stethoscope, FileText,
} from 'lucide-react';
import { clsx } from 'clsx';

export default function TokenTracker() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const { position, appointment, doctor, loading, error, cancelToken } = useRealtimeToken(appointmentId);
  const [cancelling, setCancelling] = useState(false);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel your queue token?')) return;
    setCancelling(true);
    await cancelToken();
    setCancelling(false);
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!position || error) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center text-slate-500 px-4">
        <AlertTriangle className="h-8 w-8 mb-2 text-amber-500" />
        <p className="font-medium">{error ?? 'Appointment not found'}</p>
        <Link to="/doctors" className="text-sm text-teal-700 hover:underline mt-2">
          Find a Doctor
        </Link>
      </div>
    );
  }

  const statusConfig: Record<string, { color: string; icon: React.ReactNode; label: string; desc: string }> = {
    waiting: {
      color: 'bg-amber-50 border-amber-200',
      icon: <Clock className="h-10 w-10 text-amber-500" />,
      label: 'Waiting in Queue',
      desc: "Stay tuned — your position updates automatically as the doctor calls patients.",
    },
    in_progress: {
      color: 'bg-blue-50 border-blue-200',
      icon: <Users className="h-10 w-10 text-blue-600 animate-pulse" />,
      label: "It's Your Turn!",
      desc: 'The doctor is ready to see you now. Please proceed to the consultation room.',
    },
    completed: {
      color: 'bg-emerald-50 border-emerald-200',
      icon: <CheckCircle2 className="h-10 w-10 text-emerald-600" />,
      label: 'Consultation Completed',
      desc: 'Your visit is complete. View or print your digital prescription in My Appointments.',
    },
    cancelled: {
      color: 'bg-slate-100 border-slate-200',
      icon: <XCircle className="h-10 w-10 text-slate-400" />,
      label: 'Cancelled',
      desc: 'This appointment has been cancelled.',
    },
    no_show: {
      color: 'bg-red-50 border-red-200',
      icon: <AlertTriangle className="h-10 w-10 text-red-500" />,
      label: 'Marked No-Show',
      desc: 'Your token was skipped. Please speak to clinic reception for re-entry.',
    },
  };

  const sc = statusConfig[position.status] ?? statusConfig.waiting;

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:px-6 space-y-6">
      {/* Clinic Info */}
      {doctor && (
        <div className="card p-4 flex items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-teal-50 flex items-center justify-center shrink-0">
            <Stethoscope className="h-5 w-5 text-teal-700" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900 truncate">
              {getDoctorDisplayName(doctor)}
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0" />
              {doctor.clinic_name} · {doctor.city}
            </p>
          </div>
        </div>
      )}

      {/* Token Number */}
      <div className="text-center">
        <p className="text-xs uppercase tracking-wider font-semibold text-slate-500 mb-2">
          Your Token Number
        </p>
        <div className="inline-flex h-28 w-28 items-center justify-center rounded-full bg-teal-100 border-4 border-teal-200 shadow-sm">
          <span className="text-5xl font-extrabold text-teal-800">#{position.myToken}</span>
        </div>
        {appointment?.scheduled_time && (
          <p className="mt-2 text-xs font-medium text-slate-500">
            Scheduled slot: {appointment.scheduled_date} at {appointment.scheduled_time}
          </p>
        )}
      </div>

      {/* Status Card */}
      <div className={clsx('card border-2 text-center', sc.color)}>
        <div className="flex justify-center mb-3">{sc.icon}</div>
        <h2 className="text-xl font-bold text-slate-900">{sc.label}</h2>
        <p className="text-sm text-slate-600 mt-2">{sc.desc}</p>
        {appointment?.visit_reason && (
          <p className="mt-3 text-xs text-slate-500">
            Reason: <span className="font-medium text-slate-700">{appointment.visit_reason}</span>
          </p>
        )}
      </div>

      {/* Live Stats */}
      {(position.status === 'waiting' || position.status === 'in_progress') && (
        <div className="grid grid-cols-3 gap-3">
          <div className="card p-4 text-center">
            <Hash className="h-5 w-5 text-teal-600 mx-auto mb-1" />
            <p className="text-xl font-bold text-slate-900">{position.currentToken}</p>
            <p className="text-xs text-slate-500">Now Serving</p>
          </div>
          <div className="card p-4 text-center">
            <Users className="h-5 w-5 text-amber-500 mx-auto mb-1" />
            <p className="text-xl font-bold text-slate-900">{position.position}</p>
            <p className="text-xs text-slate-500">Ahead of You</p>
          </div>
          <div className="card p-4 text-center">
            <Clock className="h-5 w-5 text-blue-500 mx-auto mb-1" />
            <p className="text-xl font-bold text-slate-900">~{position.estimatedWaitMinutes}m</p>
            <p className="text-xs text-slate-500">Est. Wait</p>
          </div>
        </div>
      )}

      {/* Actions */}
      {position.status === 'waiting' && (
        <div className="space-y-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-1.5 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Realtime updates active
          </div>
          <div>
            <button
              onClick={handleCancel}
              disabled={cancelling}
              className="text-xs text-slate-500 hover:text-red-600 underline underline-offset-4"
            >
              {cancelling ? 'Cancelling…' : 'Cancel this token'}
            </button>
          </div>
        </div>
      )}

      {position.status === 'completed' && (
        <Link to="/my-appointments" className="btn-primary w-full">
          <FileText className="h-4 w-4" /> View Digital Prescription
        </Link>
      )}
    </div>
  );
}
