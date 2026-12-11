import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, Button, AnimatedList, AnimatedListItem, StatusBadge, SkeletonCard, StarRating, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';

const clientNav = [
  { label: 'Inicio', href: '/client', icon: 'home' },
  { label: 'Vehiculos', href: '/client/vehicles', icon: 'car' },
  { label: 'Servicios', href: '/client/services', icon: 'clipboard' },
  { label: 'Facturas', href: '/client/invoices', icon: 'file-text' },
  { label: 'Mi perfil', href: '/client/profile', icon: 'user' },
];

interface WorkshopResponse {
  id: string;
  proposedDate: string;
  proposedTime?: string;
  comment?: string;
  estimatedPrice?: string;
  declined?: boolean;
  declineReason?: string;
  workshop: {
    name: string;
    city?: string;
    averageRating?: number;
  };
}

interface DiagnosticPhoto {
  id: string;
  url: string;
  type: 'PHOTO' | 'VIDEO';
}

interface DiagnosticDetail {
  id: string;
  description: string;
  status: 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED';
  serviceCategories?: string[];
  serviceCategory?: string;
  availabilityText?: string;
  preferredDate?: string;
  clientArrived?: boolean;
  vehicle: { brand: string; model: string; year: number; plate: string };
  createdAt: string;
  photos?: DiagnosticPhoto[];
  workshopResponses?: WorkshopResponse[];
  diagnosis?: {
    findings: string;
    recommendation: string;
    parts?: { name: string; quantity: number }[];
    estimatedHours?: number;
    services?: { name: string }[];
  };
}

function categoriesOf(detail: DiagnosticDetail): string[] {
  if (detail.serviceCategories && detail.serviceCategories.length > 0) return detail.serviceCategories;
  return detail.serviceCategory ? [detail.serviceCategory] : [];
}

function formatCurrency(value: string | number) {
  const n = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(n)) return String(value);
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(n);
}

const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  COOLING_SYSTEM: 'Sistema de enfriamiento',
  BRAKES: 'Frenos',
  SUSPENSION: 'Suspension',
  ELECTRICAL: 'Electrico',
  ENGINE: 'Motor',
  TIRES: 'Llantas',
  BATTERY: 'Bateria',
  OIL_CHANGE: 'Cambio de aceite',
  TECH_INSPECTION: 'Tecnomecanica',
  BODYWORK: 'Carroceria',
  OTHER: 'Otro',
};

export function ClientDiagnosticDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<DiagnosticDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState('');
  const [actionError, setActionError] = useState('');

  const fetchDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get<DiagnosticDetail>(`/diagnostics/${id}`);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la solicitud');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  async function handleSelectWorkshop(responseId: string) {
    if (!id) return;
    setActionLoading(responseId);
    setActionError('');
    try {
      await api.post(`/diagnostics/${id}/select-workshop`, { workshopResponseId: responseId });
      await fetchDetail();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al seleccionar taller');
    } finally {
      setActionLoading('');
    }
  }

  async function handleConfirmArrival() {
    if (!id) return;
    setActionLoading('arrive');
    setActionError('');
    try {
      await api.patch(`/diagnostics/${id}/arrive`);
      await fetchDetail();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al confirmar llegada');
    } finally {
      setActionLoading('');
    }
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  function formatProposedDate(iso: string) {
    return new Date(iso).toLocaleDateString('es-CO', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }

  return (
    
      <DashboardLayout roleName="Cliente" navItems={clientNav}>
        <div className="mb-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/client')}>
            &larr; Volver al panel
          </Button>
        </div>

        {loading && (
          <div className="space-y-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {error && (
          <Card>
            <div className="text-center py-8 text-red-600 text-sm">{error}</div>
          </Card>
        )}

        {!loading && !error && detail && (
          <div className="space-y-4">
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h1 className="text-xl font-bold text-text-primary">Solicitud de diagnostico</h1>
                <StatusBadge status={detail.status} />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-text-secondary mb-1">Vehiculo</p>
                  <p className="text-sm font-medium text-text-primary">
                    {detail.vehicle.brand} {detail.vehicle.model} {detail.vehicle.year}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary mb-1">Placa</p>
                  <p className="text-sm font-medium text-text-primary font-mono">{detail.vehicle.plate}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-text-secondary mb-1">Descripcion del problema</p>
                  <p className="text-sm text-text-primary">{detail.description}</p>
                </div>
                {categoriesOf(detail).length > 0 && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-text-secondary mb-1">Categorias</p>
                    <div className="flex flex-wrap gap-1.5">
                      {categoriesOf(detail).map((cat) => (
                        <span key={cat} className="inline-flex items-center h-6 px-2.5 rounded-full text-xs font-medium bg-brand-orange/10 text-brand-orange">
                          {SERVICE_CATEGORY_LABELS[cat] || cat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {detail.preferredDate && (
                  <div>
                    <p className="text-xs text-text-secondary mb-1">Fecha preferida</p>
                    <p className="text-sm text-text-primary">{formatDate(detail.preferredDate)}</p>
                  </div>
                )}
                {detail.availabilityText && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-text-secondary mb-1">Disponibilidad</p>
                    <p className="text-sm text-text-primary">{detail.availabilityText}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-text-secondary mb-1">Fecha de solicitud</p>
                  <p className="text-sm text-text-primary">{formatDate(detail.createdAt)}</p>
                </div>
              </div>
            </Card>

            {/* Photos / video adjuntos a la solicitud */}
            {detail.photos && detail.photos.length > 0 && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-3">Fotos y video</h2>
                <div className="flex flex-wrap gap-2">
                  {detail.photos.map((p) =>
                    p.type === 'VIDEO' ? (
                      <video key={p.id} src={p.url} controls className="w-48 h-32 rounded-btn bg-black object-cover" />
                    ) : (
                      <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
                        <img src={p.url} alt="Adjunto de la solicitud" className="w-24 h-24 rounded-btn object-cover border border-surface-border" />
                      </a>
                    ),
                  )}
                </div>
              </Card>
            )}

            {actionError && (
              <Card>
                <div className="text-center py-3 text-red-600 text-sm">{actionError}</div>
              </Card>
            )}

            {/* Workshop responses for PENDING diagnostics (se excluyen los rechazos: no son elegibles) */}
            {detail.status === 'PENDING' && detail.workshopResponses && detail.workshopResponses.filter((r) => !r.declined).length > 0 && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-4">Propuestas de talleres</h2>
                <AnimatedList className="space-y-3">
                  {detail.workshopResponses.filter((r) => !r.declined).map((response) => (
                    <AnimatedListItem key={response.id}>
                      <div className="border border-surface-border rounded-card p-4 hover:border-brand-orange/30 transition-colors">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-text-primary">
                                {response.workshop.name}
                              </span>
                              {response.workshop.city && (
                                <span className="text-xs text-text-secondary">
                                  {response.workshop.city}
                                </span>
                              )}
                            </div>
                            {response.workshop.averageRating != null && (
                              <div className="flex items-center gap-2">
                                <StarRating value={Math.round(response.workshop.averageRating)} size="sm" readonly />
                                <span className="text-xs text-text-secondary">
                                  {response.workshop.averageRating.toFixed(1)}
                                </span>
                              </div>
                            )}
                            {response.estimatedPrice != null && (
                              <div>
                                <p className="text-xs text-text-secondary">Precio estimado</p>
                                <p className="text-sm font-semibold text-brand-orange">{formatCurrency(response.estimatedPrice)}</p>
                              </div>
                            )}
                            <div>
                              <p className="text-xs text-text-secondary">Fecha propuesta</p>
                              <p className="text-sm text-text-primary">{formatProposedDate(response.proposedDate)}</p>
                            </div>
                            {response.proposedTime && (
                              <div>
                                <p className="text-xs text-text-secondary">Franja horaria</p>
                                <p className="text-sm text-text-primary">{response.proposedTime}</p>
                              </div>
                            )}
                            {response.comment && (
                              <div>
                                <p className="text-xs text-text-secondary">Comentario</p>
                                <p className="text-sm text-text-primary">{response.comment}</p>
                              </div>
                            )}
                          </div>
                          <Button
                            size="sm"
                            loading={actionLoading === response.id}
                            disabled={!!actionLoading}
                            onClick={() => handleSelectWorkshop(response.id)}
                          >
                            Elegir este taller
                          </Button>
                        </div>
                      </div>
                    </AnimatedListItem>
                  ))}
                </AnimatedList>
              </Card>
            )}

            {detail.status === 'PENDING' && (!detail.workshopResponses || detail.workshopResponses.filter((r) => !r.declined).length === 0) && (
              <Card>
                <EmptyState
                  icon="inbox"
                  title="Sin propuestas aun"
                  description="Los talleres revisaran tu solicitud y te enviaran propuestas de fecha. Te notificaremos cuando haya novedades."
                />
              </Card>
            )}

            {/* Confirm arrival for TAKEN diagnostics */}
            {detail.status === 'TAKEN' && !detail.clientArrived && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-3">Confirmar llegada</h2>
                <p className="text-sm text-text-secondary mb-4">
                  Cuando llegues al taller, confirma tu llegada para que puedan iniciar el diagnostico.
                </p>
                <Button
                  onClick={handleConfirmArrival}
                  loading={actionLoading === 'arrive'}
                >
                  Confirmar llegada al taller
                </Button>
              </Card>
            )}

            {detail.status === 'TAKEN' && detail.clientArrived && (
              <Card>
                <div className="flex items-center gap-2 py-2">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-100">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                  <span className="text-sm font-medium text-green-700">Llegada confirmada</span>
                </div>
              </Card>
            )}

            {/* Diagnosis results */}
            {detail.status === 'DIAGNOSED' && detail.diagnosis && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-3">Diagnostico</h2>
                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-text-secondary mb-1">Hallazgos</p>
                    <p className="text-sm text-text-primary whitespace-pre-wrap">{detail.diagnosis.findings}</p>
                  </div>
                  <div>
                    <p className="text-xs text-text-secondary mb-1">Recomendacion</p>
                    <p className="text-sm text-text-primary whitespace-pre-wrap">{detail.diagnosis.recommendation}</p>
                  </div>
                  {detail.diagnosis.estimatedHours != null && (
                    <div>
                      <p className="text-xs text-text-secondary mb-1">Horas estimadas</p>
                      <p className="text-sm text-text-primary">{detail.diagnosis.estimatedHours}</p>
                    </div>
                  )}
                  {detail.diagnosis.services && detail.diagnosis.services.length > 0 && (
                    <div>
                      <p className="text-xs text-text-secondary mb-2">Servicios</p>
                      <ul className="list-disc list-inside text-sm text-text-primary space-y-0.5">
                        {detail.diagnosis.services.map((s, i) => <li key={i}>{s.name}</li>)}
                      </ul>
                    </div>
                  )}
                  {detail.diagnosis.parts && detail.diagnosis.parts.length > 0 && (
                    <div>
                      <p className="text-xs text-text-secondary mb-2">Repuestos necesarios</p>
                      <div className="border border-surface-border rounded-btn overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-surface-muted/50 border-b border-surface-border">
                              <th className="text-left px-3 py-2 font-medium text-text-secondary">Repuesto</th>
                              <th className="text-right px-3 py-2 font-medium text-text-secondary">Cantidad</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.diagnosis.parts.map((part, i) => (
                              <tr key={i} className="border-b border-surface-border last:border-b-0">
                                <td className="px-3 py-2 text-text-primary">{part.name}</td>
                                <td className="px-3 py-2 text-text-primary text-right">{part.quantity}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {detail.status === 'EXPIRED' && (
              <Card>
                <div className="text-center py-4 text-text-secondary text-sm">
                  Esta solicitud ha expirado y ya no puede ser atendida.
                </div>
              </Card>
            )}
          </div>
        )}
      </DashboardLayout>
    
  );
}
