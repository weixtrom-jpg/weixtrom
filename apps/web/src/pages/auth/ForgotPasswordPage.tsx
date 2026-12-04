import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatedPage, WeixtromLogo } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';

function KeyIcon() {
  return (
    <div className="w-14 h-14 rounded-[14px] bg-[#E8EDF6] flex items-center justify-center mx-auto mb-4">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1F3864" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    </div>
  );
}

function CheckAnimatedIcon() {
  return (
    <div className="w-14 h-14 rounded-[14px] bg-green-50 flex items-center justify-center mx-auto mb-4">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="text-green-600">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M8 12.5l2.5 2.5 5.5-5.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            strokeDasharray: 20,
            strokeDashoffset: 0,
            animation: 'checkDraw 0.4s ease-out forwards',
          }}
        />
      </svg>
      <style>{`@keyframes checkDraw { from { stroke-dashoffset: 20; } to { stroke-dashoffset: 0; } }`}</style>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-surface-muted flex flex-col items-center justify-center px-4 py-8">
        <WeixtromLogo />

        <div className="w-full max-w-[420px] bg-white border border-surface-border rounded-card p-8">
          {sent ? (
            <div className="text-center">
              <CheckAnimatedIcon />
              <h1 className="text-[20px] font-bold text-text-primary mb-2">Revisa tu correo</h1>
              <p className="text-text-secondary text-sm mb-1">
                Enviamos un enlace de recuperaci&oacute;n a:
              </p>
              <p className="font-mono text-sm text-brand-navy mb-6">{email}</p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setEmail('');
                }}
                className="w-full h-[44px] rounded-btn border border-surface-border text-text-primary font-medium text-sm hover:bg-surface-muted transition-colors"
              >
                Usar otro correo
              </button>
            </div>
          ) : (
            <>
              <KeyIcon />
              <h1 className="text-[20px] font-bold text-text-primary text-center mb-2">
                &iquest;Olvidaste tu contrase&ntilde;a?
              </h1>
              <p className="text-text-secondary text-sm text-center mb-6">
                Escribe tu correo y te enviamos un enlace para crear una nueva.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label htmlFor="forgot-email" className="block text-sm font-medium text-text-primary">
                    Correo electr&oacute;nico
                  </label>
                  <div className="relative">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                    <input
                      id="forgot-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu@correo.com"
                      required
                      className="w-full h-[44px] pl-[38px] pr-3 rounded-btn border border-surface-border text-text-primary placeholder:text-text-secondary/50 transition-all duration-200 focus:outline-none focus:border-brand-navy focus:shadow-[0_0_0_3px_rgba(31,56,100,0.12)]"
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
                  Enviar enlace
                </button>
              </form>

              <div className="mt-5 text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors py-2 min-h-[44px]"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 12H5" /><path d="m12 19-7-7 7-7" />
                  </svg>
                  Volver al login
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </AnimatedPage>
  );
}
