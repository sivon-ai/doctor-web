import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useActiveDoctor } from '../../hooks/useActiveDoctor';
import { getDoctorDisplayName, getDoctorAddress } from '../../lib/supabase';
import { Printer, Loader2, Activity, Copy, Check, MapPin, Download } from 'lucide-react';

export default function QRGenerator() {
  const { doctor, loading } = useActiveDoctor();
  const [copied, setCopied] = useState(false);
  const svgWrapperRef = useRef<HTMLDivElement>(null);

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="card max-w-md mx-auto mt-10 text-center py-10">
        <p className="text-slate-600 font-medium">No clinic profile configured yet.</p>
        <Link to="/dashboard/settings" className="btn-primary mt-4 inline-flex text-sm">
          Set Up Clinic Profile
        </Link>
      </div>
    );
  }

  const clinicUrl = `${window.location.origin}/clinic/${doctor.id}`;

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(clinicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadSvg = () => {
    const svg = svgWrapperRef.current?.querySelector('svg');
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doctor.clinic_name.toLowerCase().replace(/\s+/g, '-')}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Screen Toolbar */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clinic QR Code Generator</h1>
          <p className="text-sm text-slate-500 mt-1">
            Print and place at your reception desk so walk-in patients can join the queue from their phones.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleCopyLink} className="btn-secondary text-sm py-2">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
          <button onClick={handleDownloadSvg} className="btn-secondary text-sm py-2">
            <Download className="h-4 w-4" /> SVG
          </button>
          <button onClick={() => window.print()} className="btn-primary text-sm py-2">
            <Printer className="h-4 w-4" /> Print Clinic Poster
          </button>
        </div>
      </div>

      {/* Printable Clinic Poster */}
      <div className="card max-w-lg mx-auto border-2 border-teal-200 print:border-slate-300 print:shadow-none print:max-w-none print:p-12">
        <div className="text-center py-6 space-y-5">
          <div className="inline-flex items-center justify-center gap-2 rounded-full bg-teal-50 border border-teal-100 px-4 py-1.5 text-teal-700 font-bold text-sm">
            <Activity className="h-4 w-4" />
            <span>DocQueue Express Check-In</span>
          </div>

          <div>
            <h2 className="text-3xl font-extrabold text-slate-900">
              {doctor.clinic_name || getDoctorDisplayName(doctor)}
            </h2>
            <p className="text-base font-semibold text-teal-700 mt-1">
              {getDoctorDisplayName(doctor)} · {doctor.specialty}
            </p>
            {getDoctorAddress(doctor) && (
              <p className="text-sm text-slate-500 mt-1 flex items-center justify-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {getDoctorAddress(doctor)}
              </p>
            )}
          </div>

          <div
            ref={svgWrapperRef}
            className="inline-block rounded-2xl border-4 border-teal-600 bg-white p-5 shadow-sm"
          >
            <QRCodeSVG
              value={clinicUrl}
              size={256}
              level="H"
              includeMargin={false}
              bgColor="#ffffff"
              fgColor="#0f172a"
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-lg font-bold text-slate-900">
              Scan to Join the Live Queue
            </p>
            <p className="text-sm text-slate-600">
              Get your digital token instantly &amp; track your turn in real time — no app download required.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs font-mono text-slate-400 break-all">{clinicUrl}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
