import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { AnimatedPage, WeixtromLogo } from '@/components/ui';
import { api } from '@/lib/api';

const STRENGTH_LABELS = ['', 'Muy débil', 'Débil', 'Aceptable', 'Fuerte'] as const;
const STRENGTH_COLORS = ['#E2E6ED', '#DC2626', '#EA580C', '#CA8A04', '#16A34A'];

function usePasswordStrength(password: string) {
  return useMemo(() => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return score;
  }, [password]);
}

function StrengthIndicator({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-3 mt-2">
      <div className="flex gap-1 flex-1">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-1.5 flex-1 rounded-full transition-colors duration-200"
            style={{ backgroundColor: score >= i ? STRENGTH_COLORS[i] : STRENGTH_COLORS[0] }}
          />
        ))}
      </div>
      {score > 0 && (
        <span className="text-xs font-medium whitespace-nowrap" style={{ color: STRENGTH_COLORS[score] }}>
          {STRENGTH_LABELS[score]}
        </span>
      )}
    </div>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(3);

  const strength = usePasswordStrength(password);
  useEffect(() => {
    if (!success) return;
    if (countdown <= 0) {
      navigate('/login', { replace: true });
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [success, countdown, navigate]);

  if (!token) {
    return (
      <AnimatedPage>
        <div className="min-h-screen bg-surface-muted flex flex-col items-center justify-center px-4 py-8">
          <WeixtromLogo />
          <div className="w-full max-w-[420px] bg-white border border-surface-border rounded-card p-8 text-center">
            <h1 className="text-[20px] font-bold text-text-primary mb-2">Enlace inv&aacute;lido</h1>
            <p className="text-text-secondary text-sm mb-4">El enlace de restablecimiento no es v&aacute;lido.</p>
            <Link to="/forgot-password" className="text-brand-orange hover:underline font-medium text-sm">
              Solicitar un nuevo enlace
            </Link>
          </div>
        </div>
      </AnimatedPage>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword: password });
      setSuccess(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al restablecer');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AnimatedPage>
        <div className="min-h-screen bg-surface-muted flex flex-col items-center justify-center px-4 py-8">
          <WeixtromLogo />
          <div className="w-full max-w-[420px] bg-white border border-surface-border rounded-card p-8 text-center">
            <div className="w-14 h-14 rounded-[14px] bg-green-50 flex items-center justify-center mx-auto mb-4">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <path
                  d="M8 14.5l4 4 8-8"
                  stroke="#16A34A"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    strokeDasharray: 24,
                    strokeDashoffset: 0,
                    animation: 'resetCheck 0.5s ease-out forwards',
                  }}
                />
              </svg>
              <style>{`@keyframes resetCheck { from { stroke-dashoffset: 24; } to { stroke-dashoffset: 0; } }`}</style>
            </div>
            <h1 className="text-[20px] font-bold text-text-primary mb-2">Contrase&ntilde;a actualizada</h1>
            <p className="text-text-secondary text-sm mb-5">
              Redirigiendo al login en {countdown}s...
            </p>
            <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden mb-4">
              <div
                className="h-full bg-brand-navy rounded-full transition-all duration-1000 ease-linear"
                style={{ width: `${((3 - countdown) / 3) * 100}%` }}
              />
            </div>
            <Link
              to="/login"
              className="inline-flex items-center justify-center w-full h-[46px] rounded-btn bg-brand-orange text-white font-semibold text-[15px] hover:bg-[#F05A24] transition-colors"
              style={{ boxShadow: '0 1px 2px rgba(255,107,53,0.4)' }}
            >
              Ir al login ahora
            </Link>
          </div>
        </div>
      </AnimatedPage>
    );
  }

  const inputCls =
    'w-full h-[44px] pl-[38px] pr-3 rounded-btn border border-surface-border text-text-primary placeholder:text-text-secondary/50 transition-all duration-200 focus:outline-none focus:border-brand-navy focus:shadow-[0_0_0_3px_rgba(31,56,100,0.12)]';

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-surface-muted flex flex-col items-center justify-center px-4 py-8">
        <WeixtromLogo />

        <div className="w-full max-w-[420px] bg-white border border-surface-border rounded-card p-8">
          <div className="w-14 h-14 rounded-[14px] bg-[#E8EDF6] flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1F3864" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>

          <h1 className="text-[20px] font-bold text-text-primary text-center mb-1">
            Crea una contrase&ntilde;a nueva
          </h1>
          <p className="text-text-secondary text-sm text-center mb-6">
            M&iacute;nimo 8 caracteres, con may&uacute;scula, n&uacute;mero y s&iacute;mbolo.
          </p>

          {error && (
            <div className="mb-5 p-3 bg-red-50 border border-red-200 rounded-btn text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="reset-pw" className="block text-sm font-medium text-text-primary">
                Nueva contrase&ntilde;a
              </label>
              <div className="relative">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="reset-pw"
                  type="password"
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 caracteres"
                  required
                  className={inputCls}
                />
              </div>
              <StrengthIndicator score={strength} />
            </div>

            <div className="space-y-1">
              <label htmlFor="reset-confirm" className="block text-sm font-medium text-text-primary">
                Confirmar contrase&ntilde;a
              </label>
              <div className="relative">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="reset-confirm"
                  type="password"
                  name="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite tu contraseña"
                  required
                  className={inputCls}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[46px] rounded-btn bg-brand-orange text-white font-semibold text-[15px] hover:bg-[#F05A24] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center gap-2"
              style={{ boxShadow: '0 1px 2px rgba(255,107,53,0.4)' }}
            >
              {loading && (
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              Restablecer contrase&ntilde;a
            </button>
          </form>
        </div>
      </div>
    </AnimatedPage>
  );
}
