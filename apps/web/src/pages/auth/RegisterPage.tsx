import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '@/layouts';
import { AnimatedPage } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';

const ROLES = [
  {
    value: 'CLIENT',
    label: 'Cliente',
    desc: 'Solicita diagnósticos y sigue tus servicios.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 17h14M5 17a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1l2-3h8l2 3h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2M7 17v2m10-2v2" />
        <circle cx="7.5" cy="13.5" r="1.5" />
        <circle cx="16.5" cy="13.5" r="1.5" />
      </svg>
    ),
  },
  {
    value: 'WORKSHOP_ADMIN',
    label: 'Admin Taller',
    desc: 'Cotiza, agenda y gestiona órdenes.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    ),
  },
  {
    value: 'TECHNICIAN',
    label: 'Técnico',
    desc: 'Registra cada intervención con fotos.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 12l-8.5 8.5c-.83.83-2.17.83-3 0 0 0 0 0 0 0a2.12 2.12 0 0 1 0-3L12 9" />
        <path d="M17.64 15L22 10.64" />
        <path d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91" />
      </svg>
    ),
  },
  {
    value: 'SUPPLIER_ADMIN',
    label: 'Proveedor',
    desc: 'Ofrece repuestos y responde cotizaciones.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12.89 1.45l8 4A2 2 0 0 1 22 7.24v9.53a2 2 0 0 1-1.11 1.79l-8 4a2 2 0 0 1-1.79 0l-8-4a2 2 0 0 1-1.1-1.8V7.24a2 2 0 0 1 1.11-1.79l8-4a2 2 0 0 1 1.78 0z" />
        <polyline points="2.32 6.16 12 11 21.68 6.16" />
        <line x1="12" y1="22.76" x2="12" y2="11" />
      </svg>
    ),
  },
];

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    phone: '',
    role: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.role) {
      setError('Selecciona tu rol');
      return;
    }
    if (form.password !== confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/login', {
        replace: true,
        state: { message: 'Cuenta creada. Revisa tu correo para verificar tu cuenta.' },
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al registrar');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full h-[44px] pl-[38px] pr-3 rounded-btn border border-surface-border text-text-primary placeholder:text-text-secondary/50 transition-all duration-200 focus:outline-none focus:border-brand-navy focus:shadow-[0_0_0_3px_rgba(31,56,100,0.12)]';

  return (
    <AnimatedPage>
      <AuthLayout maxWidth="md">
          <div className="mb-6">
            <h1 className="text-[24px] font-bold text-text-primary" style={{ letterSpacing: '-0.01em' }}>
              Crea tu cuenta
            </h1>
            <p className="text-text-secondary text-[15px] mt-1.5">
              Empieza en menos de dos minutos.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 bg-red-50 border border-red-200 rounded-btn text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Nombre / Apellido */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-primary">Nombre</label>
                <div className="relative">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                  </svg>
                  <input name="firstName" value={form.firstName} onChange={handleChange} required className={inputCls} placeholder="Juan" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-primary">Apellido</label>
                <div className="relative">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                  </svg>
                  <input name="lastName" value={form.lastName} onChange={handleChange} required className={inputCls} placeholder="Pérez" />
                </div>
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1">
              <label className="block text-sm font-medium text-text-primary">Correo electr&oacute;nico</label>
              <div className="relative">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <input type="email" name="email" value={form.email} onChange={handleChange} required className={inputCls} placeholder="tu@correo.com" />
              </div>
            </div>

            {/* Password / Confirm */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-primary">Contrase&ntilde;a</label>
                <div className="relative">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input type="password" name="password" value={form.password} onChange={handleChange} required className={inputCls} placeholder="Min. 8 caracteres" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-primary">Confirmar</label>
                <div className="relative">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required className={inputCls} placeholder="Repite tu contraseña" />
                </div>
              </div>
            </div>

            {/* Teléfono */}
            <div className="space-y-1">
              <label className="block text-sm font-medium text-text-primary">Teléfono</label>
              <div className="relative">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <input name="phone" value={form.phone} onChange={handleChange} className={inputCls} placeholder="300 123 4567" />
              </div>
            </div>

            {/* Rol selector — 2x2 cards */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-text-primary">Soy...</label>
              <div className="grid grid-cols-2 gap-2.5">
                {ROLES.map((role) => {
                  const selected = form.role === role.value;
                  return (
                    <button
                      key={role.value}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, role: role.value }))}
                      className={`relative p-3 rounded-[12px] border text-left transition-all duration-200 ${
                        selected
                          ? 'border-brand-navy bg-[#F4F6FA]'
                          : 'border-surface-border bg-white hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)]'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div
                          className={`w-8 h-8 rounded-btn flex items-center justify-center ${
                            selected ? 'bg-brand-navy text-white' : 'bg-[#E8EDF6] text-brand-navy'
                          }`}
                        >
                          {role.icon}
                        </div>
                        <div
                          className={`w-4 h-4 rounded-full border-[1.5px] flex items-center justify-center ${
                            selected ? 'border-brand-navy' : 'border-gray-300'
                          }`}
                        >
                          {selected && <div className="w-2 h-2 rounded-full bg-brand-navy" />}
                        </div>
                      </div>
                      <p className={`text-[14px] font-semibold ${selected ? 'text-brand-navy' : 'text-text-primary'}`}>
                        {role.label}
                      </p>
                      <p className="text-[12px] text-text-secondary leading-snug mt-0.5">{role.desc}</p>
                    </button>
                  );
                })}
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
              Crear cuenta
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-text-secondary">
            &iquest;Ya tienes cuenta?{' '}
            <Link
              to="/login"
              className="text-brand-orange hover:underline font-medium inline-block py-2 min-h-[44px] leading-[44px]"
            >
              Iniciar sesi&oacute;n
            </Link>
          </p>
      </AuthLayout>
    </AnimatedPage>
  );
}
