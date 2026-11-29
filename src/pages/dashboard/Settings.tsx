import { useState } from 'react';
import { supabase, getUserDisplayName } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useActiveDoctor } from '../../hooks/useActiveDoctor';
import type { Doctor, WorkingHours } from '../../types';
import { Save, Loader2, CheckCircle2 } from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DEFAULT_HOURS: WorkingHours = {
  Monday: { open: '09:30', close: '17:30' },
  Tuesday: { open: '09:30', close: '17:30' },
  Wednesday: { open: '09:30', close: '17:30' },
  Thursday: { open: '09:30', close: '17:30' },
  Friday: { open: '09:30', close: '17:30' },
  Saturday: { open: '09:30', close: '14:00' },
};

function SettingsForm({
  doctor,
  userId,
  defaultName,
  refreshDoctor,
  refreshProfile,
}: {
  doctor: Doctor | null;
  userId: string;
  defaultName: string;
  refreshDoctor: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [doctorName, setDoctorName] = useState(() => doctor?.name?.trim() || defaultName);
  const [specialty, setSpecialty] = useState(() => doctor?.specialty ?? '');
  const [bio, setBio] = useState(() => doctor?.bio ?? '');
  const [clinicName, setClinicName] = useState(() => doctor?.clinic_name ?? '');
  const [clinicAddress, setClinicAddress] = useState(() => doctor?.clinic_address ?? '');
  const [city, setCity] = useState(() => doctor?.city ?? '');
  const [area, setArea] = useState(() => doctor?.area ?? '');
  const [fee, setFee] = useState(() => doctor?.consultation_fee ?? 300);
  const [hours, setHours] = useState<WorkingHours>(() =>
    doctor?.working_hours && Object.keys(doctor.working_hours).length > 0
      ? doctor.working_hours
      : DEFAULT_HOURS
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    const trimmedName = doctorName.trim() || defaultName;

    const payload = {
      name: trimmedName,
      specialty: specialty.trim(),
      bio: bio.trim() || null,
      clinic_name: clinicName.trim(),
      clinic_address: clinicAddress.trim(),
      city: city.trim(),
      area: area.trim() || null,
      consultation_fee: Math.max(0, Number(fee) || 0),
      working_hours: hours,
    };

    const result = doctor
      ? await supabase.from('doctors').update(payload).eq('id', doctor.id)
      : await supabase.from('doctors').insert({ ...payload, user_id: userId });

    if (result.error) {
      setSaving(false);
      setError(result.error.message);
      return;
    }

    await supabase.from('users').update({ name: trimmedName }).eq('id', userId);
    await Promise.all([refreshDoctor(), refreshProfile()]);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const updateHours = (day: string, field: 'open' | 'close', value: string) => {
    setHours((prev) => ({
      ...prev,
      [day]: { ...(prev[day] ?? { open: '09:30', close: '17:30' }), [field]: value },
    }));
  };

  const toggleDay = (day: string) => {
    setHours((prev) => {
      if (prev[day]) {
        const next = { ...prev };
        delete next[day];
        return next;
      }
      return { ...prev, [day]: { open: '09:30', close: '17:30' } };
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="card">
        <h2 className="font-semibold text-slate-900 mb-4">Doctor Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="label">Doctor Full Name *</label>
            <input
              type="text"
              className="input"
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              placeholder="e.g. Dr. Ananya Sharma"
              required
            />
          </div>
          <div>
            <label className="label">Specialty *</label>
            <input
              type="text"
              className="input"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="e.g. General Physician"
              required
            />
          </div>
          <div>
            <label className="label">Consultation Fee (₹) *</label>
            <input
              type="number"
              className="input"
              value={fee}
              onChange={(e) => setFee(Number(e.target.value))}
              min={0}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Professional Bio</label>
            <textarea
              className="input min-h-[80px]"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Qualifications, years of experience, areas of focus…"
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="font-semibold text-slate-900 mb-4">Clinic Location</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="label">Clinic Name *</label>
            <input
              type="text"
              className="input"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              placeholder="e.g. CareWell Family Clinic"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Street Address *</label>
            <input
              type="text"
              className="input"
              value={clinicAddress}
              onChange={(e) => setClinicAddress(e.target.value)}
              placeholder="Building, floor, landmark"
              required
            />
          </div>
          <div>
            <label className="label">City *</label>
            <input
              type="text"
              className="input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Bengaluru"
              required
            />
          </div>
          <div>
            <label className="label">Area / Locality</label>
            <input
              type="text"
              className="input"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="e.g. Indiranagar"
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="font-semibold text-slate-900 mb-4">Consultation Hours</h2>
        <div className="space-y-3">
          {DAYS.map((day) => {
            const slot = hours[day];
            return (
              <div key={day} className="flex flex-wrap items-center gap-3 sm:gap-4">
                <label className="flex items-center gap-2 w-28 cursor-pointer">
                  <input
                    type="checkbox"
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    checked={Boolean(slot)}
                    onChange={() => toggleDay(day)}
                  />
                  <span className="text-sm font-medium text-slate-700">{day.slice(0, 3)}</span>
                </label>
                {slot ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      className="input !w-32 text-sm py-1.5"
                      value={slot.open}
                      onChange={(e) => updateHours(day, 'open', e.target.value)}
                    />
                    <span className="text-slate-400 text-sm">to</span>
                    <input
                      type="time"
                      className="input !w-32 text-sm py-1.5"
                      value={slot.close}
                      onChange={(e) => updateHours(day, 'close', e.target.value)}
                    />
                  </div>
                ) : (
                  <span className="text-sm text-slate-400">Closed</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-center gap-4">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {doctor ? 'Save Settings' : 'Create Clinic Profile'}
        </button>
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-sm text-emerald-700 font-medium">
            <CheckCircle2 className="h-4 w-4" /> Settings saved!
          </span>
        )}
      </div>
    </form>
  );
}

export default function Settings() {
  const { user, refreshProfile } = useAuth();
  const { doctor, loading, refreshDoctor } = useActiveDoctor();

  if (loading || !user) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Clinic Profile &amp; Schedule</h1>
        <p className="text-sm text-slate-500 mt-1">
          {doctor && doctor.clinic_name
            ? 'Changes appear immediately on your public QR page and doctor directory listing.'
            : 'Complete your clinic details and working hours to start accepting walk-in and scheduled patients.'}
        </p>
      </div>

      <SettingsForm
        key={doctor?.id ?? 'new-clinic'}
        doctor={doctor}
        userId={user.id}
        defaultName={getUserDisplayName(user, 'Doctor')}
        refreshDoctor={refreshDoctor}
        refreshProfile={refreshProfile}
      />
    </div>
  );
}
