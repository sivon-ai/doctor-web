import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useActiveDoctor } from '../../hooks/useActiveDoctor';
import { useRealtimeQueue } from '../../hooks/useRealtimeQueue';
import { getDoctorDisplayName, getUserDisplayName } from '../../lib/supabase';
import {
  Play, CheckCircle2, XCircle, SkipForward, Users, Hash, Clock,
  Loader2, UserPlus, X, FileText, Settings, Phone,
} from 'lucide-react';
import { clsx } from 'clsx';

export default function DashboardHome() {
  const { doctor, doctors, loading: doctorLoading, selectDoctor } = useActiveDoctor();
  const {
    waiting,
    inProgress,
    completed,
    skippedOrCancelled,
    loading: queueLoading,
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
  } = useRealtimeQueue(doctor?.id);

  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInReason, setWalkInReason] = useState('');
  const [addingWalkIn, setAddingWalkIn] = useState(false);
  const [walkInError, setWalkInError] = useState<string | null>(null);
  const [todayDisplay] = useState(() =>
    new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  );

  const handleAddWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInName.trim()) return;
    setAddingWalkIn(true);
    setWalkInError(null);
    const { error } = await addWalkIn({
      patientName: walkInName.trim(),
      patientPhone: walkInPhone.trim() || undefined,
      visitReason: walkInReason.trim() || undefined,
    });
    setAddingWalkIn(false);
    if (error) {
      setWalkInError(error);
      return;
    }
    setWalkInName('');
    setWalkInPhone('');
    setWalkInReason('');
    setShowWalkInModal(false);
  };

  if (doctorLoading || (doctor && queueLoading)) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="card max-w-lg mx-auto mt-10 text-center py-10">
        <Settings className="h-10 w-10 text-teal-600 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-slate-900">Complete Your Clinic Profile</h2>
        <p className="text-sm text-slate-500 mt-2">
          Set up your clinic name, specialty, address, and consultation hours to start accepting patients.
        </p>
        <Link to="/dashboard/settings" className="btn-primary mt-6 inline-flex">
          Go to Clinic Settings
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">Live Queue Command Center</h1>
            {doctors.length > 1 && (
              <select
                className="input !w-auto text-sm py-1.5"
                value={doctor.id}
                onChange={(e) => selectDoctor(e.target.value)}
                aria-label="Select clinic doctor"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.clinic_name || 'Clinic'} ({getDoctorDisplayName(d)})
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {doctor.clinic_name} · {todayDisplay}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Queue Intake Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isAccepting}
            onClick={toggleAccepting}
            className={clsx(
              'inline-flex items-center gap-3 rounded-lg border px-4 py-2 text-sm font-semibold transition',
              isAccepting
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
            )}
          >
            <span
              className={clsx(
                'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors',
                isAccepting ? 'bg-emerald-600' : 'bg-slate-400'
              )}
            >
              <span
                className={clsx(
                  'inline-block h-4 w-4 transform rounded-full bg-white shadow transition mt-0.5',
                  isAccepting ? 'translate-x-4 ml-0.5' : 'translate-x-0.5'
                )}
              />
            </span>
            <span>{isAccepting ? 'Accepting Walk-Ins' : 'Queue Paused'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWalkInError(null);
              setShowWalkInModal(true);
            }}
            className="btn-secondary text-sm py-2"
          >
            <UserPlus className="h-4 w-4" />
            Add Walk-In Patient
          </button>
        </div>
      </div>

      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5 text-center">
          <Users className="h-5 w-5 text-amber-500 mx-auto mb-1.5" />
          <p className="text-2xl font-bold text-slate-900">{waiting.length}</p>
          <p className="text-xs text-slate-500">Waiting in Queue</p>
        </div>
        <div className="card p-5 text-center">
          <Hash className="h-5 w-5 text-blue-600 mx-auto mb-1.5" />
          <p className="text-2xl font-bold text-slate-900">
            {inProgress ? `#${inProgress.token_number}` : currentToken ? `#${currentToken}` : '-'}
          </p>
          <p className="text-xs text-slate-500">Now Serving</p>
        </div>
        <div className="card p-5 text-center">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 mx-auto mb-1.5" />
          <p className="text-2xl font-bold text-slate-900">{completed.length}</p>
          <p className="text-xs text-slate-500">Completed Today</p>
        </div>
        <div className="card p-5 text-center">
          <Clock className="h-5 w-5 text-teal-600 mx-auto mb-1.5" />
          <p className="text-2xl font-bold text-slate-900">~{estimatedWaitMinutes}m</p>
          <p className="text-xs text-slate-500">Est. Queue Wait</p>
        </div>
      </div>

      {/* Primary Action Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={callNext}
          disabled={waiting.length === 0}
          className="btn-primary text-base py-3 px-6"
        >
          <Play className="h-5 w-5" />
          Call Next Patient {waiting[0] ? `(#${waiting[0].token_number})` : ''}
        </button>
        <Link to="/dashboard/qr" className="btn-secondary text-sm py-3">
          Clinic QR Poster
        </Link>
      </div>

      {/* Current Active Patient */}
      {inProgress && (
        <div className="card border-2 border-blue-200 bg-blue-50/70">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="token-display !bg-blue-600 !text-white shrink-0">
                #{inProgress.token_number}
              </div>
              <div>
                <span className="badge badge-in-progress mb-1">In Consultation</span>
                <p className="text-lg font-bold text-slate-900">
                  {getUserDisplayName(inProgress.patient, inProgress.patient_name ?? 'Patient')}
                </p>
                <p className="text-sm text-slate-600">
                  {inProgress.visit_reason ?? 'General consultation'}
                  {(inProgress.patient?.phone ?? inProgress.patient_phone) && (
                    <span className="ml-2 text-slate-500">
                      · {inProgress.patient?.phone ?? inProgress.patient_phone}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/dashboard/prescribe/${inProgress.id}`}
                className="btn-primary text-sm py-2"
              >
                <FileText className="h-4 w-4" />
                Write Rx
              </Link>
              <button
                onClick={() => markDone(inProgress.id)}
                className="btn-secondary text-sm py-2 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Done
              </button>
              <button
                onClick={() => markNoShow(inProgress.id)}
                className="btn-secondary text-sm py-2 text-red-600 border-red-200 hover:bg-red-50"
              >
                <SkipForward className="h-4 w-4" />
                No-Show
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Waiting Queue List */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-slate-900">
            Waiting Queue ({waiting.length})
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Live Sync
          </span>
        </div>

        {waiting.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No patients currently waiting. Use &ldquo;Add Walk-In Patient&rdquo; or share your clinic QR code.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {waiting.map((appt) => {
              const name = getUserDisplayName(appt.patient, appt.patient_name ?? 'Patient');
              const phone = appt.patient?.phone ?? appt.patient_phone;
              return (
                <div
                  key={appt.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="token-display !h-11 !w-11 !text-sm shrink-0">
                      #{appt.token_number}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 text-sm truncate">{name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {appt.visit_reason ?? 'General visit'} ·{' '}
                        {appt.appointment_type === 'scheduled' && appt.scheduled_time
                          ? `Scheduled ${appt.scheduled_time}`
                          : 'Walk-in'}
                        {phone && (
                          <span className="inline-flex items-center gap-0.5 ml-2 text-slate-400">
                            <Phone className="h-3 w-3" /> {phone}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => callPatient(appt.id)}
                      className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 transition"
                    >
                      Call
                    </button>
                    <button
                      onClick={() => markNoShow(appt.id)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50 transition flex items-center gap-1"
                      title="Skip / No-Show"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Skip
                    </button>
                    <button
                      onClick={() => cancelAppointment(appt.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 transition rounded-lg hover:bg-red-50"
                      title="Cancel Appointment"
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Completed & Skipped Today */}
      {completed.length > 0 && (
        <div className="card">
          <h2 className="font-semibold text-slate-900 mb-4">
            Completed Today ({completed.length})
          </h2>
          <div className="divide-y divide-slate-100">
            {completed.map((appt) => (
              <div key={appt.id} className="flex items-center justify-between py-3 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="token-display !h-10 !w-10 !text-sm !bg-emerald-100 !text-emerald-700 shrink-0">
                    #{appt.token_number}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 text-sm truncate">
                      {getUserDisplayName(appt.patient, appt.patient_name ?? 'Patient')}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {appt.visit_reason ?? 'Consultation'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/dashboard/prescribe/${appt.id}`}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Rx
                  </Link>
                  <span className="badge badge-completed">Done</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {skippedOrCancelled.length > 0 && (
        <div className="card">
          <h2 className="font-semibold text-slate-700 text-sm mb-3">
            Skipped / Cancelled Today ({skippedOrCancelled.length})
          </h2>
          <div className="divide-y divide-slate-100">
            {skippedOrCancelled.map((appt) => (
              <div key={appt.id} className="flex items-center justify-between py-2.5 text-sm">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    #{appt.token_number}
                  </span>
                  <span className="text-slate-700">
                    {getUserDisplayName(appt.patient, appt.patient_name ?? 'Patient')}
                  </span>
                </div>
                <span
                  className={clsx(
                    'badge',
                    appt.status === 'no_show' ? 'badge-no-show' : 'badge-cancelled'
                  )}
                >
                  {appt.status === 'no_show' ? 'No-Show' : 'Cancelled'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Walk-In Patient Modal */}
      {showWalkInModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="card w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Add Walk-In Patient</h2>
              <button
                onClick={() => setShowWalkInModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddWalkIn} className="space-y-4">
              <div>
                <label className="label">Patient Name *</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Enter patient full name"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="label">Phone Number (optional)</label>
                <input
                  type="tel"
                  className="input"
                  placeholder="10-digit mobile (+91 default)"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  maxLength={14}
                />
              </div>
              <div>
                <label className="label">Visit Reason (optional)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Fever, Follow-up, Checkup"
                  value={walkInReason}
                  onChange={(e) => setWalkInReason(e.target.value)}
                />
              </div>

              {walkInError && (
                <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {walkInError}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  className="btn-secondary flex-1"
                  onClick={() => setShowWalkInModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1"
                  disabled={addingWalkIn || !walkInName.trim()}
                >
                  {addingWalkIn ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  Issue Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
