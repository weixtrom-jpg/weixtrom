import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, StatusBadge, SkeletonCard } from '@/components/ui';
import { api } from '@/lib/api';
import { workshopNav } from '@/constants/workshop-nav';

type WorkOrderStatus = 'CREATED' | 'ASSIGNED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

interface WorkOrderSummary {
  id: string;
  status: WorkOrderStatus;
  vehicle: { brand: string; model: string; plate: string };
  client?: { firstName: string; lastName: string };
  technician?: { firstName: string; lastName: string };
  createdAt: string;
}

interface PaginatedResponse {
  data: WorkOrderSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'CREATED', label: 'Creadas' },
  { value: 'ASSIGNED', label: 'Asignadas' },
  { value: 'IN_PROGRESS', label: 'En Progreso' },
  { value: 'PAUSED', label: 'Pausadas' },
  { value: 'COMPLETED', label: 'Completadas' },
  { value: 'CANCELLED', label: 'Canceladas' },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function WorkshopOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<WorkOrderSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (statusFilter) params.status = statusFilter;

      const res = await api.get<PaginatedResponse>('/work-orders', params);
      setOrders(res.data);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar ordenes');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  function handleFilterChange(value: string) {
    setStatusFilter(value);
    setPage(1);
  }

  function getPageNumbers(current: number, total: number): (number | '...')[] {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages: (number | '...')[] = [1];
    if (current > 3) pages.push('...');
    for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
      pages.push(i);
    }
    if (current < total - 2) pages.push('...');
    pages.push(total);
    return pages;
  }

  return (
    <DashboardLayout roleName="Admin. Taller" navItems={workshopNav}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h1 className="text-[24px] font-bold tracking-tight text-text-primary">Ordenes de trabajo</h1>
        <div className="flex flex-wrap gap-2">
          {STATUS_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => handleFilterChange(opt.value)}
              className={`h-[34px] px-4 rounded-full border text-[13px] font-semibold transition-all ${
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

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <SkeletonCard key={i} />)}
        </div>
      ) : orders.length === 0 ? (
        <Card>
          <div className="text-center py-12 text-text-secondary text-sm">
            No hay ordenes de trabajo{statusFilter ? ' con este filtro' : ''}. Las ordenes se crean a partir de cotizaciones aprobadas.
          </div>
        </Card>
      ) : (
        <Card padding="none">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-[#FAFBFC]">
                  <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Vehiculo</th>
                  <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Cliente</th>
                  <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Tecnico</th>
                  <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Estado</th>
                  <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-surface-border last:border-b-0 min-h-[46px] hover:bg-[#FAFBFC] transition-colors cursor-pointer"
                    onClick={() => navigate(`/workshop/orders/${order.id}`)}
                  >
                    <td className="px-4 py-3">
                      <p className="text-text-primary font-medium">{order.vehicle.brand} {order.vehicle.model}</p>
                      <p className="text-xs text-text-secondary font-mono">{order.vehicle.plate}</p>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {order.client ? `${order.client.firstName} ${order.client.lastName}` : '-'}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {order.technician ? `${order.technician.firstName} ${order.technician.lastName}` : 'Sin asignar'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-text-secondary text-xs">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-surface-border">
            {orders.map((order) => (
              <div
                key={order.id}
                className="p-4 space-y-2 cursor-pointer hover:bg-[#FAFBFC] transition-colors"
                onClick={() => navigate(`/workshop/orders/${order.id}`)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-text-primary">
                      {order.vehicle.brand} {order.vehicle.model}
                    </p>
                    <p className="text-xs text-text-secondary font-mono">{order.vehicle.plate}</p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>
                <div className="text-xs text-text-secondary space-y-0.5">
                  {order.client && <p>Cliente: {order.client.firstName} {order.client.lastName}</p>}
                  <p>Tecnico: {order.technician ? `${order.technician.firstName} ${order.technician.lastName}` : 'Sin asignar'}</p>
                </div>
                <span className="text-xs font-mono text-text-secondary">{formatDate(order.createdAt)}</span>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1 px-4 py-3 border-t border-surface-border">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="w-9 h-9 rounded-btn font-mono text-sm flex items-center justify-center disabled:opacity-40 hover:bg-surface-muted transition-colors"
              >
                &lsaquo;
              </button>
              {getPageNumbers(page, totalPages).map((p, i) =>
                p === '...' ? (
                  <span key={`ellipsis-${i}`} className="w-9 h-9 flex items-center justify-center text-text-secondary text-sm">...</span>
                ) : (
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
                )
              )}
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="w-9 h-9 rounded-btn font-mono text-sm flex items-center justify-center disabled:opacity-40 hover:bg-surface-muted transition-colors"
              >
                &rsaquo;
              </button>
            </div>
          )}
        </Card>
      )}
    </DashboardLayout>
  );
}
