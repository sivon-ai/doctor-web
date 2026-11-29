import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, QrCode, Clock, ShieldCheck, ArrowRight, Activity, Stethoscope } from 'lucide-react';

export default function Landing() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/doctors?q=${encodeURIComponent(q)}` : '/doctors');
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600">
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-900/40 border border-teal-400/30 px-3.5 py-1.5 mb-6">
              <Activity className="h-4 w-4 text-teal-200" />
              <span className="text-teal-100 font-medium text-xs uppercase tracking-wider">
                Live Clinic Queue &amp; Booking
              </span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-tight tracking-tight">
              Skip the Wait,
              <br />
              <span className="text-teal-200">Not the Care</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-teal-50/90 leading-relaxed max-w-xl">
              Find verified clinics, join the walk-in queue or book an appointment slot, and track your live token number from anywhere.
            </p>

            {/* Quick Search Bar */}
            <form onSubmit={handleSearch} className="mt-8 flex flex-col sm:flex-row gap-3 max-w-xl">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                <input
                  type="text"
                  className="w-full rounded-xl bg-white pl-11 pr-4 py-3.5 text-slate-900 placeholder:text-slate-400 shadow-lg focus:outline-none focus:ring-2 focus:ring-teal-300"
                  placeholder="Search doctor, specialty, clinic, or city…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 font-semibold text-white shadow-lg hover:bg-slate-800 transition"
              >
                Find Clinics <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-teal-100">
              <Link to="/doctors" className="underline underline-offset-4 hover:text-white font-medium">
                Browse all verified doctors
              </Link>
              <span className="text-teal-300/60">•</span>
              <Link to="/login" className="underline underline-offset-4 hover:text-white font-medium">
                Sign in with Phone OTP or Google
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Seamless Clinic Visits in 4 Steps
          </h2>
          <p className="mt-2 text-slate-500 text-sm sm:text-base">
            Synced directly with our mobile patient &amp; clinic app in real time.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: QrCode,
              title: '1. Scan Clinic QR',
              desc: "Scan the clinic's printed QR code at reception or browse verified clinics online.",
            },
            {
              icon: Stethoscope,
              title: '2. Get Token or Slot',
              desc: 'Join the live walk-in queue immediately or schedule an upcoming slot.',
            },
            {
              icon: Clock,
              title: '3. Track Turn Live',
              desc: 'Watch current serving token and wait estimate update live without refreshing.',
            },
            {
              icon: ShieldCheck,
              title: '4. Digital Rx',
              desc: 'Access structured prescriptions anytime with morning/afternoon/night schedules.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="card text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 border border-teal-100">
                <Icon className="h-6 w-6 text-teal-700" />
              </div>
              <h3 className="font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Doctor & Receptionist CTA */}
      <section className="bg-teal-50 border-y border-teal-100">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            For Doctors &amp; Clinic Receptionists
          </h2>
          <p className="mt-3 text-slate-600 max-w-2xl mx-auto">
            Run a calmer waiting room. Call next patients with one click, generate printable clinic QR posters, and issue digital prescriptions synced to patient phones.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <Link to="/login" className="btn-primary">
              Open Clinic Portal <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
