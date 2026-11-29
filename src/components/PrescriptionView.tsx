import type { Prescription } from '../types';
import { getDoctorDisplayName } from '../lib/supabase';
import { Pill, FileText, Sun, CloudSun, Moon, Activity } from 'lucide-react';

interface Props {
  prescription: Prescription;
  patientName?: string;
  printable?: boolean;
}

const freqConfig: Record<string, { label: string; icon: React.ReactNode }> = {
  morning: { label: 'Morning', icon: <Sun className="h-3.5 w-3.5 text-amber-500" /> },
  afternoon: { label: 'Afternoon', icon: <CloudSun className="h-3.5 w-3.5 text-orange-500" /> },
  night: { label: 'Night', icon: <Moon className="h-3.5 w-3.5 text-indigo-500" /> },
};

export function PrescriptionView({ prescription, patientName, printable }: Props) {
  const doctorDisplayName = prescription.doctor
    ? getDoctorDisplayName(prescription.doctor)
    : 'Attending Physician';
  const medicines = Array.isArray(prescription.medicines) ? prescription.medicines : [];

  return (
    <div className={`space-y-6 bg-white ${printable ? 'p-8 border border-slate-200 rounded-xl' : ''}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-teal-700 font-bold text-sm mb-1">
            <Activity className="h-4 w-4" />
            <span>{prescription.doctor?.clinic_name ?? 'DocQueue Clinic'}</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900">Digital Prescription</h2>
          <p className="text-sm text-slate-500 mt-1">
            Date:{' '}
            {new Date(prescription.created_at).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </p>
          {patientName && (
            <p className="text-sm text-slate-700 mt-1">
              Patient: <span className="font-semibold">{patientName}</span>
            </p>
          )}
        </div>
        <div className="sm:text-right text-sm text-slate-600">
          <p className="font-semibold text-slate-900">
            {doctorDisplayName}
          </p>
          {prescription.doctor?.specialty && (
            <p className="text-teal-700">{prescription.doctor.specialty}</p>
          )}
          {prescription.doctor?.clinic_address && (
            <p className="text-xs text-slate-500 mt-0.5">
              {prescription.doctor.clinic_address}, {prescription.doctor.city}
            </p>
          )}
        </div>
      </div>

      {/* Diagnosis */}
      <div>
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
          <FileText className="h-4 w-4 text-teal-600" />
          Diagnosis
        </div>
        <p className="text-slate-900 bg-teal-50/70 border border-teal-100 rounded-lg px-4 py-3 font-medium">
          {prescription.diagnosis}
        </p>
      </div>

      {/* Medicines */}
      <div>
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
          <Pill className="h-4 w-4 text-teal-600" />
          Medications ({medicines.length})
        </div>
        <div className="space-y-3">
          {medicines.map((med, i) => (
            <div key={i} className="rounded-lg border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">
                    {i + 1}. {med.name}
                  </p>
                  {med.dosage && <p className="text-sm text-slate-600 mt-0.5">{med.dosage}</p>}
                </div>
                <span className="badge bg-teal-100 text-teal-800 shrink-0">
                  {med.duration_days} {med.duration_days === 1 ? 'day' : 'days'}
                </span>
              </div>
              {med.frequency?.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {med.frequency.map((f) => {
                    const cfg = freqConfig[f];
                    return (
                      <span
                        key={f}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {cfg?.icon} {cfg?.label ?? f}
                      </span>
                    );
                  })}
                </div>
              )}
              {med.instructions && (
                <p className="mt-2 text-xs text-slate-500 italic">Note: {med.instructions}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Clinical Notes */}
      {prescription.notes && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
          <p className="text-sm font-semibold text-amber-900">Clinical Notes</p>
          <p className="mt-1 text-sm text-amber-800 whitespace-pre-line">{prescription.notes}</p>
        </div>
      )}
    </div>
  );
}
