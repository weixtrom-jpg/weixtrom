import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/layouts';
import { Card, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { workshopNav } from '@/constants/workshop-nav';

interface SupplierResponse {
  id: string;
  supplier: { id: string; name: string };
  price: number | string;
  deliveryDays?: number;
}

interface SupplierRequest {
  id: string;
  partName: string;
  quantity: number;
  status: string;
  createdAt: string;
  expiresAt: string;
  responses: SupplierResponse[];
}

interface PaginatedResponse {
  data: SupplierRequest[];
  total: number;
  page: number;
  totalPages: number;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatPrice(value: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(value);
}

function findBestPrice(responses: SupplierResponse[]): string | null {
  if (responses.length < 2) return null;
  let minId = responses[0].id;
  let minPrice = Number(responses[0].price);
  for (const r of responses) {
    const p = Number(r.price);
    if (p < minPrice) {
      minPrice = p;
      minId = r.id;
    }
  }
  return minId;
}

export function WorkshopSupplierRequestsPage() {
  const [requests, setRequests] = useState<SupplierRequest[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<PaginatedResponse>('/supplier-quotes/requests', { page: String(page), limit: '10' });
      setRequests(res.data || []);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar solicitudes');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  return (
    <DashboardLayout roleName="Admin. Taller" navItems={workshopNav}>
      <h1 className="text-[24px] font-bold tracking-tight text-text-primary mb-4">Solicitudes a proveedores</h1>

      {error && (
        <Card className="mb-4">
          <div className="text-center py-4 text-red-600 text-sm">{error}</div>
        </Card>
      )}

      {loading ? (
        <Card>
          <div className="animate-pulse space-y-3 p-4">
            <div className="h-4 bg-surface-border rounded w-1/3" />
            <div className="h-4 bg-surface-border rounded w-full" />
            <div className="h-4 bg-surface-border rounded w-2/3" />
          </div>
        </Card>
      ) : requests.length === 0 ? (
        <Card>
          <div className="text-center py-12 text-text-secondary text-sm">
            No has enviado solicitudes a proveedores. Puedes crear una desde el detalle de cualquier cotizacion.
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const isExpanded = expandedId === req.id;
            const bestPriceId = findBestPrice(req.responses);
            return (
              <div
                key={req.id}
                className="bg-white border border-surface-border rounded-card shadow-[0_1px_3px_rgba(17,24,39,0.04)]"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : req.id)}
                  className="w-full text-left px-5 py-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-mono font-semibold text-brand-navy text-sm">{req.id.slice(0, 8)}</span>
                      <span className="font-mono text-xs text-text-secondary">{formatDate(req.createdAt)}</span>
                    </div>
                    <p className="font-semibold text-text-primary mt-1">{req.partName}</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <span className="inline-flex items-center border border-surface-border rounded-full text-[12px] text-text-secondary px-2.5 py-0.5">
                        Cant: {req.quantity}
                      </span>
                      <span className="inline-flex items-center border border-surface-border rounded-full text-[12px] text-text-secondary px-2.5 py-0.5">
                        Expira: {formatDate(req.expiresAt)}
                      </span>
                      <span className="inline-flex items-center border border-surface-border rounded-full text-[12px] text-text-secondary px-2.5 py-0.5">
                        {req.responses.length} respuesta{req.responses.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <StatusBadge status={req.status as 'PENDING' | 'SENT' | 'APPROVED' | 'EXPIRED'} />
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`text-text-secondary transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-4 border-t border-surface-border pt-3">
                    {req.responses.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Respuestas de proveedores</p>
                        {req.responses.map((r) => (
                          <div key={r.id} className="flex items-center justify-between bg-[#FAFBFC] rounded-lg px-4 py-3">
                            <span className="text-sm font-medium text-text-primary">{r.supplier.name}</span>
                            <div className="flex items-center gap-3">
                              {r.deliveryDays != null && (
                                <span className="text-xs text-text-secondary">{r.deliveryDays} dias</span>
                              )}
                              <span className="font-mono font-semibold text-sm text-text-primary">{formatPrice(Number(r.price))}</span>
                              {bestPriceId === r.id && (
                                <span className="bg-[#E7F6EC] text-[#15803D] text-[11px] font-semibold rounded-full h-5 px-2 inline-flex items-center">
                                  Mejor precio
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-text-secondary py-2">Esperando respuestas de los proveedores...</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="w-9 h-9 rounded-btn font-mono text-sm flex items-center justify-center disabled:opacity-40 hover:bg-surface-muted transition-colors"
              >
                &lsaquo;
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-9 h-9 rounded-btn font-mono text-sm flex items-center justify-center transition-colors ${
                    page === p
                      ? 'bg-brand-navy text-white'
                      : 'hover:bg-surface-muted text-text-primary'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="w-9 h-9 rounded-btn font-mono text-sm flex items-center justify-center disabled:opacity-40 hover:bg-surface-muted transition-colors"
              >
                &rsaquo;
              </button>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
