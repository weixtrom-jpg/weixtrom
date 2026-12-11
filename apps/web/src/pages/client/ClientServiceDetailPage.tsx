import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import {
  Card,
  Button,
  Timeline,
  StatusBadge,
  StarRating,
} from '@/components/ui';
import { api } from '@/lib/api';

const clientNav = [
  { label: 'Inicio', href: '/client', icon: 'home' },
  { label: 'Vehiculos', href: '/client/vehicles', icon: 'car' },
  { label: 'Servicios', href: '/client/services', icon: 'clipboard' },
  { label: 'Facturas', href: '/client/invoices', icon: 'file-text' },
  { label: 'Mi perfil', href: '/client/profile', icon: 'user' },
];

type WorkOrderStatus = 'CREATED' | 'ASSIGNED' | 'IN_PROGRESS' | 'PARTS_RECEIVED' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
type StepType = 'PARTS_DISPATCHED' | 'INTERVENTION_STARTED' | 'PARTS_RECEIVED' | 'REPAIR_COMPLETED';

interface InterventionStep {
  id: string;
  type: StepType;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE';
  notes?: string;
  completedAt?: string;
  photos?: { id: string; url: string; caption?: string }[];
}

interface QuotationItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

interface WorkOrderDetail {
  id: string;
  status: WorkOrderStatus;
  vehicle: { brand: string; model: string; year: number; plate: string };
  workshop: { name: string };
  technician?: { firstName: string; lastName: string };
  interventionSteps: InterventionStep[];
  quotation?: { items: QuotationItem[]; total: number };
  survey?: { rating: number; comment?: string };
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

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(value);
}

export function ClientServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<WorkOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [surveyLoading, setSurveyLoading] = useState(false);
  const [surveyError, setSurveyError] = useState('');
  const [surveySent, setSurveySent] = useState(false);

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

  async function handleSurveySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!id || rating === 0) {
      setSurveyError('Selecciona una calificacion');
      return;
    }
    setSurveyLoading(true);
    setSurveyError('');
    try {
      await api.post(`/work-orders/${id}/survey`, {
        rating,
        ...(comment.trim() && { comment: comment.trim() }),
      });
      setSurveySent(true);
      await fetchOrder();
    } catch (err) {
      setSurveyError(err instanceof Error ? err.message : 'Error al enviar calificacion');
    } finally {
      setSurveyLoading(false);
    }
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
    
      <DashboardLayout roleName="Cliente" navItems={clientNav}>
        <div className="mb-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/client/services')}>
            &larr; Volver a servicios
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
                <h1 className="text-xl font-bold text-text-primary">Detalle del servicio</h1>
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
                {order.technician && (
                  <div>
                    <p className="text-xs text-text-secondary mb-1">Tecnico asignado</p>
                    <p className="text-sm font-medium text-text-primary">
                      {order.technician.firstName} {order.technician.lastName}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-text-secondary mb-1">Fecha de creacion</p>
                  <p className="text-sm text-text-primary">{formatDate(order.createdAt)}</p>
                </div>
              </div>
            </Card>

            {/* Timeline */}
            {timelineSteps.length > 0 && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-4">Progreso de la intervencion</h2>
                <Timeline steps={timelineSteps} />
              </Card>
            )}

            {/* Quotation */}
            {order.quotation && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-4">Cotizacion</h2>
                <div className="space-y-2">
                  {order.quotation.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-sm">
                      <div>
                        <span className="text-text-primary">{item.description}</span>
                        <span className="text-text-secondary ml-2">x{item.quantity}</span>
                      </div>
                      <span className="text-text-primary font-medium">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                  <div className="border-t border-surface-border pt-2 mt-2 flex items-center justify-between">
                    <span className="text-sm font-semibold text-text-primary">Total</span>
                    <span className="text-sm font-bold text-brand-orange">
                      {formatCurrency(order.quotation.total)}
                    </span>
                  </div>
                </div>
              </Card>
            )}

            {/* Survey - already submitted */}
            {order.survey && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-3">Tu calificacion</h2>
                <StarRating value={order.survey.rating} readonly size="lg" />
                {order.survey.comment && (
                  <p className="text-sm text-text-secondary mt-2">{order.survey.comment}</p>
                )}
              </Card>
            )}

            {/* Survey - form */}
            {order.status === 'COMPLETED' && !order.survey && !surveySent && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-3">Califica el servicio</h2>
                <p className="text-sm text-text-secondary mb-4">
                  Tu opinion nos ayuda a mejorar. Califica tu experiencia con este servicio.
                </p>
                <form onSubmit={handleSurveySubmit} className="space-y-4">
                  <div>
                    <StarRating value={rating} onChange={setRating} size="lg" />
                    {surveyError && <p className="text-sm text-red-600 mt-1">{surveyError}</p>}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="survey-comment" className="block text-sm font-medium text-text-primary">
                      Comentario (opcional)
                    </label>
                    <textarea
                      id="survey-comment"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={3}
                      maxLength={1000}
                      className="w-full px-3 py-2 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                      placeholder="Cuentanos tu experiencia..."
                    />
                    <div className="text-right">
                      <span className="text-xs text-text-secondary">{comment.length}/1000</span>
                    </div>
                  </div>
                  <Button type="submit" loading={surveyLoading} disabled={rating === 0}>
                    Enviar calificacion
                  </Button>
                </form>
              </Card>
            )}

            {/* Survey sent confirmation */}
            {surveySent && !order.survey && (
              <Card>
                <div className="text-center py-4">
                  <p className="text-sm font-medium text-green-700">Gracias por tu calificacion</p>
                </div>
              </Card>
            )}
          </div>
        )}
      </DashboardLayout>
    
  );
}
