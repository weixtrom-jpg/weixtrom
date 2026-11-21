import { DashboardLayout } from '@/layouts';
import { Card } from '@/components/ui';

const clientNav = [
  { label: 'Inicio', href: '/client', icon: 'home' },
  { label: 'Vehiculos', href: '/client/vehicles', icon: 'car' },
  { label: 'Servicios', href: '/client/services', icon: 'clipboard' },
  { label: 'Facturas', href: '/client/invoices', icon: 'file-text' },
  { label: 'Mi perfil', href: '/client/profile', icon: 'user' },
];

export function ClientInvoicesPage() {
  return (
    
    <DashboardLayout roleName="Cliente" navItems={clientNav}>
      <h1 className="text-xl font-bold text-text-primary mb-4">Mis facturas</h1>
      <Card>
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-brand-orange/10 flex items-center justify-center">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#FF6B35" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-text-primary mb-2">Facturacion y pagos</h2>
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            Aqui podras ver y descargar las facturas de tus servicios. Este modulo estara disponible en el <strong>Sprint 7</strong>.
          </p>
        </div>
      </Card>
    </DashboardLayout>
    
  );
}
