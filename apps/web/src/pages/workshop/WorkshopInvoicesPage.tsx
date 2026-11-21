import { DashboardLayout } from '@/layouts';
import { Card } from '@/components/ui';
import { workshopNav } from '@/constants/workshop-nav';

const previewInvoices = [
  { id: 'FAC-2026-0001', client: 'Carlos Mendoza', vehicle: 'Toyota Corolla 2022', total: '$1.250.000', status: 'Emitida' },
  { id: 'FAC-2026-0002', client: 'Ana María Torres', vehicle: 'Mazda CX-5 2023', total: '$2.480.000', status: 'Emitida' },
];

export function WorkshopInvoicesPage() {
  return (
    <DashboardLayout roleName="Admin. Taller" navItems={workshopNav}>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-[24px] font-bold text-text-primary tracking-tight">Facturación</h1>
          <p className="text-sm text-text-secondary mt-1">Genera facturas y gestiona pagos</p>
        </div>
        <button
          disabled
          className="h-11 px-[18px] rounded-btn bg-brand-orange/50 text-white font-semibold text-sm cursor-not-allowed flex items-center gap-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
          Generar factura
        </button>
      </div>

      <Card>
        <div className="text-center py-12">
          <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-[#E8EDF6] flex items-center justify-center">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" className="stroke-brand-navy" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-text-primary mb-2">Facturación y pagos</h2>
          <p className="text-sm text-text-secondary max-w-md mx-auto mb-4">
            Aquí podrás generar facturas, gestionar los pagos de los servicios y llevar el control financiero de tu taller.
          </p>
          <span className="inline-flex items-center h-[26px] px-3 rounded-full bg-[#FEF3C7] text-[#92400E] text-[12px] font-semibold">
            Sprint 7 — Próximamente
          </span>
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 opacity-50 pointer-events-none">
        {previewInvoices.map((inv) => (
          <Card key={inv.id}>
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-mono font-semibold text-text-primary">{inv.id}</span>
                <span className="inline-flex items-center h-[22px] px-2.5 rounded-full bg-[#DBEAFE] text-[#1E40AF] text-[11px] font-semibold">
                  {inv.status}
                </span>
              </div>
              <p className="text-sm text-text-primary font-medium mb-0.5">{inv.client}</p>
              <p className="text-xs text-text-secondary mb-3">{inv.vehicle}</p>
              <div className="flex items-center justify-between pt-3 border-t border-border">
                <span className="text-xs text-text-secondary">Total</span>
                <span className="text-sm font-mono font-bold text-text-primary">{inv.total}</span>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </DashboardLayout>
  );
}
