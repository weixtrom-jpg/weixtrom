import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import {
  Card,
  Button,
  AnimatedList,
  AnimatedListItem,
  SkeletonCard,
  EmptyState,
  StatusBadge,
  ProgressBar,
} from '@/components/ui';
import { api } from '@/lib/api';

const clientNav = [
  { label: 'Inicio', href: '/client', icon: 'home' },
  { label: 'Vehiculos', href: '/client/vehicles', icon: 'car' },
  { label: 'Servicios', href: '/client/services', icon: 'clipboard' },
  { label: 'Facturas', href: '/client/invoices', icon: 'file-text' },
  { label: 'Mi perfil', href: '/client/profile', icon: 'user' },
];

type WorkOrderStatus = 'CREATED' | 'ASSIGNED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

interface WorkOrderSummary {
  id: string;
  status: WorkOrderStatus;
  vehicle: { brand: string; model: string; plate: string };
  workshop: { name: string };
  interventionSteps: { status: string }[];
  createdAt: string;
}

interface PaginatedResponse {
  data: WorkOrderSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

type FilterKey = '' | 'active' | 'completed';

const FILTER_OPTIONS: { value: FilterKey; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'En Progreso' },
  { value: 'completed', label: 'Completados' },
];

const ACTIVE_STATUSES: WorkOrderStatus[] = ['CREATED', 'ASSIGNED', 'IN_PROGRESS', 'PAUSED'];

function computeProgress(steps: { status: string }[]): number {
  if (steps.length === 0) return 0;
  const done = steps.filter((s) => s.status === 'DONE').length;
  return Math.round((done / steps.length) * 100);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function ClientServicesPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<WorkOrderSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState<FilterKey>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (filter === 'active') params.status = ACTIVE_STATUSES.join(',');
      if (filter === 'completed') params.status = 'COMPLETED';

      const res = await api.get<PaginatedResponse>('/work-orders', params);
      setOrders(res.data);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar servicios');
    } finally {
      setLoading(false);
    }
  }, [page, filter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  function handleFilterChange(value: FilterKey) {
    setFilter(value);
    setPage(1);
  }

  return (
    
      <DashboardLayout roleName="Cliente" navItems={clientNav}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <h1 className="text-xl font-bold text-text-primary">Mis Servicios</h1>
          <select
            value={filter}
            onChange={(e) => handleFilterChange(e.target.value as FilterKey)}
            className="px-3 py-2 min-h-[44px] rounded-btn border border-surface-border text-text-primary text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-orange/50"
          >
            {FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        {error && (
          <Card className="mb-4">
            <div className="text-center py-4 text-red-600 text-sm">{error}</div>
          </Card>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon="wrench"
            title="Sin ordenes de trabajo"
            description={
              filter
                ? 'No hay ordenes con este filtro.'
                : 'Cuando un taller cree una orden de trabajo para tu vehiculo, aparecera aqui.'
            }
          />
        ) : (
          <>
            <AnimatedList className="space-y-3">
              {orders.map((order) => {
                const progress = computeProgress(order.interventionSteps);
                return (
                  <AnimatedListItem key={order.id}>
                    <Card onClick={() => navigate(`/client/services/${order.id}`)}>
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div>
                          <p className="text-sm font-semibold text-text-primary">
                            {order.vehicle.brand} {order.vehicle.model}
                          </p>
                          <p className="text-xs text-text-secondary font-mono">{order.vehicle.plate}</p>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>

                      <div className="flex items-center justify-between text-xs text-text-secondary mb-3">
                        <span>Taller: {order.workshop.name}</span>
                        <span>{formatDate(order.createdAt)}</span>
                      </div>

                      {order.interventionSteps.length > 0 && (
                        <ProgressBar
                          value={progress}
                          size="sm"
                          variant={progress === 100 ? 'success' : 'default'}
                          label={`Avance (${order.interventionSteps.filter((s) => s.status === 'DONE').length}/${order.interventionSteps.length} pasos)`}
                        />
                      )}
                    </Card>
                  </AnimatedListItem>
                );
              })}
            </AnimatedList>

            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Anterior
                </Button>
                <span className="text-sm text-text-secondary">
                  Pagina {page} de {totalPages}
                </span>
                <Button variant="ghost" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Siguiente
                </Button>
              </div>
            )}
          </>
        )}
      </DashboardLayout>
    
  );
}
