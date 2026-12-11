import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/layouts';
import { Card, Badge, Button } from '@/components/ui';
import { api } from '@/lib/api';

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

type DiagnosticStatus = 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED';

const STATUS_OPTIONS: { value: '' | DiagnosticStatus; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'PENDING', label: 'Pendientes' },
  { value: 'TAKEN', label: 'Tomadas' },
  { value: 'DIAGNOSED', label: 'Diagnosticadas' },
  { value: 'EXPIRED', label: 'Expiradas' },
];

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
  OTHER: 'Diagnostico general',
};

interface DiagnosticListItem {
  id: string;
  description: string;
  status: DiagnosticStatus;
  serviceCategories?: string[];
  serviceCategory?: string;
  vehicle: { brand: string; model: string; year: number; plate: string };
  createdAt: string;
  workshopResponses?: { id: string; declined?: boolean }[];
}

interface WorkshopResponseDetail {
  id: string;
  workshop: { id: string; name: string; city?: string };
  proposedDate?: string;
  proposedTime?: string;
  comment?: string;
  estimatedPrice?: string;
  declined?: boolean;
  declineReason?: string;
  isSelected?: boolean;
  createdAt: string;
}

interface DiagnosticPhoto {
  id: string;
  url: string;
  type: 'PHOTO' | 'VIDEO';
}

interface DiagnosticDetail extends DiagnosticListItem {
  availabilityText?: string;
  preferredDate?: string;
  photos?: DiagnosticPhoto[];
  workshopResponses?: WorkshopResponseDetail[];
  diagnosis?: {
    findings: string;
    recommendation?: string;
    estimatedHours?: number;
    parts?: { name: string; quantity: number }[];
    services?: { name: string }[];
  };
}

interface PaginatedResponse {
  data: DiagnosticListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const STATUS_BADGE_VARIANT: Record<DiagnosticStatus, 'warning' | 'info' | 'success' | 'default'> = {
  PENDING: 'warning',
  TAKEN: 'info',
  DIAGNOSED: 'success',
  EXPIRED: 'default',
};

function categoriesOf(item: DiagnosticListItem): string[] {
  if (item.serviceCategories && item.serviceCategories.length > 0) return item.serviceCategories;
  return item.serviceCategory ? [item.serviceCategory] : [];
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatCurrency(value: string | number) {
  const n = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(n)) return value as string;
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(n);
}

export function AdminDiagnosticsPage() {
  const [requests, setRequests] = useState<DiagnosticListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'' | DiagnosticStatus>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState<DiagnosticDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (statusFilter) params.status = statusFilter;
      const res = await api.get<PaginatedResponse>('/diagnostics', params);
      setRequests(res.data);
      setTotalPages(res.totalPages);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar solicitudes de diagnostico');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  async function openDetail(id: string) {
    setDetailLoading(true);
    setDetailError('');
    setDetail(null);
    try {
      const res = await api.get<DiagnosticDetail>(`/diagnostics/${id}`);
      setDetail(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Error al cargar el detalle de la solicitud');
    } finally {
      setDetailLoading(false);
    }
  }

  function handleFilterChange(value: '' | DiagnosticStatus) {
    setStatusFilter(value);
    setPage(1);
  }

  function truncate(text: string, max: number) {
    return text.length > max ? text.slice(0, max) + '...' : text;
  }

  const selectClasses = 'h-[34px] px-4 rounded-full border text-[13px] font-semibold transition-all';

  return (
    <DashboardLayout roleName="Super Admin" navItems={adminNav}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h1 className="text-xl font-bold text-text-primary">Solicitudes de diagnostico</h1>
        <div className="flex flex-wrap gap-2">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => handleFilterChange(opt.value)}
              className={`${selectClasses} ${
                statusFilter === opt.value
                  ? 'bg-brand-navy text-white border-brand-navy'
                  : 'bg-white text-text-primary border-surface-border hover:bg-surface-muted'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <Card className="mb-4">
          <div className="text-center py-4 text-red-600 text-sm">{error}</div>
        </Card>
      )}

      {/* Detail modal */}
      {(detail || detailLoading || detailError) && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-2xl max-h-[85vh] overflow-y-auto">
            {detailLoading && (
              <div className="animate-pulse space-y-3 py-4">
                <div className="h-4 bg-surface-border rounded w-1/3" />
                <div className="h-4 bg-surface-border rounded w-full" />
                <div className="h-4 bg-surface-border rounded w-2/3" />
              </div>
            )}

            {detailError && (
              <div className="text-center py-6 text-red-600 text-sm">{detailError}</div>
            )}

            {detail && !detailLoading && (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-text-primary">Solicitud de diagnostico</h3>
                    <p className="text-xs text-text-secondary font-mono mt-0.5">#{detail.id.slice(0, 8)}</p>
                  </div>
                  <Badge variant={STATUS_BADGE_VARIANT[detail.status]}>{detail.status}</Badge>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-text-secondary mb-0.5">Vehiculo</p>
                    <p className="text-text-primary font-medium">
                      {detail.vehicle.brand} {detail.vehicle.model} {detail.vehicle.year}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-text-secondary mb-0.5">Placa</p>
                    <p className="text-text-primary font-mono">{detail.vehicle.plate}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-text-secondary mb-0.5">Descripcion</p>
                    <p className="text-text-primary">{detail.description}</p>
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
                  <div>
                    <p className="text-xs text-text-secondary mb-0.5">Creada</p>
                    <p className="text-text-primary">{formatDateTime(detail.createdAt)}</p>
                  </div>
                </div>

                {/* Photos/video */}
                {detail.photos && detail.photos.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Adjuntos</p>
                    <div className="flex flex-wrap gap-2">
                      {detail.photos.map((p) =>
                        p.type === 'VIDEO' ? (
                          <video key={p.id} src={p.url} controls className="w-40 h-28 rounded-btn bg-black object-cover" />
                        ) : (
                          <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
                            <img src={p.url} alt="Adjunto de la solicitud" className="w-20 h-20 rounded-btn object-cover border border-surface-border" />
                          </a>
                        ),
                      )}
                    </div>
                  </div>
                )}

                {/* Workshop responses */}
                <div>
                  <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">
                    Respuestas de talleres ({detail.workshopResponses?.length ?? 0})
                  </p>
                  {!detail.workshopResponses || detail.workshopResponses.length === 0 ? (
                    <p className="text-sm text-text-secondary">Ningun taller ha respondido todavia.</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.workshopResponses.map((wr) => (
                        <div
                          key={wr.id}
                          className={`border rounded-btn p-3 text-sm ${
                            wr.declined ? 'border-red-200 bg-red-50' : 'border-surface-border'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-medium text-text-primary">{wr.workshop.name}</span>
                            {wr.declined ? (
                              <Badge variant="danger">Rechazada</Badge>
                            ) : wr.isSelected ? (
                              <Badge variant="success">Seleccionado por el cliente</Badge>
                            ) : (
                              <Badge variant="info">Propuesta enviada</Badge>
                            )}
                          </div>
                          {wr.declined ? (
                            <p className="text-text-secondary mt-1.5">
                              <span className="font-medium text-red-700">Motivo del rechazo:</span> {wr.declineReason}
                            </p>
                          ) : (
                            <div className="mt-1.5 space-y-0.5 text-text-secondary">
                              {wr.estimatedPrice != null && (
                                <p>
                                  <span className="font-medium text-text-primary">{formatCurrency(wr.estimatedPrice)}</span>
                                </p>
                              )}
                              {wr.proposedDate && <p>Fecha propuesta: {formatDateTime(wr.proposedDate)}</p>}
                              {wr.proposedTime && <p>Franja: {wr.proposedTime}</p>}
                              {wr.comment && <p>Comentario: {wr.comment}</p>}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {detail.diagnosis && (
                  <div>
                    <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Diagnostico</p>
                    <div className="border border-surface-border rounded-btn p-3 text-sm space-y-1.5">
                      <p className="text-text-primary">{detail.diagnosis.findings}</p>
                      {detail.diagnosis.recommendation && (
                        <p className="text-text-secondary">Recomendacion: {detail.diagnosis.recommendation}</p>
                      )}
                      {detail.diagnosis.estimatedHours != null && (
                        <p className="text-text-secondary">Horas estimadas: {detail.diagnosis.estimatedHours}</p>
                      )}
                      {detail.diagnosis.services && detail.diagnosis.services.length > 0 && (
                        <p className="text-text-secondary">
                          Servicios: {detail.diagnosis.services.map((s) => s.name).join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end mt-5">
              <Button variant="ghost" size="sm" onClick={() => { setDetail(null); setDetailError(''); }}>
                Cerrar
              </Button>
            </div>
          </Card>
        </div>
      )}

      <Card padding="none">
        {loading ? (
          <div className="animate-pulse space-y-3 p-4">
            <div className="h-4 bg-surface-border rounded w-1/3" />
            <div className="h-4 bg-surface-border rounded w-full" />
            <div className="h-4 bg-surface-border rounded w-2/3" />
          </div>
        ) : requests.length === 0 ? (
          <div className="text-center py-12 text-text-secondary text-sm">
            No hay solicitudes de diagnostico{statusFilter ? ' con este filtro' : ''}.
          </div>
        ) : (
          <>
            <div className="px-4 py-2 text-xs text-text-secondary border-b border-surface-border">
              {total} solicitud{total !== 1 ? 'es' : ''} encontrada{total !== 1 ? 's' : ''}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Vehiculo</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Descripcion</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Respuestas</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Estado</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Fecha</th>
                    <th className="text-right px-4 py-3 font-medium text-text-secondary"></th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((req) => {
                    const declinedCount = req.workshopResponses?.filter((r) => r.declined).length ?? 0;
                    return (
                      <tr key={req.id} className="border-b border-surface-border last:border-b-0 hover:bg-surface-muted/30 transition-colors">
                        <td className="px-4 py-3 text-text-primary font-medium">
                          {req.vehicle.brand} {req.vehicle.model} {req.vehicle.year}
                          <div className="text-text-secondary text-xs font-mono">{req.vehicle.plate}</div>
                        </td>
                        <td className="px-4 py-3 text-text-secondary">{truncate(req.description, 50)}</td>
                        <td className="px-4 py-3 text-text-secondary text-xs">
                          {req.workshopResponses?.length ?? 0} total
                          {declinedCount > 0 && <span className="text-red-600"> ({declinedCount} rechazo{declinedCount !== 1 ? 's' : ''})</span>}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={STATUS_BADGE_VARIANT[req.status]}>{req.status}</Badge>
                        </td>
                        <td className="px-4 py-3 text-text-secondary text-xs">{formatDateTime(req.createdAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="ghost" size="sm" onClick={() => openDetail(req.id)}>
                            Ver detalle
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-surface-border">
              {requests.map((req) => {
                const declinedCount = req.workshopResponses?.filter((r) => r.declined).length ?? 0;
                return (
                  <div key={req.id} className="p-4 space-y-2" onClick={() => openDetail(req.id)}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-text-primary">
                          {req.vehicle.brand} {req.vehicle.model} {req.vehicle.year}
                        </p>
                        <p className="text-xs text-text-secondary font-mono">{req.vehicle.plate}</p>
                      </div>
                      <Badge variant={STATUS_BADGE_VARIANT[req.status]}>{req.status}</Badge>
                    </div>
                    <p className="text-sm text-text-secondary">{truncate(req.description, 60)}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-text-secondary">
                        {req.workshopResponses?.length ?? 0} respuesta{(req.workshopResponses?.length ?? 0) !== 1 ? 's' : ''}
                        {declinedCount > 0 && <span className="text-red-600"> ({declinedCount} rechazo{declinedCount !== 1 ? 's' : ''})</span>}
                      </span>
                      <span className="text-xs font-mono text-text-secondary">{formatDateTime(req.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-surface-border">
                <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Anterior
                </Button>
                <span className="text-sm text-text-secondary">Pagina {page} de {totalPages}</span>
                <Button variant="ghost" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Siguiente
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </DashboardLayout>
  );
}
