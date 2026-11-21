import { type ReactNode } from 'react';

interface AuthLayoutProps {
  children: ReactNode;
  maxWidth?: 'sm' | 'md';
}

function PreviewCard() {
  return (
    <div
      className="rounded-[12px] bg-white overflow-hidden"
      style={{ boxShadow: '0 20px 48px rgba(8,18,40,0.35)' }}
    >
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-text-secondary tracking-wide">SD-1042</span>
          <span className="font-semibold text-sm text-text-primary">Suspensi&oacute;n</span>
        </div>
        <span className="text-[11px] font-medium bg-brand-orange/10 text-brand-orange px-2.5 py-0.5 rounded-full">
          3 propuestas
        </span>
      </div>
      <div className="divide-y divide-gray-50">
        {[
          { name: 'Taller Andino', price: '$420.000', selected: true },
          { name: 'AutoServicio Norte', price: '$385.000', selected: false },
          { name: 'Mecánica Ruta 7', price: '$450.000', selected: false },
        ].map((t) => (
          <div
            key={t.name}
            className={`flex items-center justify-between px-5 py-3 ${
              t.selected ? 'border-l-[3px] border-l-brand-orange bg-orange-50/40' : 'pl-[23px]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold ${
                  t.selected ? 'bg-brand-orange text-white' : 'bg-gray-100 text-text-secondary'
                }`}
              >
                {t.name[0]}
              </div>
              <span className="text-sm text-text-primary">{t.name}</span>
            </div>
            <span className="font-mono text-sm text-text-primary">{t.price}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuthLayout({ children, maxWidth = 'sm' }: AuthLayoutProps) {
  const formMaxW = maxWidth === 'md' ? 'max-w-[480px]' : 'max-w-[380px]';

  return (
    <div className="min-h-screen flex">
      {/* Panel izquierdo: branding (solo desktop) */}
      <div
        className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{
          background: 'linear-gradient(160deg, #152849 0%, #1F3864 60%, #2A4A82 100%)',
        }}
      >
        {/* Grid overlay */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative z-10 flex flex-col gap-8">
          {/* Logo */}
          <div className="flex items-center gap-3.5">
            <div
              className="w-14 h-14 rounded-[14px] bg-brand-orange flex items-center justify-center"
              style={{ boxShadow: '0 6px 20px rgba(255,107,53,0.35)' }}
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
              </svg>
            </div>
            <span className="text-white font-bold text-[28px] tracking-[0.14em]">WEIXTROM</span>
          </div>

          {/* Tagline */}
          <div className="max-w-[440px]">
            <h2
              className="text-white font-bold leading-tight mb-4"
              style={{ fontSize: '32px', letterSpacing: '-0.02em' }}
            >
              Pide un diagn&oacute;stico. Compara talleres. Sigue cada paso.
            </h2>
            <p className="text-[15px] leading-relaxed max-w-[400px]" style={{ color: '#D5DDEC' }}>
              Varios talleres te proponen fecha y presupuesto. T&uacute; eliges, y ves la
              intervenci&oacute;n con fotos hasta la entrega.
            </p>
          </div>

          {/* Preview card */}
          <div className="mt-2">
            <PreviewCard />
          </div>
        </div>

        {/* Footer */}
        <p className="relative z-10 text-[12px]" style={{ color: '#B9C4DA' }}>
          &copy; 2026 WEIXTROM &middot; Gesti&oacute;n de mantenimiento vehicular
        </p>
      </div>

      {/* Panel derecho: formulario */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center bg-white px-6 py-8 lg:px-12">
        {/* Logo mobile */}
        <div className="flex items-center gap-2.5 mb-8 lg:hidden">
          <div className="w-10 h-10 rounded-[10px] bg-brand-orange flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            </svg>
          </div>
          <span className="text-brand-navy font-bold text-lg tracking-[0.14em]">WEIXTROM</span>
        </div>

        <div className={`w-full ${formMaxW}`}>{children}</div>
      </div>
    </div>
  );
}
