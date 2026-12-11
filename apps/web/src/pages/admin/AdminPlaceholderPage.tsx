import { DashboardLayout } from '@/layouts';
import { Card } from '@/components/ui';

const adminNav = [
  { label: 'Panel', href: '/admin', icon: 'home' },
  { label: 'Usuarios', href: '/admin/users', icon: 'users' },
  { label: 'Talleres', href: '/admin/workshops', icon: 'building' },
  { label: 'Proveedores', href: '/admin/suppliers', icon: 'truck' },
  { label: 'Solicitudes', href: '/admin/diagnostics', icon: 'clipboard' },
  { label: 'Reportes', href: '/admin/reports', icon: 'bar-chart' },
  { label: 'Auditoria', href: '/admin/audit', icon: 'shield' },
  { label: 'Configuracion', href: '/admin/settings', icon: 'settings' },
];

interface Props {
  title: string;
  description: string;
  sprint: string;
}

export function AdminPlaceholderPage({ title, description, sprint }: Props) {
  return (
    
    <DashboardLayout roleName="Super Admin" navItems={adminNav}>
      <h1 className="text-xl font-bold text-text-primary mb-4">{title}</h1>
      <Card>
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-brand-orange/10 flex items-center justify-center">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#FF6B35" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-text-primary mb-2">{title}</h2>
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            {description} Este modulo estara disponible en el <strong>{sprint}</strong>.
          </p>
        </div>
      </Card>
    </DashboardLayout>
    
  );
}
