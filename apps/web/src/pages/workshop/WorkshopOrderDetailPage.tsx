import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import {
  Card,
  Timeline,
  StatusBadge,
  StarRating,
  PauseReasonModal,
} from '@/components/ui';
import { api } from '@/lib/api';
import { workshopNav } from '@/constants/workshop-nav';

type WorkOrderStatus = 'CREATED' | 'ASSIGNED' | 'IN_PROGRESS' | 'PARTS_RECEIVED' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
type StepType = 'PARTS_DISPATCHED' | 'INTERVENTION_STARTED' | 'PARTS_RECEIVED' | 'REPAIR_COMPLETED';
type StepStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE';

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
  client?: { firstName: string; lastName: string };
  technician?: { firstName: string; lastName: string };
  interventionSteps: InterventionStep[];
  quotation?: { items: { id: string; description: string; quantity: number; unitPrice: number }[]; total: number };
  survey?: { rating: number; comment?: string };
  createdAt: string;
}

const STEP_LABELS: Record<StepType, string> = {
  PARTS_DISPATCHED: 'Repuestos despachados',
  INTERVENTION_STARTED: 'Intervencion iniciada',
  PARTS_RECEIVED: 'Repuestos recibidos',
  REPAIR_COMPLETED: 'Reparacion completada',
};

// INTERVENTION_STARTED, PARTS_RECEIVED y REPAIR_COMPLETED ya no se crean a mano:
// el backend los genera automaticamente al cambiar el estado via PATCH /:id/status.
// Solo PARTS_DISPATCHED sigue siendo un paso libre.
const MANUAL_STEP_TYPES: StepType[] = ['PARTS_DISPATCHED'];

const inputClasses = 'w-full h-11 px-3 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:border-brand-navy focus:ring-[3px] focus:ring-brand-navy/[0.12] focus:outline-none transition-all duration-200';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function WorkshopOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<WorkOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  // Assign technician form
  const [technicianId, setTechnicianId] = useState('');

  // Pause modal
  const [showPauseModal, setShowPauseModal] = useState(false);

  // Add photo form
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

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !technicianId.trim()) return;
    await handleAction(() => api.patch(`/work-orders/${id}/assign`, { technicianId: technicianId.trim() }));
    setTechnicianId('');
  }

  function handleStatusChange(newStatus: WorkOrderStatus, notes?: string) {
    if (!id) return;
    handleAction(() => api.patch(`/work-orders/${id}/status`, { status: newStatus, ...(notes && { notes }) }));
  }

  function handleCreateStep(type: StepType) {
    if (!id) return;
    handleAction(() => api.post(`/work-orders/${id}/steps`, { type }));
  }

  function handleUpdateStep(stepId: string, status: StepStatus) {
    if (!id) return;
    handleAction(() => api.patch(`/work-orders/${id}/steps/${stepId}`, { status }));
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

  const existingStepTypes = new Set(order?.interventionSteps.map((s) => s.type) ?? []);
  const canCreateManualStep = order?.status === 'IN_PROGRESS' || order?.status === 'PARTS_RECEIVED';
  const missingStepTypes = canCreateManualStep
    ? MANUAL_STEP_TYPES.filter((t) => !existingStepTypes.has(t))
    : [];

  return (
    <DashboardLayout roleName="Admin. Taller" navItems={workshopNav}>
      {/* Back link */}
      <button
        onClick={() => navigate('/workshop/orders')}
        className="flex items-center gap-1.5 text-[13px] font-medium text-brand-navy hover:text-brand-orange transition-colors mb-4"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        Volver a ordenes
      </button>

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
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
              <h1 className="text-xl font-bold text-text-primary">Orden de trabajo</h1>
              <StatusBadge status={order.status} />
            </div>

            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Vehiculo</p>
                <p className="text-sm font-medium text-text-primary">
                  {order.vehicle.brand} {order.vehicle.model} {order.vehicle.year}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Placa</p>
                <p className="text-sm font-medium text-text-primary font-mono">{order.vehicle.plate}</p>
              </div>
              {order.client && (
                <div>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Cliente</p>
                  <p className="text-sm font-medium text-text-primary">
                    {order.client.firstName} {order.client.lastName}
                  </p>
                </div>
              )}
              <div>
                <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Tecnico</p>
                <p className={`text-sm font-medium text-text-primary ${order.technician ? 'font-bold' : ''}`}>
                  {order.technician ? `${order.technician.firstName} ${order.technician.lastName}` : 'Sin asignar'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Fecha de creacion</p>
                <p className="text-sm text-text-primary font-mono">{formatDate(order.createdAt)}</p>
              </div>
            </div>
          </Card>

          {actionError && (
            <Card>
              <div className="text-center py-3 text-red-600 text-sm">{actionError}</div>
            </Card>
          )}

          {/* Assign technician */}
          {order.status === 'CREATED' && (
            <Card>
              <h2 className="text-base font-semibold text-text-primary mb-3">Asignar tecnico</h2>
              <form onSubmit={handleAssign} className="flex gap-3 items-end">
                <div className="flex-1">
                  <label htmlFor="technicianId" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">
                    ID del tecnico
                  </label>
                  <input
                    id="technicianId"
                    type="text"
                    value={technicianId}
                    onChange={(e) => setTechnicianId(e.target.value)}
                    placeholder="UUID del tecnico"
                    className={inputClasses}
                  />
                </div>
                <button
                  type="submit"
                  disabled={actionLoading || !technicianId.trim()}
                  className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {actionLoading ? 'Asignando...' : 'Asignar'}
                </button>
              </form>
            </Card>
          )}

          {/* Status actions: transiciones secuenciales IN_PROGRESS -> PARTS_RECEIVED -> COMPLETED */}
          {(['ASSIGNED', 'IN_PROGRESS', 'PARTS_RECEIVED', 'PAUSED'] as WorkOrderStatus[]).includes(order.status) && (
            <Card>
              <h2 className="text-base font-semibold text-text-primary mb-4">Acciones</h2>
              <div className="flex flex-wrap gap-3">
                {order.status === 'ASSIGNED' && (
                  <button
                    onClick={() => handleStatusChange('IN_PROGRESS')}
                    disabled={actionLoading}
                    className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {actionLoading ? 'Procesando...' : 'Iniciar intervencion'}
                  </button>
                )}
                {order.status === 'IN_PROGRESS' && (
                  <>
                    <button
                      onClick={() => setShowPauseModal(true)}
                      disabled={actionLoading}
                      className="h-[46px] px-6 border border-surface-border bg-white text-text-primary font-semibold text-sm rounded-btn hover:bg-surface-muted transition-colors disabled:opacity-50"
                    >
                      Pausar
                    </button>
                    <button
                      onClick={() => handleStatusChange('PARTS_RECEIVED')}
                      disabled={actionLoading}
                      className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {actionLoading ? 'Procesando...' : 'Repuestos recibidos'}
                    </button>
                  </>
                )}
                {order.status === 'PARTS_RECEIVED' && (
                  <>
                    <button
                      onClick={() => setShowPauseModal(true)}
                      disabled={actionLoading}
                      className="h-[46px] px-6 border border-surface-border bg-white text-text-primary font-semibold text-sm rounded-btn hover:bg-surface-muted transition-colors disabled:opacity-50"
                    >
                      Pausar
                    </button>
                    <button
                      onClick={() => handleStatusChange('COMPLETED')}
                      disabled={actionLoading}
                      className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {actionLoading ? 'Procesando...' : 'Finalizar'}
                    </button>
                  </>
                )}
                {order.status === 'PAUSED' && (
                  <button
                    onClick={() => handleStatusChange('IN_PROGRESS')}
                    disabled={actionLoading}
                    className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {actionLoading ? 'Procesando...' : 'Reanudar'}
                  </button>
                )}
              </div>
            </Card>
          )}

          {/* Timeline */}
          {timelineSteps.length > 0 && (
            <Card>
              <h2 className="text-base font-semibold text-text-primary mb-4">Timeline de intervencion</h2>
              <Timeline steps={timelineSteps} />
            </Card>
          )}

          {/* Step management */}
          {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' && (
            <Card>
              <h2 className="text-base font-semibold text-text-primary mb-4">Gestion de pasos</h2>

              {/* Create missing steps */}
              {missingStepTypes.length > 0 && (
                <div className="mb-4">
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-2">Crear paso</p>
                  <div className="flex flex-wrap gap-2">
                    {missingStepTypes.map((type) => (
                      <button
                        key={type}
                        onClick={() => handleCreateStep(type)}
                        disabled={actionLoading}
                        className="h-10 px-4 border-dashed border border-[#C5CCD8] rounded-btn text-sm text-text-secondary hover:border-brand-navy hover:text-brand-navy transition-colors disabled:opacity-50"
                      >
                        + {STEP_LABELS[type]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Advance existing steps */}
              {order.interventionSteps.length > 0 && (
                <div className="space-y-3">
                  {order.interventionSteps.map((step) => (
                    <div key={step.id} className="flex items-center justify-between gap-3 py-3 border-b border-surface-border last:border-b-0">
                      <div>
                        <p className="text-sm font-medium text-text-primary">{STEP_LABELS[step.type]}</p>
                        <p className="text-[11px] text-text-secondary uppercase tracking-[0.06em]">{step.status.toLowerCase().replace('_', ' ')}</p>
                      </div>
                      <div className="flex gap-2">
                        {step.status === 'PENDING' && (
                          <button
                            onClick={() => handleUpdateStep(step.id, 'IN_PROGRESS')}
                            disabled={actionLoading}
                            className="h-9 px-4 border border-surface-border bg-white text-text-primary text-sm font-medium rounded-btn hover:bg-surface-muted transition-colors disabled:opacity-50"
                          >
                            Iniciar
                          </button>
                        )}
                        {step.status === 'IN_PROGRESS' && (
                          <button
                            onClick={() => handleUpdateStep(step.id, 'DONE')}
                            disabled={actionLoading}
                            className="h-9 px-4 bg-brand-orange text-white text-sm font-medium rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 transition-all disabled:opacity-50"
                          >
                            Completar
                          </button>
                        )}
                        {step.status !== 'DONE' && (
                          <button
                            onClick={() => setPhotoStepId(photoStepId === step.id ? '' : step.id)}
                            className="px-3 py-1.5 text-sm text-text-secondary hover:text-brand-navy transition-colors"
                          >
                            Foto
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add photo form */}
              {photoStepId && (
                <form onSubmit={handleAddPhoto} className="mt-4 p-4 bg-surface-muted/50 rounded-btn space-y-3">
                  <p className="text-sm font-medium text-text-primary">Agregar foto al paso</p>
                  <div>
                    <input
                      type="url"
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="URL de la imagen"
                      required
                      className={inputClasses}
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Descripcion (opcional)"
                      maxLength={200}
                      className={inputClasses}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={actionLoading || !photoUrl.trim()}
                      className="h-[46px] px-5 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {actionLoading ? 'Subiendo...' : 'Subir foto'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setPhotoStepId(''); setPhotoUrl(''); setPhotoCaption(''); }}
                      className="h-[46px] px-5 text-sm text-text-secondary hover:text-text-primary transition-colors"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </Card>
          )}

          {/* Survey result */}
          {order.survey && (
            <Card>
              <h2 className="text-base font-semibold text-text-primary mb-3">Calificacion del cliente</h2>
              <StarRating value={order.survey.rating} readonly size="lg" />
              {order.survey.comment && (
                <p className="text-sm text-text-secondary mt-2">{order.survey.comment}</p>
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
