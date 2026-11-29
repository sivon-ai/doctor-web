import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Phone, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';

interface Props {
  /** Called right before sending OTP; return false to abort (e.g. validation error). */
  onBeforeSend?: () => boolean;
  onSuccess?: () => void;
  submitLabel?: string;
}

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

export function PhoneOTPLogin({
  onBeforeSend,
  onSuccess,
  submitLabel = 'Send OTP',
}: Props) {
  const { sendOTP, verifyOTP } = useAuth();
  const [phone, setPhone] = useState('');
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const cleanedPhoneDigits = phone.replace(/\D/g, '');
  const otpValue = digits.join('');

  // 60-second resend countdown timer
  useEffect(() => {
    if (step !== 'otp' || countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, countdown]);

  const handleSendOTP = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (cleanedPhoneDigits.length < 10) return;
    if (onBeforeSend && !onBeforeSend()) return;

    setError('');
    setLoading(true);
    const { error: err } = await sendOTP(phone);
    setLoading(false);

    if (err) {
      setError(err.message);
      return;
    }

    setDigits(Array(OTP_LENGTH).fill(''));
    setStep('otp');
    setCountdown(RESEND_SECONDS);
    window.setTimeout(() => inputRefs.current[0]?.focus(), 50);
  };

  const handleVerifyCode = async (code: string) => {
    if (code.length < OTP_LENGTH || loading) return;
    setError('');
    setLoading(true);
    const { error: err } = await verifyOTP(phone, code);
    setLoading(false);

    if (err) {
      setError(err.message);
    } else {
      onSuccess?.();
    }
  };

  const handleDigitChange = (index: number, rawVal: string) => {
    const clean = rawVal.replace(/\D/g, '');
    if (!clean) {
      setDigits((prev) => prev.map((d, i) => (i === index ? '' : d)));
      return;
    }

    // Handle paste or autofill into a single box
    if (clean.length > 1) {
      const next = Array(OTP_LENGTH).fill('');
      for (let i = 0; i < Math.min(clean.length, OTP_LENGTH); i++) {
        next[i] = clean[i];
      }
      setDigits(next);
      const focusIdx = Math.min(clean.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      if (clean.length >= OTP_LENGTH) {
        void handleVerifyCode(next.join(''));
      }
      return;
    }

    const updated = digits.map((d, i) => (i === index ? clean : d));
    setDigits(updated);

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    } else if (updated.every(Boolean)) {
      void handleVerifyCode(updated.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        setDigits((prev) => prev.map((d, i) => (i === index ? '' : d)));
      } else if (index > 0) {
        setDigits((prev) => prev.map((d, i) => (i === index - 1 ? '' : d)));
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
    if (pasted.length === OTP_LENGTH) {
      void handleVerifyCode(next.join(''));
    }
  };

  return (
    <div className="space-y-4">
      {step === 'phone' ? (
        <form onSubmit={handleSendOTP} className="space-y-4">
          <div>
            <label className="label" htmlFor="phone-input">
              Phone Number *
            </label>
            <div className="flex gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-700 select-none">
                <Phone className="h-4 w-4 text-teal-600" />
                +91
              </div>
              <input
                id="phone-input"
                type="tel"
                inputMode="numeric"
                className="input"
                placeholder="10-digit mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, ''))}
                maxLength={14}
                autoComplete="tel"
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary w-full"
            disabled={loading || cleanedPhoneDigits.length < 10}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {submitLabel}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleVerifyCode(otpValue);
          }}
          className="space-y-4"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label !mb-0">Enter 6-Digit SMS OTP</label>
              <button
                type="button"
                className="text-xs font-semibold text-teal-700 hover:underline"
                onClick={() => {
                  setStep('phone');
                  setDigits(Array(OTP_LENGTH).fill(''));
                  setCountdown(0);
                  setError('');
                }}
              >
                Change number
              </button>
            </div>

            <p className="text-xs text-slate-500 mb-3">
              Code sent to{' '}
              <span className="font-semibold text-slate-700">
                {phone.startsWith('+') ? phone : `+91 ${phone}`}
              </span>
            </p>

            {/* 6-box numeric OTP input */}
            <div className="grid grid-cols-6 gap-2" onPaste={handlePaste}>
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  aria-label={`OTP digit ${idx + 1}`}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="h-12 w-full rounded-lg border border-slate-300 bg-white text-center text-lg font-bold text-slate-900 shadow-xs transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-slate-500">Didn&apos;t receive the code?</span>
              {countdown > 0 ? (
                <span className="font-medium text-slate-500 tabular-nums">
                  Resend OTP in {countdown}s
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSendOTP()}
                  disabled={loading}
                  className="font-semibold text-teal-700 hover:underline disabled:opacity-50"
                >
                  Resend OTP
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary w-full"
            disabled={loading || otpValue.length < OTP_LENGTH}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Verify &amp; Continue
          </button>
        </form>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
