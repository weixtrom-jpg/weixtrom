import { DashboardLayout } from '@/layouts';
import { Card } from '@/components/ui';
import { workshopNav } from '@/constants/workshop-nav';

const previewTechnicians = [
  { initials: 'DL', name: 'Daniel López', email: 'dlopez@taller.co', orders: 4 },
  { initials: 'PG', name: 'Patricia Gómez', email: 'pgomez@taller.co', orders: 7 },
  { initials: 'SV', name: 'Santiago Vargas', email: 'svargas@taller.co', orders: 2 },
];

export function WorkshopTechniciansPage() {
  return (
    <DashboardLayout roleName="Admin. Taller" navItems={workshopNav}>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-[24px] font-bold text-text-primary tracking-tight">Técnicos</h1>
          <p className="text-sm text-text-secondary mt-1">Administra tu equipo técnico</p>
        </div>
        <button
          disabled
          className="h-11 px-[18px] rounded-btn bg-brand-orange/50 text-white font-semibold text-sm cursor-not-allowed flex items-center gap-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
            <line x1="20" y1="8" x2="20" y2="14" />
            <line x1="23" y1="11" x2="17" y2="11" />
          </svg>
          Invitar técnico
        </button>
      </div>

      <Card>
        <div className="text-center py-12">
          <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-[#E8EDF6] flex items-center justify-center">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" className="stroke-brand-navy" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-text-primary mb-2">Gestión de técnicos</h2>
          <p className="text-sm text-text-secondary max-w-md mx-auto mb-4">
            Aquí podrás administrar tus técnicos, asignarlos a órdenes de trabajo y ver su rendimiento.
          </p>
          <span className="inline-flex items-center h-[26px] px-3 rounded-full bg-[#FEF3C7] text-[#92400E] text-[12px] font-semibold">
            Sprint 6 — Próximamente
          </span>
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 opacity-50 pointer-events-none">
        {previewTechnicians.map((tech) => (
          <Card key={tech.initials}>
            <div className="p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-[#E8EDF6] flex items-center justify-center text-sm font-bold text-brand-navy">
                  {tech.initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-text-primary truncate">{tech.name}</p>
                  <p className="text-xs font-mono text-text-secondary truncate">{tech.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
                {tech.orders} órdenes asignadas
              </div>
            </div>
          </Card>
        ))}
      </div>
    </DashboardLayout>
  );
}
