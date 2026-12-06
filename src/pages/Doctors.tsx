import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase, getDoctorDisplayName } from '../lib/supabase';
import type { Doctor } from '../types';
import { DoctorCard } from '../components/DoctorCard';
import { Search, SlidersHorizontal, Loader2, X } from 'lucide-react';

interface FilterState {
  search: string;
  specialty: string;
  clinicName: string;
  city: string;
  area: string;
  maxFee: string;
  onlyAvailable: boolean;
}

export default function Doctors() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const [filter, setFilter] = useState<FilterState>({
    search: initialQuery,
    specialty: '',
    clinicName: '',
    city: '',
    area: '',
    maxFee: '',
    onlyAvailable: false,
  });

  useEffect(() => {
    async function fetchDoctors() {
      setLoading(true);
      // Select * without hard-filtering optional extension columns or joining users
      // so public browsing works across both Flutter and web-extended schemas.
      const { data, error: err } = await supabase.from('doctors').select('*');

      if (err) {
        setError(err.message);
      } else if (data) {
        const list = (data as Doctor[])
          .filter((d) => d.is_verified !== false && Boolean(d.clinic_name || d.doctor_name || d.name))
          .sort((a, b) => (b.is_accepting_queue === false ? 0 : 1) - (a.is_accepting_queue === false ? 0 : 1));
        setDoctors(list);
      }
      setLoading(false);
    }
    fetchDoctors();
  }, []);

  const specialties = useMemo(
    () => [...new Set(doctors.map((d) => d.specialty).filter(Boolean))].sort(),
    [doctors]
  );

  const cities = useMemo(
    () => [...new Set(doctors.map((d) => d.city).filter((c): c is string => Boolean(c)))].sort(),
    [doctors]
  );

  const areas = useMemo(() => {
    const source = filter.city
      ? doctors.filter((d) => d.city === filter.city)
      : doctors;
    return [...new Set(source.map((d) => d.area).filter((a): a is string => Boolean(a)))].sort();
  }, [doctors, filter.city]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filter.specialty) count++;
    if (filter.clinicName) count++;
    if (filter.city) count++;
    if (filter.area) count++;
    if (filter.maxFee) count++;
    if (filter.onlyAvailable) count++;
    return count;
  }, [filter]);

  const filtered = useMemo(() => {
    return doctors.filter((d) => {
      if (filter.specialty && d.specialty !== filter.specialty) return false;
      if (filter.city && d.city !== filter.city) return false;
      if (filter.area && d.area !== filter.area) return false;
      if (filter.clinicName) {
        const cn = filter.clinicName.toLowerCase();
        if (!d.clinic_name.toLowerCase().includes(cn)) return false;
      }
      if (filter.maxFee && d.consultation_fee > Number(filter.maxFee)) return false;
      if (filter.onlyAvailable && d.is_accepting_queue === false) return false;
      if (filter.search) {
        const q = filter.search.toLowerCase();
        const matches =
          d.clinic_name.toLowerCase().includes(q) ||
          d.specialty.toLowerCase().includes(q) ||
          (d.address ?? '').toLowerCase().includes(q) ||
          (d.clinic_address ?? '').toLowerCase().includes(q) ||
          (d.city ?? '').toLowerCase().includes(q) ||
          (d.area ?? '').toLowerCase().includes(q) ||
          getDoctorDisplayName(d).toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [doctors, filter]);

  const clearFilters = () =>
    setFilter({
      search: '',
      specialty: '',
      clinicName: '',
      city: '',
      area: '',
      maxFee: '',
      onlyAvailable: false,
    });

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Verified Clinics &amp; Doctors</h1>
          <p className="text-sm text-slate-500 mt-1">
            Showing {filtered.length} verified doctor{filtered.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              className="input pl-10"
              placeholder="Search name, specialty, clinic, area…"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn-secondary relative ${showFilters ? '!bg-teal-50 !border-teal-300 !text-teal-700' : ''}`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Quick availability toggle pill */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          onClick={() => setFilter((f) => ({ ...f, onlyAvailable: !f.onlyAvailable }))}
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
            filter.onlyAvailable
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              filter.onlyAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
            }`}
          />
          Accepting Queue Now
        </button>
        {(activeFilterCount > 0 || filter.search) && (
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-red-600"
          >
            <X className="h-3.5 w-3.5" /> Reset all
          </button>
        )}
      </div>

      {/* Expanded Filter Bar */}
      {showFilters && (
        <div className="card mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="label">Specialty</label>
            <select
              className="input"
              value={filter.specialty}
              onChange={(e) => setFilter((f) => ({ ...f, specialty: e.target.value }))}
            >
              <option value="">All Specialties</option>
              {specialties.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Clinic Name</label>
            <input
              type="text"
              className="input"
              placeholder="Filter by clinic…"
              value={filter.clinicName}
              onChange={(e) => setFilter((f) => ({ ...f, clinicName: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">City</label>
            <select
              className="input"
              value={filter.city}
              onChange={(e) => setFilter((f) => ({ ...f, city: e.target.value, area: '' }))}
            >
              <option value="">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Area / Locality</label>
            <select
              className="input"
              value={filter.area}
              onChange={(e) => setFilter((f) => ({ ...f, area: e.target.value }))}
            >
              <option value="">All Areas</option>
              {areas.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Max Fee (₹)</label>
            <input
              type="number"
              className="input"
              placeholder="e.g. 500"
              min={0}
              value={filter.maxFee}
              onChange={(e) => setFilter((f) => ({ ...f, maxFee: e.target.value }))}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="card border-red-200 bg-red-50 text-red-700 text-sm mb-6">
          Could not load doctors: {error}
        </div>
      )}

      {/* Doctor Grid */}
      {filtered.length === 0 ? (
        <div className="card text-center py-16 text-slate-500">
          <p className="text-lg font-medium text-slate-700">No doctors match your filters</p>
          <p className="text-sm mt-1">Try clearing filters or searching another specialty or city.</p>
          {(activeFilterCount > 0 || filter.search) && (
            <button onClick={clearFilters} className="btn-secondary mt-4 text-sm">
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => (
            <DoctorCard key={d.id} doctor={d} />
          ))}
        </div>
      )}
    </div>
  );
}
