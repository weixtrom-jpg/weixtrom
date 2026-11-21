import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/layouts';
import { Card, Button, Input } from '@/components/ui';
import { api } from '@/lib/api';

const ROLE_LABELS: Record<string, string> = {
  CLIENT: 'Cliente',
  WORKSHOP_ADMIN: 'Admin. Taller',
  TECHNICIAN: 'Tecnico',
  SUPPLIER_ADMIN: 'Admin. Proveedor',
  SUPER_ADMIN: 'SuperAdmin',
};

const ROLE_NAV: Record<string, { label: string; href: string; icon: string }[]> = {
  CLIENT: [
    { label: 'Inicio', href: '/client', icon: 'home' },
    { label: 'Vehiculos', href: '/client/vehicles', icon: 'car' },
    { label: 'Servicios', href: '/client/services', icon: 'clipboard' },
    { label: 'Facturas', href: '/client/invoices', icon: 'file-text' },
    { label: 'Mi perfil', href: '/client/profile', icon: 'user' },
  ],
  WORKSHOP_ADMIN: [
    { label: 'Panel', href: '/workshop', icon: 'home' },
    { label: 'Solicitudes', href: '/workshop/requests', icon: 'clipboard' },
    { label: 'Cotizaciones', href: '/workshop/quotations', icon: 'file-text' },
    { label: 'Ordenes', href: '/workshop/orders', icon: 'wrench' },
    { label: 'Facturas', href: '/workshop/invoices', icon: 'file-text' },
    { label: 'Tecnicos', href: '/workshop/technicians', icon: 'users' },
  ],
  TECHNICIAN: [
    { label: 'Mis ordenes', href: '/technician', icon: 'wrench' },
    { label: 'Mi perfil', href: '/technician/profile', icon: 'user' },
  ],
  SUPPLIER_ADMIN: [
    { label: 'Panel', href: '/supplier', icon: 'home' },
    { label: 'Catalogo', href: '/supplier/products', icon: 'package' },
    { label: 'Cotizaciones', href: '/supplier/quotes', icon: 'file-text' },
  ],
  SUPER_ADMIN: [
    { label: 'Panel', href: '/admin', icon: 'home' },
    { label: 'Usuarios', href: '/admin/users', icon: 'users' },
    { label: 'Talleres', href: '/admin/workshops', icon: 'building' },
    { label: 'Proveedores', href: '/admin/suppliers', icon: 'truck' },
  ],
};

interface ProfileData {
  firstName: string;
  lastName: string;
  phone: string;
}

export function ProfilePage() {
  const { user } = useAuth();
  const role = user?.role || 'CLIENT';
  const navItems = ROLE_NAV[role] || ROLE_NAV.CLIENT;
  const roleName = ROLE_LABELS[role] || 'Usuario';

  const [form, setForm] = useState<ProfileData>({ firstName: '', lastName: '', phone: '' });
  const [original, setOriginal] = useState<ProfileData>({ firstName: '', lastName: '', phone: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get<{ firstName: string; lastName: string; phone?: string; email: string }>('/users/profile');
        const data = { firstName: res.firstName, lastName: res.lastName, phone: res.phone || '' };
        setForm(data);
        setOriginal(data);
      } catch {
        setError('Error al cargar el perfil');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function updateField(field: keyof ProfileData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSuccess('');
  }

  const hasChanges = form.firstName !== original.firstName || form.lastName !== original.lastName || form.phone !== original.phone;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!hasChanges) return;

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api.patch('/users/profile', {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim() || undefined,
      });
      setOriginal({ ...form });
      setSuccess('Perfil actualizado correctamente');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  return (
    
    <DashboardLayout roleName={roleName} navItems={navItems}>
      <h1 className="text-xl font-bold text-text-primary mb-4">Mi perfil</h1>

      {loading ? (
        <Card className="max-w-2xl">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-surface-border rounded w-1/3" />
            <div className="h-10 bg-surface-border rounded" />
            <div className="h-10 bg-surface-border rounded" />
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 max-w-2xl">
          <Card>
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-full bg-brand-navy text-white flex items-center justify-center text-xl font-bold">
                {form.firstName.charAt(0)}{form.lastName.charAt(0)}
              </div>
              <div>
                <p className="text-lg font-semibold text-text-primary">{form.firstName} {form.lastName}</p>
                <p className="text-sm text-text-secondary">{user?.email}</p>
                <span className="inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded-full bg-brand-orange/10 text-brand-orange">
                  {roleName}
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-btn p-3">{error}</div>
              )}
              {success && (
                <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-btn p-3">{success}</div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Nombre"
                  value={form.firstName}
                  onChange={(e) => updateField('firstName', e.target.value)}
                />
                <Input
                  label="Apellido"
                  value={form.lastName}
                  onChange={(e) => updateField('lastName', e.target.value)}
                />
              </div>

              <Input
                label="Telefono"
                value={form.phone}
                placeholder="3001234567"
                onChange={(e) => updateField('phone', e.target.value)}
              />

              <Input
                label="Correo electronico"
                value={user?.email || ''}
                disabled
                className="bg-surface-muted cursor-not-allowed"
              />

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  type="button"
                  disabled={!hasChanges || saving}
                  onClick={() => { setForm({ ...original }); setSuccess(''); }}
                >
                  Descartar
                </Button>
                <Button type="submit" loading={saving} disabled={!hasChanges}>
                  Guardar cambios
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </DashboardLayout>
    
  );
}
