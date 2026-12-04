import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/layouts';
import { Card, Badge, Button, Input } from '@/components/ui';
import { api } from '@/lib/api';

const supplierNav = [
  { label: 'Panel', href: '/supplier', icon: 'home' },
  { label: 'Catalogo', href: '/supplier/products', icon: 'package' },
  { label: 'Cotizaciones', href: '/supplier/quotes', icon: 'file-text' },
];

type QuoteStatus = 'PENDING' | 'PARTIALLY_RESPONDED' | 'FULLY_RESPONDED' | 'EXPIRED';
// Removed Availability type - respond DTO only needs price + optional deliveryDays

interface SupplierQuote {
  id: string;
  workshop?: { id: string; name: string };
  partName: string;
  quantity: number;
  status: QuoteStatus;
  expiresAt: string;
  createdAt: string;
  responses?: {
    id: string;
    price: number | string;
    supplier: { id: string; name: string };
    deliveryDays?: number;
  }[];
}

interface PaginatedResponse {
  data: SupplierQuote[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface RespondFormData {
  price: string;
  deliveryDays: string;
}

const EMPTY_RESPOND: RespondFormData = { price: '', deliveryDays: '' };

const STATUS_BADGE: Record<QuoteStatus, { label: string; variant: 'warning' | 'info' | 'success' | 'default' }> = {
  PENDING: { label: 'Pendiente', variant: 'warning' },
  PARTIALLY_RESPONDED: { label: 'Parcial', variant: 'info' },
  FULLY_RESPONDED: { label: 'Respondida', variant: 'success' },
  EXPIRED: { label: 'Expirada', variant: 'default' },
};

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'PENDING', label: 'Pendientes' },
  { value: 'PARTIALLY_RESPONDED', label: 'Parciales' },
  { value: 'FULLY_RESPONDED', label: 'Respondidas' },
  { value: 'EXPIRED', label: 'Expiradas' },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatPrice(value: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(value);
}

export function SupplierQuotesPage() {
  const [quotes, setQuotes] = useState<SupplierQuote[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Respond modal
  const [respondQuote, setRespondQuote] = useState<SupplierQuote | null>(null);
  const [respondForm, setRespondForm] = useState<RespondFormData>(EMPTY_RESPOND);
  const [respondErrors, setRespondErrors] = useState<Partial<Record<keyof RespondFormData, string>>>({});
  const [responding, setResponding] = useState(false);
  const [myProducts, setMyProducts] = useState<{ id: string; name: string; price: number | string; stock: number }[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');

  const fetchQuotes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (statusFilter) params.status = statusFilter;

      const res = await api.get<PaginatedResponse>('/supplier-quotes/requests', params);
      setQuotes(res.data);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar solicitudes');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchQuotes();
  }, [fetchQuotes]);

  function handleFilterChange(value: string) {
    setStatusFilter(value);
    setPage(1);
  }

  async function openRespondModal(quote: SupplierQuote) {
    setRespondQuote(quote);
    setRespondForm(EMPTY_RESPOND);
    setRespondErrors({});
    setSelectedProductId('');
    try {
      const res = await api.get<{ data: { id: string; name: string; price: number | string; stock: number }[] }>('/products', { limit: '50', status: 'ACTIVE' });
      setMyProducts(res.data || []);
    } catch {
      setMyProducts([]);
    }
  }

  function closeRespondModal() {
    setRespondQuote(null);
    setRespondForm(EMPTY_RESPOND);
    setRespondErrors({});
  }

  function validateRespond(): boolean {
    const errors: Partial<Record<keyof RespondFormData, string>> = {};
    const price = parseFloat(respondForm.price);
    if (isNaN(price) || price <= 0) {
      errors.price = 'Precio invalido (debe ser > 0)';
    }
    setRespondErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleRespond() {
    if (!respondQuote || !validateRespond()) return;
    setResponding(true);
    setError('');
    try {
      const body: { price: string; deliveryDays?: number; productId?: string } = {
        price: parseFloat(respondForm.price).toFixed(2),
      };
      const days = parseInt(respondForm.deliveryDays, 10);
      if (!isNaN(days) && days > 0) {
        body.deliveryDays = days;
      }
      if (selectedProductId) {
        body.productId = selectedProductId;
      }

      await api.post(`/supplier-quotes/requests/${respondQuote.id}/respond`, body);
      closeRespondModal();
      fetchQuotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al responder solicitud');
    } finally {
      setResponding(false);
    }
  }

  function truncate(text: string, max: number) {
    return text.length > max ? text.slice(0, max) + '...' : text;
  }

  return (
    
    <DashboardLayout roleName="Admin. Proveedor" navItems={supplierNav}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h1 className="text-xl font-bold text-text-primary">Solicitudes de cotizacion</h1>
        <select
          value={statusFilter}
          onChange={(e) => handleFilterChange(e.target.value)}
          className="px-3 py-2 min-h-[44px] rounded-btn border border-surface-border text-text-primary text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-orange/50"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {error && (
        <Card className="mb-4">
          <div className="text-center py-4 text-red-600 text-sm">{error}</div>
        </Card>
      )}

      <Card padding="none">
        {loading ? (
          <div className="animate-pulse space-y-3 p-4">
            <div className="h-4 bg-surface-border rounded w-1/3" />
            <div className="h-4 bg-surface-border rounded w-full" />
            <div className="h-4 bg-surface-border rounded w-2/3" />
          </div>
        ) : quotes.length === 0 ? (
          <div className="text-center py-12 text-text-secondary text-sm">
            No hay solicitudes{statusFilter ? ` con estado "${STATUS_BADGE[statusFilter as QuoteStatus]?.label}"` : ''}.
            Cuando un taller solicite cotizacion, aparecera aqui.
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Taller</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Repuesto</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Estado</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Fecha</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Expira</th>
                    <th className="text-right px-4 py-3 font-medium text-text-secondary">Accion</th>
                  </tr>
                </thead>
                <tbody>
                  {quotes.map((q) => {
                    const badge = STATUS_BADGE[q.status];
                    return (
                      <tr key={q.id} className="border-b border-surface-border last:border-b-0 hover:bg-surface-muted/30 transition-colors">
                        <td className="px-4 py-3 text-text-primary font-medium">{q.workshop?.name || 'Taller'}</td>
                        <td className="px-4 py-3 text-text-secondary">{truncate(q.partName || '', 50)}</td>
                        <td className="px-4 py-3"><Badge variant={badge.variant}>{badge.label}</Badge></td>
                        <td className="px-4 py-3 text-text-secondary text-xs">{formatDate(q.createdAt)}</td>
                        <td className="px-4 py-3 text-text-secondary text-xs">{formatDate(q.expiresAt)}</td>
                        <td className="px-4 py-3 text-right">
                          {q.status === 'PENDING' && (!q.responses || q.responses.length === 0) ? (
                            <Button size="sm" onClick={() => openRespondModal(q)}>Responder</Button>
                          ) : q.responses && q.responses.length > 0 ? (
                            <span className="text-xs text-text-secondary">
                              {formatPrice(Number(q.responses[0].price))}
                            </span>
                          ) : (
                            <span className="text-xs text-text-secondary">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-surface-border">
              {quotes.map((q) => {
                const badge = STATUS_BADGE[q.status];
                return (
                  <div key={q.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-text-primary">{q.workshop?.name || 'Taller'}</p>
                        <p className="text-xs text-text-secondary">{truncate(q.partName || '', 60)}</p>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs text-text-secondary">
                      <span>{formatDate(q.createdAt)}</span>
                      <span>Expira: {formatDate(q.expiresAt)}</span>
                    </div>
                    {q.status === 'PENDING' && (!q.responses || q.responses.length === 0) ? (
                      <Button size="sm" onClick={() => openRespondModal(q)} className="w-full">Responder</Button>
                    ) : q.responses && q.responses.length > 0 ? (
                      <div className="text-sm text-text-secondary">
                        Respuesta: {formatPrice(Number(q.responses[0].price))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-surface-border">
                <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
                <span className="text-sm text-text-secondary">Pagina {page} de {totalPages}</span>
                <Button variant="ghost" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Siguiente</Button>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Respond modal */}
      {respondQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/40" onClick={() => !responding && closeRespondModal()} />
          <div className="relative bg-white rounded-card border border-surface-border shadow-lg w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-bold text-text-primary">Responder cotizacion</h2>
            <div className="text-sm text-text-secondary space-y-1">
              <p><span className="font-medium text-text-primary">Taller:</span> {respondQuote.workshop?.name || 'Taller'}</p>
              <p><span className="font-medium text-text-primary">Repuesto:</span> {respondQuote.partName}</p>
              <p><span className="font-medium text-text-primary">Cantidad:</span> {respondQuote.quantity}</p>
            </div>
            {myProducts.length > 0 && (
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-primary">Seleccionar de mi catalogo</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setSelectedProductId(pid);
                    if (pid) {
                      const prod = myProducts.find((p) => p.id === pid);
                      if (prod) setRespondForm((prev) => ({ ...prev, price: String(Number(prod.price)) }));
                    }
                  }}
                  className="w-full px-3 py-2 min-h-[44px] rounded-btn border border-surface-border text-text-primary text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-orange/50"
                >
                  <option value="">-- Precio manual --</option>
                  {myProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatPrice(Number(p.price))} (stock: {p.stock})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <Input
              label="Precio (COP)"
              type="number"
              step="0.01"
              min="0"
              value={respondForm.price}
              error={respondErrors.price}
              onChange={(e) => {
                setRespondForm((prev) => ({ ...prev, price: e.target.value }));
                if (respondErrors.price) setRespondErrors((prev) => ({ ...prev, price: undefined }));
              }}
              placeholder="Ej: 150000"
            />
            <Input
              label="Dias de entrega (opcional)"
              type="number"
              min="1"
              step="1"
              value={respondForm.deliveryDays}
              onChange={(e) => setRespondForm((prev) => ({ ...prev, deliveryDays: e.target.value }))}
              placeholder="Ej: 3"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={closeRespondModal} disabled={responding}>Cancelar</Button>
              <Button size="sm" loading={responding} onClick={handleRespond}>Enviar respuesta</Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
    
  );
}
