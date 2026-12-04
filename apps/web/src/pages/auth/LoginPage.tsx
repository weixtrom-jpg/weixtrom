import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '@/layouts';
import { AnimatedPage } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';

function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatedPage>
      <AuthLayout>
          <div className="mb-8">
            <h1 className="text-[24px] font-bold text-text-primary" style={{ letterSpacing: '-0.01em' }}>
              Inicia sesi&oacute;n
            </h1>
            <p className="text-text-secondary text-[15px] mt-1.5">
              Accede a tus veh&iacute;culos, solicitudes y &oacute;rdenes.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 bg-red-50 border border-red-200 rounded-btn text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <label htmlFor="login-email" className="block text-sm font-medium text-text-primary">
                Correo electr&oacute;nico
              </label>
              <div className="relative">
                <MailIcon />
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  required
                  className="w-full h-[44px] pl-[38px] pr-3 rounded-btn border border-surface-border text-text-primary placeholder:text-text-secondary/50 transition-all duration-200 focus:outline-none focus:border-brand-navy focus:shadow-[0_0_0_3px_rgba(31,56,100,0.12)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="login-password" className="block text-sm font-medium text-text-primary">
                Contrase&ntilde;a
              </label>
              <div className="relative">
                <LockIcon />
                <input
                  id="login-password"
                  type="password"
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full h-[44px] pl-[38px] pr-3 rounded-btn border border-surface-border text-text-primary placeholder:text-text-secondary/50 transition-all duration-200 focus:outline-none focus:border-brand-navy focus:shadow-[0_0_0_3px_rgba(31,56,100,0.12)]"
                />
              </div>
              <div className="flex justify-end pt-0.5">
                <Link
                  to="/forgot-password"
                  className="text-[13px] text-brand-orange hover:underline inline-block py-1 min-h-[44px] leading-[44px]"
                >
                  Olvid&eacute; mi contrase&ntilde;a
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[46px] rounded-btn bg-brand-orange text-white font-semibold text-[15px] hover:bg-[#F05A24] active:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center gap-2"
              style={{ boxShadow: '0 1px 2px rgba(255,107,53,0.4)' }}
            >
              {loading && (
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              Iniciar sesi&oacute;n
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-text-secondary">
            &iquest;A&uacute;n no tienes cuenta?{' '}
            <Link
              to="/register"
              className="text-brand-orange hover:underline font-medium inline-block py-2 min-h-[44px] leading-[44px]"
            >
              Registrarme
            </Link>
          </p>
      </AuthLayout>
    </AnimatedPage>
  );
}
