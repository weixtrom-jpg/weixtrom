import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, Badge, Button, Input, AnimatedList, AnimatedListItem, StatusBadge, SkeletonCard, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';

const clientNav = [
  { label: 'Inicio', href: '/client', icon: 'home' },
  { label: 'Vehiculos', href: '/client/vehicles', icon: 'car' },
  { label: 'Servicios', href: '/client/services', icon: 'clipboard' },
  { label: 'Facturas', href: '/client/invoices', icon: 'file-text' },
  { label: 'Mi perfil', href: '/client/profile', icon: 'user' },
];

const SERVICE_CATEGORIES = [
  { value: 'COOLING_SYSTEM', label: 'Sistema de enfriamiento', icon: '❄️' },
  { value: 'BRAKES', label: 'Frenos', icon: '🛑' },
  { value: 'SUSPENSION', label: 'Suspension', icon: '🔧' },
  { value: 'ELECTRICAL', label: 'Electrico', icon: '⚡' },
  { value: 'ENGINE', label: 'Motor', icon: '🔩' },
  { value: 'TIRES', label: 'Llantas', icon: '🛞' },
  { value: 'BATTERY', label: 'Bateria', icon: '🔋' },
  { value: 'OIL_CHANGE', label: 'Cambio de aceite', icon: '🛢️' },
  { value: 'TECH_INSPECTION', label: 'Tecnomecanica', icon: '📋' },
  { value: 'BODYWORK', label: 'Carroceria', icon: '🚗' },
  { value: 'OTHER', label: 'Otro', icon: '➕' },
];

interface KpiData {
  vehicles: number;
  legalAlerts: number;
  activeServices: number;
}

interface Vehicle {
  id: string;
  brand: string;
  model: string;
  plate: string;
}

interface RecentDiagnostic {
  id: string;
  description: string;
  status: string;
  createdAt: string;
  vehicle: { brand: string; model: string; plate: string };
}

export function ClientDashboard() {
  const navigate = useNavigate();
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [recentActivity, setRecentActivity] = useState<RecentDiagnostic[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit/delete state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  // New diagnostic form
  const [showForm, setShowForm] = useState(false);
  const [formVehicleId, setFormVehicleId] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formAvailability, setFormAvailability] = useState('');
  const [formPreferredDate, setFormPreferredDate] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchData = useCallback(async () => {
    const results = await Promise.allSettled([
      api.get<{ data: Vehicle[]; total: number }>('/vehicles'),
      api.get<{ data: RecentDiagnostic[]; total: number }>('/diagnostics', { limit: '10' }),
      api.get<{ total: number; unread: number }>('/notifications', { unread: 'true' }),
    ]);

    const vehiclesRes = results[0].status === 'fulfilled' ? results[0].value : null;
    const vehiclesTotal = vehiclesRes?.total ?? 0;
    const vehiclesList = vehiclesRes?.data ?? [];
    const diagData = results[1].status === 'fulfilled' ? results[1].value.data : [];
    const activeServices = diagData.filter((d) => d.status === 'PENDING' || d.status === 'IN_PROGRESS').length;

    setKpis({
      vehicles: vehiclesTotal,
      legalAlerts: 0,
      activeServices,
    });
    setVehicles(vehiclesList);
    setRecentActivity(diagData);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleEdit(diagId: string) {
    if (!editDescription.trim()) return;
    setEditSaving(true);
    setActionError('');
    try {
      await api.patch(`/diagnostics/${diagId}`, { description: editDescription.trim() });
      setEditingId(null);
      fetchData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al editar');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(diagId: string) {
    if (!window.confirm('¿Seguro que deseas eliminar esta solicitud? Esta acción no se puede deshacer.')) return;
    setDeletingId(diagId);
    setActionError('');
    try {
      await api.delete(`/diagnostics/${diagId}`);
      fetchData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al eliminar');
    } finally {
      setDeletingId(null);
    }
  }

  function resetForm() {
    setFormVehicleId('');
    setFormDescription('');
    setFormCategory('');
    setFormAvailability('');
    setFormPreferredDate('');
    setFormError('');
  }

  async function handleSubmitDiagnostic(e: React.FormEvent) {
    e.preventDefault();
    if (!formVehicleId) {
      setFormError('Selecciona un vehiculo');
      return;
    }
    if (!formDescription.trim()) {
      setFormError('Describe el problema');
      return;
    }

    setFormSubmitting(true);
    setFormError('');
    try {
      await api.post('/diagnostics', {
        vehicleId: formVehicleId,
        description: formDescription.trim(),
        serviceCategory: formCategory || undefined,
        availabilityText: formAvailability.trim() || undefined,
        preferredDate: formPreferredDate || undefined,
      });
      resetForm();
      setShowForm(false);
      fetchData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al crear solicitud');
    } finally {
      setFormSubmitting(false);
    }
  }

  const kpiItems = [
    { label: 'Vehiculos registrados', value: kpis?.vehicles ?? 0, variant: 'info' as const, badge: 'Al dia' },
    { label: 'Alertas legales', value: kpis?.legalAlerts ?? 0, variant: 'warning' as const, badge: 'Proximamente' },
    { label: 'Servicios activos', value: kpis?.activeServices ?? 0, variant: 'success' as const, badge: 'Al dia' },
  ];

  return (
    
    <DashboardLayout roleName="Cliente" navItems={clientNav}>
      <h1 className="text-xl font-bold text-text-primary mb-4">Mi panel</h1>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {kpiItems.map((kpi) => (
          <Card key={kpi.label} padding="sm">
            <p className="text-xs text-text-secondary">{kpi.label}</p>
            {loading ? (
              <div className="animate-pulse h-8 bg-surface-border rounded w-12 mt-1" />
            ) : (
              <p className="text-2xl font-bold text-text-primary mt-1">{kpi.value}</p>
            )}
            <Badge variant={kpi.variant} className="mt-2">{kpi.badge}</Badge>
          </Card>
        ))}
      </div>

      {/* New diagnostic form */}
      <Card className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-text-primary">Nueva solicitud de diagnostico</h2>
          <Button
            variant={showForm ? 'ghost' : 'primary'}
            size="sm"
            onClick={() => { setShowForm(!showForm); if (!showForm) resetForm(); }}
          >
            {showForm ? 'Cancelar' : 'Nueva solicitud'}
          </Button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmitDiagnostic} className="space-y-4">
            {formError && (
              <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-btn">{formError}</div>
            )}

            <div className="space-y-1">
              <label htmlFor="vehicle-select" className="block text-sm font-medium text-text-primary">
                Vehiculo
              </label>
              {vehicles.length === 0 ? (
                <p className="text-sm text-text-secondary">
                  No tienes vehiculos registrados.{' '}
                  <button type="button" onClick={() => navigate('/client/vehicles/new')} className="text-brand-orange underline">
                    Registra uno
                  </button>
                </p>
              ) : (
                <select
                  id="vehicle-select"
                  value={formVehicleId}
                  onChange={(e) => setFormVehicleId(e.target.value)}
                  className="w-full px-3 py-2 min-h-[44px] rounded-btn border border-surface-border text-text-primary text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                >
                  <option value="">Selecciona un vehiculo</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.brand} {v.model} — {v.plate}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="description" className="block text-sm font-medium text-text-primary">
                Descripcion del problema
              </label>
              <textarea
                id="description"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={3}
                maxLength={2000}
                className="w-full px-3 py-2 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                placeholder="Describe el problema que presenta tu vehiculo..."
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-text-primary">
                Categoria de servicio <span className="text-text-secondary font-normal">(opcional)</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {SERVICE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setFormCategory(formCategory === cat.value ? '' : cat.value)}
                    className={`
                      flex items-center gap-2 px-3 py-2 rounded-btn border text-sm text-left
                      transition-all duration-150
                      ${formCategory === cat.value
                        ? 'border-brand-orange bg-brand-orange/10 text-brand-orange font-medium ring-1 ring-brand-orange/30'
                        : 'border-surface-border text-text-primary hover:border-brand-orange/40 hover:bg-surface-muted'}
                    `}
                  >
                    <span className="text-base leading-none">{cat.icon}</span>
                    <span className="truncate">{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="availability" className="block text-sm font-medium text-text-primary">
                Disponibilidad <span className="text-text-secondary font-normal">(opcional)</span>
              </label>
              <textarea
                id="availability"
                value={formAvailability}
                onChange={(e) => setFormAvailability(e.target.value)}
                rows={2}
                maxLength={500}
                className="w-full px-3 py-2 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                placeholder="Ej: Disponible lunes a viernes de 8am a 12m..."
              />
            </div>

            <div className="space-y-1">
              <Input
                label="Fecha preferida (opcional)"
                type="date"
                value={formPreferredDate}
                onChange={(e) => setFormPreferredDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            <Button type="submit" loading={formSubmitting} disabled={vehicles.length === 0}>
              Enviar solicitud
            </Button>
          </form>
        )}
      </Card>

      {/* Recent activity */}
      <Card>
        <h2 className="font-semibold text-text-primary mb-3">Actividad reciente</h2>
        {loading ? (
          <div className="space-y-3">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : recentActivity.length === 0 ? (
          <EmptyState
            icon="clipboard"
            title="Sin actividad"
            description="No hay actividad reciente. Crea una solicitud de diagnostico para empezar."
            action={{ label: 'Nueva solicitud', onClick: () => setShowForm(true) }}
          />
        ) : (
          <div>
            {actionError && (
              <div className="px-1 py-2 text-sm text-red-600 mb-2">{actionError}</div>
            )}
            <AnimatedList className="divide-y divide-surface-border">
              {recentActivity.map((d) => (
                <AnimatedListItem key={d.id}>
                  <div className="py-3 px-1">
                    {editingId === d.id ? (
                      <div className="space-y-2">
                        <p className="text-xs text-text-secondary">{d.vehicle?.brand} {d.vehicle?.model} — {d.vehicle?.plate}</p>
                        <Input
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Descripcion de la solicitud"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" loading={editSaving} onClick={() => handleEdit(d.id)}>Guardar</Button>
                          <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>Cancelar</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/client/diagnostics/${d.id}`)}
                          className="min-w-0 flex-1 text-left hover:bg-surface-muted/50 -mx-1 px-1 rounded transition-colors"
                        >
                          <p className="text-sm font-medium text-text-primary truncate">
                            {d.vehicle?.brand} {d.vehicle?.model} — {d.vehicle?.plate}
                          </p>
                          <p className="text-xs text-text-secondary truncate">{d.description}</p>
                        </button>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {d.status === 'PENDING' && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => { setEditingId(d.id); setEditDescription(d.description); }}
                              >
                                Editar
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                loading={deletingId === d.id}
                                onClick={() => handleDelete(d.id)}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                Eliminar
                              </Button>
                            </>
                          )}
                          <StatusBadge status={d.status as 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED'} />
                        </div>
                      </div>
                    )}
                  </div>
                </AnimatedListItem>
              ))}
            </AnimatedList>
          </div>
        )}
      </Card>
    </DashboardLayout>
    
  );
}
