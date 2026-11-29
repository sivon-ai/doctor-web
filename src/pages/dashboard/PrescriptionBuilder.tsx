import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase, getUserDisplayName } from '../../lib/supabase';
import { useActiveDoctor } from '../../hooks/useActiveDoctor';
import type { Medicine, MedicineFrequency, Appointment } from '../../types';
import {
  Plus, Trash2, Save, Loader2, ArrowLeft, Sun, CloudSun, Moon, CheckCircle2,
} from 'lucide-react';

const createEmptyMedicine = (): Medicine => ({
  name: '',
  dosage: '',
  frequency: ['morning', 'night'],
  duration_days: 5,
  instructions: null,
});

const freqOptions: { key: MedicineFrequency; label: string; icon: React.ReactNode }[] = [
  { key: 'morning', label: 'Morning', icon: <Sun className="h-4 w-4 text-amber-500" /> },
  { key: 'afternoon', label: 'Afternoon', icon: <CloudSun className="h-4 w-4 text-orange-500" /> },
  { key: 'night', label: 'Night', icon: <Moon className="h-4 w-4 text-indigo-500" /> },
];

export default function PrescriptionBuilder() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const { doctor } = useActiveDoctor();
  const navigate = useNavigate();

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [existingRxId, setExistingRxId] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [medicines, setMedicines] = useState<Medicine[]>([createEmptyMedicine()]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(() => Boolean(appointmentId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!appointmentId) return;

    async function fetchData() {
      const [{ data: appt, error: apptErr }, { data: existingRx }] = await Promise.all([
        supabase
          .from('appointments')
          .select('*, patient:users!appointments_patient_id_fkey(*)')
          .eq('id', appointmentId)
          .maybeSingle(),
        supabase
          .from('prescriptions')
          .select('*')
          .eq('appointment_id', appointmentId)
          .maybeSingle(),
      ]);

      if (apptErr) {
        setError(apptErr.message);
      } else if (appt) {
        setAppointment(appt as Appointment);
      }

      if (existingRx) {
        setExistingRxId(existingRx.id);
        setDiagnosis(existingRx.diagnosis ?? '');
        if (Array.isArray(existingRx.medicines) && existingRx.medicines.length > 0) {
          setMedicines(existingRx.medicines as Medicine[]);
        }
        setNotes(existingRx.notes ?? '');
      }

      setLoading(false);
    }

    fetchData();
  }, [appointmentId]);

  const updateMedicine = <K extends keyof Medicine>(
    index: number,
    field: K,
    value: Medicine[K]
  ) => {
    setMedicines((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: value } : m))
    );
  };

  const toggleFrequency = (index: number, freq: MedicineFrequency) => {
    setMedicines((prev) =>
      prev.map((m, i) => {
        if (i !== index) return m;
        const has = m.frequency.includes(freq);
        return {
          ...m,
          frequency: has ? m.frequency.filter((f) => f !== freq) : [...m.frequency, freq],
        };
      })
    );
  };

  const addMedicine = () => setMedicines((prev) => [...prev, createEmptyMedicine()]);
  const removeMedicine = (index: number) =>
    setMedicines((prev) => prev.filter((_, i) => i !== index));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appointmentId || !appointment) return;

    const targetDoctorId = doctor?.id ?? appointment.doctor_id;
    const validMeds = medicines
      .filter((m) => m.name.trim())
      .map((m) => ({
        ...m,
        name: m.name.trim(),
        dosage: m.dosage.trim() || '1 unit',
        instructions: m.instructions?.trim() || null,
      }));

    if (!diagnosis.trim()) {
      setError('Diagnosis is required.');
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      appointment_id: appointmentId,
      doctor_id: targetDoctorId,
      patient_id: appointment.patient_id,
      diagnosis: diagnosis.trim(),
      medicines: validMeds,
      notes: notes.trim() || null,
    };

    const { error: rxErr } = existingRxId
      ? await supabase.from('prescriptions').update(payload).eq('id', existingRxId)
      : await supabase.from('prescriptions').insert(payload);

    if (rxErr) {
      setSaving(false);
      setError(rxErr.message);
      return;
    }

    if (appointment.status !== 'completed') {
      await supabase
        .from('appointments')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', appointmentId);
    }

    setSaving(false);
    navigate('/dashboard');
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="card max-w-xl mx-auto mt-8 text-center py-10">
        <p className="text-slate-600 font-medium">{error ?? 'Appointment not found.'}</p>
        <button onClick={() => navigate('/dashboard')} className="btn-secondary mt-4 text-sm">
          Back to Queue
        </button>
      </div>
    );
  }

  const patientName = getUserDisplayName(
    appointment.patient,
    appointment.patient_name ?? 'Walk-In Patient'
  );

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate('/dashboard')}
          className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {existingRxId ? 'Edit Digital Prescription' : 'Digital Prescription Builder'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Patient: <span className="font-semibold text-slate-800">{patientName}</span> · Token #
            {appointment.token_number}
            {appointment.visit_reason && ` · ${appointment.visit_reason}`}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Diagnosis */}
        <div className="card">
          <label className="label">Diagnosis *</label>
          <textarea
            className="input min-h-[84px]"
            placeholder="e.g. Acute Viral Pharyngitis"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            required
          />
        </div>

        {/* Medicines */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-slate-900">Medications</h2>
              <p className="text-xs text-slate-500">
                Morning / Afternoon / Night flags sync with patient medication alarms in the mobile app.
              </p>
            </div>
            <button type="button" onClick={addMedicine} className="btn-secondary text-sm py-2">
              <Plus className="h-4 w-4" /> Add Medicine
            </button>
          </div>

          <div className="space-y-4">
            {medicines.map((med, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 relative">
                {medicines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeMedicine(i)}
                    className="absolute top-3 right-3 p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                    title="Remove medicine"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3 pr-8">
                  <div>
                    <label className="label">Medicine Name *</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="e.g. Paracetamol 500mg"
                      value={med.name}
                      onChange={(e) => updateMedicine(i, 'name', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Dosage</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="e.g. 1 tablet / 5 ml"
                      value={med.dosage}
                      onChange={(e) => updateMedicine(i, 'dosage', e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-4 mb-3">
                  <div>
                    <label className="label">Frequency (Schedule)</label>
                    <div className="flex flex-wrap gap-2">
                      {freqOptions.map((f) => {
                        const active = med.frequency.includes(f.key);
                        return (
                          <button
                            key={f.key}
                            type="button"
                            onClick={() => toggleFrequency(i, f.key)}
                            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold border transition ${
                              active
                                ? 'bg-teal-50 border-teal-400 text-teal-800'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            {f.icon} {f.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="label">Duration (days)</label>
                    <input
                      type="number"
                      className="input w-24"
                      min={1}
                      max={365}
                      value={med.duration_days}
                      onChange={(e) =>
                        updateMedicine(i, 'duration_days', Math.max(1, Number(e.target.value) || 1))
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Special Instructions</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. Take after meals"
                    value={med.instructions ?? ''}
                    onChange={(e) => updateMedicine(i, 'instructions', e.target.value || null)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div className="card">
          <label className="label">Clinical Notes &amp; Follow-Up</label>
          <textarea
            className="input min-h-[80px]"
            placeholder="Rest, hydration, follow-up in 5 days if symptoms persist…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="btn-primary"
            disabled={saving || !diagnosis.trim()}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : appointment.status === 'completed' ? (
              <Save className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {appointment.status === 'completed'
              ? 'Update Prescription'
              : 'Save Prescription & Complete Visit'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="btn-secondary"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
