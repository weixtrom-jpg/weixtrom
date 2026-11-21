import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatedPage, WeixtromLogo } from '@/components/ui';
import { api } from '@/lib/api';

function SpinnerIcon() {
  return (
    <div className="w-[72px] h-[72px] rounded-full bg-brand-orange/10 flex items-center justify-center mx-auto mb-5">
      <svg className="animate-spin" width="36" height="36" viewBox="0 0 36 36" fill="none">
        <circle cx="18" cy="18" r="15" stroke="#FF6B35" strokeWidth="3" strokeLinecap="round" strokeDasharray="80 20" />
      </svg>
    </div>
  );
}

function SuccessIcon() {
  return (
    <div className="w-[72px] h-[72px] rounded-full bg-green-50 flex items-center justify-center mx-auto mb-5">
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
        <circle cx="18" cy="18" r="15" stroke="#16A34A" strokeWidth="2" />
        <path
          d="M12 18.5l4 4 8-8"
          stroke="#16A34A"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            strokeDasharray: 24,
            strokeDashoffset: 0,
            animation: 'verifyCheck 0.5s ease-out forwards',
          }}
        />
      </svg>
      <style>{`@keyframes verifyCheck { from { stroke-dashoffset: 24; } to { stroke-dashoffset: 0; } }`}</style>
    </div>
  );
}

function ErrorIcon() {
  return (
    <div className="w-[72px] h-[72px] rounded-full bg-red-50 flex items-center justify-center mx-auto mb-5">
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
        <circle cx="18" cy="18" r="15" stroke="#DC2626" strokeWidth="2" />
        <path
          d="M13 13l10 10M23 13l-10 10"
          stroke="#DC2626"
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{
            strokeDasharray: 20,
            strokeDashoffset: 0,
            animation: 'verifyX 0.4s ease-out forwards',
          }}
        />
      </svg>
      <style>{`@keyframes verifyX { from { stroke-dashoffset: 20; } to { stroke-dashoffset: 0; } }`}</style>
    </div>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Token de verificacion no proporcionado.');
      return;
    }

    api.get<{ message: string }>(`/auth/verify/${token}`)
      .then((res) => {
        setStatus('success');
        setMessage(res.message);
      })
      .catch((err: unknown) => {
        setStatus('error');
        setMessage(err instanceof Error ? err.message : 'Token invalido o expirado.');
      });
  }, [token]);

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-surface-muted flex flex-col items-center justify-center px-4 py-8">
        <WeixtromLogo />

        <div className="w-full max-w-[420px] bg-white border border-surface-border rounded-card p-8 text-center">
          {status === 'loading' && (
            <div className="py-4">
              <SpinnerIcon />
              <h1 className="text-[20px] font-bold text-text-primary mb-1">Verificando tu correo</h1>
              <p className="text-text-secondary text-sm">Espera un momento...</p>
            </div>
          )}

          {status === 'success' && (
            <div className="py-4">
              <SuccessIcon />
              <h1 className="text-[20px] font-bold text-text-primary mb-2">Correo verificado</h1>
              <p className="text-text-secondary text-sm mb-6">{message}</p>
              <Link
                to="/login"
                className="inline-flex items-center justify-center w-full h-[46px] rounded-btn bg-brand-orange text-white font-semibold text-[15px] hover:bg-[#F05A24] transition-colors"
                style={{ boxShadow: '0 1px 2px rgba(255,107,53,0.4)' }}
              >
                Iniciar sesi&oacute;n
              </Link>
            </div>
          )}

          {status === 'error' && (
            <div className="py-4">
              <ErrorIcon />
              <h1 className="text-[20px] font-bold text-text-primary mb-2">Error de verificaci&oacute;n</h1>
              <p className="text-text-secondary text-sm mb-6">{message}</p>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm text-brand-orange hover:underline font-medium py-2 min-h-[44px]"
              >
                Volver al inicio de sesi&oacute;n
              </Link>
            </div>
          )}
        </div>
      </div>
    </AnimatedPage>
  );
}
