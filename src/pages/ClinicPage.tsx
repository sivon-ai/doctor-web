import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  supabase,
  AVG_CONSULT_MINUTES,
  getDoctorDisplayName,
  getDoctorAddress,
  getUserDisplayName,
} from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Doctor, WorkingHours } from '../types';
import { format, addDays } from 'date-fns';
import {
  Stethoscope, MapPin, IndianRupee, Clock, Users, Hash,
  ArrowRight, Loader2, AlertCircle, UserPlus, Calendar, BadgeCheck,
} from 'lucide-react';

const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Generate 30-min slots between open and close HH:mm strings */
function buildTimeSlots(open: string, close: string): string[] {
  const [oh, om] = open.split(':').map(Number);
  const [ch, cm] = close.split(':').map(Number);
  if (Number.isNaN(oh) || Number.isNaN(ch)) return [];
  const startMin = oh * 60 + (om || 0);
  const endMin = ch * 60 + (cm || 0);
  const slots: string[] = [];
  for (let m = startMin; m + 30 <= endMin; m += 30) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

export default function ClinicPage() {
  const { doctorId } = useParams<{ doctorId: string }>();
  const { user, signUpGuest } = useAuth();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [loading, setLoading] = useState(() => Boolean(doctorId));
  const [waitingCount, setWaitingCount] = useState(0);
  const [existingToken, setExistingToken] = useState<{ id: string; num: number } | null>(null);

  const [mode, setMode] = useState<'walk_in' | 'scheduled'>('walk_in');
  const [selectedDate, setSelectedDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [selectedTime, setSelectedTime] = useState('');

  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [visitReason, setVisitReason] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [showGuestForm, setShowGuestForm] = useState(false);

  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [todayName] = useState(() => format(new Date(), 'EEEE'));

  useEffect(() => {
    if (!doctorId) return;

    async function fetchData() {
      const [{ data: doc }, { count }] = await Promise.all([
        supabase
          .from('doctors')
          .select('*')
          .eq('id', doctorId)
          .maybeSingle(),
        supabase
          .from('appointments')
          .select('*', { count: 'exact', head: true })
          .eq('doctor_id', doctorId)
          .eq('scheduled_date', today)
          .eq('status', 'waiting'),
      ]);

      if (doc) setDoctor(doc as Doctor);
      setWaitingCount(count ?? 0);
      setLoading(false);
    }
    fetchData();

    const channel = supabase
      .channel(`clinic-${doctorId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appointments',
          filter: `doctor_id=eq.${doctorId}`,
        },
        async () => {
          const { count } = await supabase
            .from('appointments')
            .select('*', { count: 'exact', head: true })
            .eq('doctor_id', doctorId)
            .eq('scheduled_date', today)
            .eq('status', 'waiting');
          setWaitingCount(count ?? 0);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'doctors',
          filter: `id=eq.${doctorId}`,
        },
        async () => {
          const { data: doc } = await supabase
            .from('doctors')
            .select('*')
            .eq('id', doctorId)
            .maybeSingle();
          if (doc) setDoctor(doc as Doctor);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [doctorId, today]);

  // Check if signed-in patient already has an active appointment today here
  useEffect(() => {
    if (!user || !doctorId) return;
    let active = true;
    supabase
      .from('appointments')
      .select('id, token_number')
      .eq('doctor_id', doctorId)
      .eq('patient_id', user.id)
      .eq('scheduled_date', today)
      .in('status', ['waiting', 'in_progress'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        setExistingToken(data ? { id: data.id, num: data.token_number } : null);
      });
    return () => {
      active = false;
    };
  }, [user, doctorId, today]);

  const existingTokenId = user && doctorId ? (existingToken?.id ?? null) : null;
  const existingTokenNum = user && doctorId ? (existingToken?.num ?? null) : null;

  // Upcoming 7 days for slot booking
  const upcomingDates = useMemo(
    () =>
      Array.from({ length: 7 }, (_, idx) => {
        const d = addDays(new Date(), idx);
        return {
          value: format(d, 'yyyy-MM-dd'),
          label: idx === 0 ? 'Today' : idx === 1 ? 'Tomorrow' : format(d, 'EEE, dd MMM'),
          dayName: format(d, 'EEEE'),
        };
      }),
    []
  );

  // Available slots for selected date from working_hours
  const availableSlots = useMemo(() => {
    const wh: WorkingHours = doctor?.working_hours ?? {};
    const dayObj = upcomingDates.find((d) => d.value === selectedDate);
    const schedule = dayObj ? wh[dayObj.dayName] : null;
    if (schedule?.open && schedule?.close) {
      return buildTimeSlots(schedule.open, schedule.close);
    }
    // If clinic hasn't populated working_hours yet, fall back to standard clinic slots
    if (Object.keys(wh).length === 0) {
      return buildTimeSlots('09:30', '17:30');
    }
    return [];
  }, [doctor, upcomingDates, selectedDate]);

  const effectiveSelectedTime = availableSlots.includes(selectedTime)
    ? selectedTime
    : (availableSlots[0] ?? '');

  const handleBookToken = async (patientId: string, patientNameFallback?: string, patientPhoneFallback?: string) => {
    if (!doctorId) return;
    if (mode === 'scheduled' && !effectiveSelectedTime) {
      setBookingError('Please choose an available time slot.');
      return;
    }

    setBooking(true);
    setBookingError(null);

    const targetDate = mode === 'walk_in' ? today : selectedDate;

    const { data: lastAppt } = await supabase
      .from('appointments')
      .select('token_number')
      .eq('doctor_id', doctorId)
      .eq('scheduled_date', targetDate)
      .order('token_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextToken = (lastAppt?.token_number ?? 0) + 1;

    const { data: appt, error: insertErr } = await supabase
      .from('appointments')
      .insert({
        patient_id: patientId,
        patient_name: patientNameFallback || (user ? getUserDisplayName(user) : null),
        patient_phone: patientPhoneFallback || user?.phone || null,
        doctor_id: doctorId,
        token_number: nextToken,
        status: 'waiting',
        appointment_type: mode,
        visit_reason: visitReason.trim() || null,
        scheduled_date: targetDate,
        scheduled_time: mode === 'scheduled' ? effectiveSelectedTime : null,
      })
      .select()
      .single();

    setBooking(false);
    if (insertErr) {
      setBookingError(insertErr.message);
      return;
    }
    if (appt) navigate(`/token/${appt.id}`);
  };

  const handleGuestBooking = async () => {
    if (!guestName.trim()) return;
    setBooking(true);
    setBookingError(null);
    const {
      user: guestUser,
      error: guestErr,
      isAnonymousDisabled,
    } = await signUpGuest(guestName.trim(), guestPhone.trim() || undefined);
    if (guestErr || !guestUser) {
      setBooking(false);
      setBookingError(
        isAnonymousDisabled
          ? 'Guest token booking requires enabling "Allow anonymous sign-ins" in Supabase (Authentication → Settings), or please sign in with Phone OTP / Google.'
          : (guestErr ?? 'Unable to create guest session.')
      );
      return;
    }
    await handleBookToken(guestUser.id, getUserDisplayName(guestUser), guestUser.phone ?? undefined);
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center text-slate-500 px-4">
        <AlertCircle className="h-8 w-8 mb-2 text-slate-400" />
        <p className="font-medium">Clinic not found</p>
        <Link to="/doctors" className="text-sm text-teal-700 hover:underline mt-2">
          Browse all doctors
        </Link>
      </div>
    );
  }

  const estimatedWait = waitingCount * AVG_CONSULT_MINUTES;
  const workingHours = doctor.working_hours ?? {};
  const hasWorkingHours = DAYS_ORDER.some((d) => Boolean(workingHours[d]));
  const isAcceptingQueue = doctor.is_accepting_queue !== false;
  const clinicFullAddress = getDoctorAddress(doctor);
  const canBookCurrentMode = mode === 'walk_in' ? isAcceptingQueue : availableSlots.length > 0;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-8 sm:px-6 space-y-6">
      {/* Doctor Profile Card */}
      <div className="card">
        <div className="flex items-start gap-4">
          <div className="h-16 w-16 rounded-full bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
            <Stethoscope className="h-8 w-8 text-teal-700" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <h1 className="text-xl font-bold text-slate-900">
                  {getDoctorDisplayName(doctor)}
                </h1>
                {doctor.is_verified !== false && <BadgeCheck className="h-5 w-5 text-teal-600" />}
              </div>
              {isAcceptingQueue ? (
                <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Walk-In Queue Open
                </span>
              ) : (
                <span className="badge badge-cancelled">Walk-In Paused</span>
              )}
            </div>

            <p className="text-teal-700 font-medium">{doctor.specialty}</p>
            <p className="text-sm text-slate-700 mt-1 font-semibold">{doctor.clinic_name}</p>
            {doctor.bio && <p className="text-sm text-slate-500 mt-2">{doctor.bio}</p>}

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
              {clinicFullAddress && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                  {clinicFullAddress}
                </span>
              )}
              <span className="flex items-center gap-1 font-semibold text-slate-800">
                <IndianRupee className="h-4 w-4 text-slate-400" />
                ₹{doctor.consultation_fee} Consultation Fee
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Existing Active Token Banner */}
      {existingTokenId && existingTokenNum !== null && (
        <div className="rounded-xl border-2 border-teal-300 bg-teal-50 p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal-900">
              You already have Token #{existingTokenNum} today
            </p>
            <p className="text-xs text-teal-700 mt-0.5">Track your live position in the queue</p>
          </div>
          <Link to={`/token/${existingTokenId}`} className="btn-primary text-sm py-2 px-4 shrink-0">
            Track Live <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* Live Queue Stats */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="card p-4 text-center">
          <Hash className="h-5 w-5 text-teal-600 mx-auto mb-1" />
          <p className="text-2xl font-bold text-slate-900">{doctor.current_token}</p>
          <p className="text-xs text-slate-500">Now Serving</p>
        </div>
        <div className="card p-4 text-center">
          <Users className="h-5 w-5 text-amber-500 mx-auto mb-1" />
          <p className="text-2xl font-bold text-slate-900">{waitingCount}</p>
          <p className="text-xs text-slate-500">Waiting</p>
        </div>
        <div className="card p-4 text-center">
          <Clock className="h-5 w-5 text-blue-500 mx-auto mb-1" />
          <p className="text-2xl font-bold text-slate-900">~{estimatedWait}m</p>
          <p className="text-xs text-slate-500">Est. Wait</p>
        </div>
      </div>

      {/* Consultation Hours */}
      <div className="card">
        <div className="flex items-center gap-2 font-semibold text-slate-900 mb-3">
          <Clock className="h-4 w-4 text-teal-600" />
          <span>Consultation Hours</span>
        </div>
        {hasWorkingHours ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            {DAYS_ORDER.map((day) => {
              const slot = workingHours[day];
              const isToday = day === todayName;
              return (
                <div
                  key={day}
                  className={`flex items-center justify-between py-1 px-2 rounded ${
                    isToday ? 'bg-teal-50 font-semibold text-teal-900' : 'text-slate-600'
                  }`}
                >
                  <span>{day.slice(0, 3)}</span>
                  <span>{slot ? `${slot.open} – ${slot.close}` : 'Closed'}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Standard clinic hours: 09:30 AM – 05:30 PM</p>
        )}
      </div>

      {/* Booking Card */}
      <div className="card">
        {/* Mode Tabs */}
        <div className="flex gap-1 p-1 bg-slate-100 rounded-lg mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('walk_in');
              setBookingError(null);
            }}
            className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
              mode === 'walk_in'
                ? 'bg-white text-teal-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Join Live Queue
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('scheduled');
              setBookingError(null);
            }}
            className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
              mode === 'scheduled'
                ? 'bg-white text-teal-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Book Time Slot
          </button>
        </div>

        {mode === 'walk_in' && !isAcceptingQueue ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-center">
            <AlertCircle className="h-6 w-6 text-amber-500 mx-auto mb-2" />
            <p className="font-medium text-amber-900">Walk-in queue is currently paused</p>
            <p className="text-sm text-amber-700 mt-1">
              Switch to &ldquo;Book Time Slot&rdquo; above to schedule an upcoming visit.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {mode === 'scheduled' && (
              <>
                <div>
                  <label className="label flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-teal-600" /> Select Date
                  </label>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {upcomingDates.map((d) => (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setSelectedDate(d.value)}
                        className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                          selectedDate === d.value
                            ? 'bg-teal-600 border-teal-600 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-teal-300'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Available Time Slots</label>
                  {availableSlots.length === 0 ? (
                    <p className="text-sm text-slate-500 bg-slate-50 rounded-lg p-3">
                      Clinic is closed on this day. Please choose another date.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-1">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedTime(slot)}
                          className={`rounded-lg border py-2 text-xs font-medium transition ${
                            effectiveSelectedTime === slot
                              ? 'bg-teal-50 border-teal-500 text-teal-800 font-semibold'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            <div>
              <label className="label">Visit Reason (optional)</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Fever, Follow-up, General Checkup"
                value={visitReason}
                onChange={(e) => setVisitReason(e.target.value)}
              />
            </div>

            {bookingError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
                {bookingError}
              </div>
            )}

            {user ? (
              <button
                className="btn-primary w-full"
                onClick={() => handleBookToken(user.id)}
                disabled={booking || !canBookCurrentMode}
              >
                {booking ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {mode === 'walk_in' ? 'Get Live Queue Token' : 'Confirm Appointment Slot'}
              </button>
            ) : (
              <div className="space-y-3">
                {!showGuestForm ? (
                  <>
                    <button
                      className="btn-primary w-full"
                      onClick={() => navigate(`/login?redirect=${encodeURIComponent(`/clinic/${doctorId}`)}`)}
                      disabled={!canBookCurrentMode}
                    >
                      Sign In with OTP / Google to Book
                    </button>
                    <button
                      className="btn-secondary w-full"
                      onClick={() => setShowGuestForm(true)}
                      disabled={!canBookCurrentMode}
                    >
                      <UserPlus className="h-4 w-4" />
                      Quick Guest Queue Join
                    </button>
                  </>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <div>
                      <label className="label">Patient Name *</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="Enter your full name"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label">Mobile Number (optional)</label>
                      <input
                        type="tel"
                        className="input"
                        placeholder="10-digit mobile number"
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        maxLength={14}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setShowGuestForm(false)}
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        className="btn-primary flex-1"
                        onClick={handleGuestBooking}
                        disabled={booking || !guestName.trim() || !canBookCurrentMode}
                      >
                        {booking ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ArrowRight className="h-4 w-4" />
                        )}
                        Get Guest Token
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
