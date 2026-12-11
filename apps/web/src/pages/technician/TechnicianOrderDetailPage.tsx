import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import {
  Card,
  Button,
  Timeline,
  StatusBadge,
  PauseReasonModal,
} from '@/components/ui';
import { api } from '@/lib/api';

const technicianNav = [
  { label: 'Mis ordenes', href: '/technician', icon: 'wrench' },
  { label: 'Mi perfil', href: '/technician/profile', icon: 'user' },
];

type StepType = 'PARTS_DISPATCHED' | 'INTERVENTION_STARTED' | 'PARTS_RECEIVED' | 'REPAIR_COMPLETED';
type StepStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE';
type WorkOrderStatus = 'CREATED' | 'ASSIGNED' | 'IN_PROGRESS' | 'PARTS_RECEIVED' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

interface InterventionStep {
  id: string;
  type: StepType;
  status: StepStatus;
  notes?: string;
  completedAt?: string;
  photos?: { id: string; url: string; caption?: string }[];
}

interface WorkOrderDetail {
  id: string;
  status: WorkOrderStatus;
  vehicle: { brand: string; model: string; year: number; plate: string };
  workshop: { name: string };
  interventionSteps: InterventionStep[];
  createdAt: string;
}

const STEP_LABELS: Record<StepType, string> = {
  PARTS_DISPATCHED: 'Repuestos despachados',
  INTERVENTION_STARTED: 'Intervencion iniciada',
  PARTS_RECEIVED: 'Repuestos recibidos',
  REPAIR_COMPLETED: 'Reparacion completada',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function TechnicianOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<WorkOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  const [showPauseModal, setShowPauseModal] = useState(false);

  const [photoStepId, setPhotoStepId] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');

  const fetchOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get<WorkOrderDetail>(`/work-orders/${id}`);
      setOrder(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la orden');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  async function handleAction(fn: () => Promise<void>) {
    setActionLoading(true);
    setActionError('');
    try {
      await fn();
      await fetchOrder();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al ejecutar la accion');
    } finally {
      setActionLoading(false);
    }
  }

  function handleUpdateStep(stepId: string, status: StepStatus) {
    if (!id) return;
    handleAction(() => api.patch(`/work-orders/${id}/steps/${stepId}`, { status }));
  }

  function handleStatusChange(newStatus: WorkOrderStatus, notes?: string) {
    if (!id) return;
    handleAction(() => api.patch(`/work-orders/${id}/status`, { status: newStatus, ...(notes && { notes }) }));
  }

  async function handleAddPhoto(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !photoStepId || !photoUrl.trim()) return;
    await handleAction(() =>
      api.post(`/work-orders/${id}/steps/${photoStepId}/photos`, {
        url: photoUrl.trim(),
        ...(photoCaption.trim() && { caption: photoCaption.trim() }),
      })
    );
    setPhotoUrl('');
    setPhotoCaption('');
    setPhotoStepId('');
  }

  const timelineSteps = order?.interventionSteps.map((s) => ({
    id: s.id,
    label: STEP_LABELS[s.type],
    description: s.notes,
    status: s.status === 'DONE' ? 'done' as const : s.status === 'IN_PROGRESS' ? 'in_progress' as const : 'pending' as const,
    date: s.completedAt ? formatDate(s.completedAt) : undefined,
    photos: s.photos?.map((p) => p.url),
  })) ?? [];

  return (
    
      <DashboardLayout roleName="Tecnico" navItems={technicianNav}>
        <div className="mb-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/technician')}>
            &larr; Volver a mis ordenes
          </Button>
        </div>

        {loading && (
          <div className="animate-pulse space-y-3 p-4">
            <div className="h-4 bg-surface-border rounded w-1/3" />
            <div className="h-4 bg-surface-border rounded w-full" />
            <div className="h-4 bg-surface-border rounded w-2/3" />
          </div>
        )}

        {error && (
          <Card>
            <div className="text-center py-8 text-red-600 text-sm">{error}</div>
          </Card>
        )}

        {!loading && !error && order && (
          <div className="space-y-4">
            {/* Header */}
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h1 className="text-xl font-bold text-text-primary">Orden de trabajo</h1>
                <StatusBadge status={order.status} />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-text-secondary mb-1">Vehiculo</p>
                  <p className="text-sm font-medium text-text-primary">
                    {order.vehicle.brand} {order.vehicle.model} {order.vehicle.year}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary mb-1">Placa</p>
                  <p className="text-sm font-medium text-text-primary font-mono">{order.vehicle.plate}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary mb-1">Taller</p>
                  <p className="text-sm font-medium text-text-primary">{order.workshop.name}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary mb-1">Fecha</p>
                  <p className="text-sm text-text-primary">{formatDate(order.createdAt)}</p>
                </div>
              </div>
            </Card>

            {actionError && (
              <Card>
                <div className="text-center py-3 text-red-600 text-sm">{actionError}</div>
              </Card>
            )}

            {/* Status actions: transiciones secuenciales IN_PROGRESS -> PARTS_RECEIVED -> COMPLETED */}
            {(['ASSIGNED', 'IN_PROGRESS', 'PARTS_RECEIVED', 'PAUSED'] as WorkOrderStatus[]).includes(order.status) && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-4">Acciones</h2>
                <div className="flex flex-wrap gap-3">
                  {order.status === 'ASSIGNED' && (
                    <Button
                      onClick={() => handleStatusChange('IN_PROGRESS')}
                      loading={actionLoading}
                    >
                      Iniciar intervencion
                    </Button>
                  )}
                  {order.status === 'IN_PROGRESS' && (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => setShowPauseModal(true)}
                        disabled={actionLoading}
                      >
                        Pausar
                      </Button>
                      <Button
                        onClick={() => handleStatusChange('PARTS_RECEIVED')}
                        loading={actionLoading}
                      >
                        Repuestos recibidos
                      </Button>
                    </>
                  )}
                  {order.status === 'PARTS_RECEIVED' && (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => setShowPauseModal(true)}
                        disabled={actionLoading}
                      >
                        Pausar
                      </Button>
                      <Button
                        onClick={() => handleStatusChange('COMPLETED')}
                        loading={actionLoading}
                      >
                        Finalizar
                      </Button>
                    </>
                  )}
                  {order.status === 'PAUSED' && (
                    <Button
                      onClick={() => handleStatusChange('IN_PROGRESS')}
                      loading={actionLoading}
                    >
                      Reanudar
                    </Button>
                  )}
                </div>
              </Card>
            )}

            {/* Timeline */}
            {timelineSteps.length > 0 && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-4">Progreso</h2>
                <Timeline steps={timelineSteps} />
              </Card>
            )}

            {/* Step actions */}
            {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' && order.interventionSteps.length > 0 && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-4">Avanzar pasos</h2>
                <div className="space-y-3">
                  {order.interventionSteps.map((step) => (
                    <div key={step.id} className="flex items-center justify-between gap-3 py-2 border-b border-surface-border last:border-b-0">
                      <div>
                        <p className="text-sm font-medium text-text-primary">{STEP_LABELS[step.type]}</p>
                        <p className="text-xs text-text-secondary capitalize">{step.status.toLowerCase().replace('_', ' ')}</p>
                      </div>
                      <div className="flex gap-2">
                        {step.status === 'PENDING' && (
                          <Button variant="outline" size="sm" onClick={() => handleUpdateStep(step.id, 'IN_PROGRESS')} loading={actionLoading}>
                            Iniciar
                          </Button>
                        )}
                        {step.status === 'IN_PROGRESS' && (
                          <Button size="sm" onClick={() => handleUpdateStep(step.id, 'DONE')} loading={actionLoading}>
                            Completar
                          </Button>
                        )}
                        {step.status !== 'DONE' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setPhotoStepId(photoStepId === step.id ? '' : step.id)}
                          >
                            Foto
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Photo form */}
                {photoStepId && (
                  <form onSubmit={handleAddPhoto} className="mt-4 p-3 bg-surface-muted/50 rounded-btn space-y-3">
                    <p className="text-sm font-medium text-text-primary">Agregar foto al paso</p>
                    <input
                      type="url"
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="URL de la imagen"
                      required
                      className="w-full px-3 py-2 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                    />
                    <input
                      type="text"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Descripcion (opcional)"
                      maxLength={200}
                      className="w-full px-3 py-2 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                    />
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" loading={actionLoading} disabled={!photoUrl.trim()}>
                        Subir foto
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => { setPhotoStepId(''); setPhotoUrl(''); setPhotoCaption(''); }}>
                        Cancelar
                      </Button>
                    </div>
                  </form>
                )}
              </Card>
            )}
          </div>
        )}
        <PauseReasonModal
          open={showPauseModal}
          loading={actionLoading}
          onConfirm={(reason) => {
            setShowPauseModal(false);
            handleStatusChange('PAUSED', reason);
          }}
          onCancel={() => setShowPauseModal(false)}
        />
      </DashboardLayout>
  );
}
