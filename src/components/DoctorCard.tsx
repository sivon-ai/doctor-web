import { Link } from 'react-router-dom';
import type { Doctor } from '../types';
import { getDoctorDisplayName, getDoctorAddress } from '../lib/supabase';
import { MapPin, IndianRupee, Stethoscope, Users, BadgeCheck } from 'lucide-react';

interface Props {
  doctor: Doctor;
}

export function DoctorCard({ doctor }: Props) {
  const displayName = getDoctorDisplayName(doctor);
  const locationText = getDoctorAddress(doctor);
  const isAccepting = doctor.is_accepting_queue !== false;

  return (
    <Link
      to={`/clinic/${doctor.id}`}
      className="card hover:shadow-md hover:border-teal-200 transition-all group block"
    >
      <div className="flex items-start gap-4">
        <div className="h-14 w-14 rounded-full bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
          <Stethoscope className="h-7 w-7 text-teal-700" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-semibold text-slate-900 group-hover:text-teal-700 transition truncate">
                  {displayName}
                </h3>
                {doctor.is_verified !== false && (
                  <BadgeCheck className="h-4 w-4 text-teal-600 shrink-0" aria-label="Verified Doctor" />
                )}
              </div>
              <p className="text-sm text-teal-700 font-medium truncate">{doctor.specialty}</p>
            </div>
            {isAccepting ? (
              <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5 shrink-0">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Queue
              </span>
            ) : (
              <span className="badge badge-cancelled shrink-0">Paused</span>
            )}
          </div>

          <p className="mt-1.5 text-sm text-slate-600 font-medium truncate">{doctor.clinic_name}</p>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            {locationText && (
              <span className="flex items-center gap-1 truncate max-w-full">
                <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{locationText}</span>
              </span>
            )}
            <span className="flex items-center gap-1 font-medium text-slate-700">
              <IndianRupee className="h-3.5 w-3.5 text-slate-400" />
              {doctor.consultation_fee}
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              Serving #{doctor.current_token ?? 0}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
