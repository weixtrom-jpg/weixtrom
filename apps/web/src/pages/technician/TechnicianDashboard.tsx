import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import {
  Card,
  AnimatedList,
  AnimatedListItem,
  StatusBadge,
  StatsCard,
  EmptyState,
  SkeletonCard,
} from '@/components/ui';
import { api } from '@/lib/api';

const technicianNav = [
  { label: 'Mis ordenes', href: '/technician', icon: 'wrench' },
  { label: 'Mi perfil', href: '/technician/profile', icon: 'user' },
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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function TechnicianDashboard() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<WorkOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<PaginatedResponse>('/work-orders', { limit: '50' });
      setOrders(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar ordenes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const assigned = orders.filter((o) => o.status === 'ASSIGNED').length;
  const inProgress = orders.filter((o) => o.status === 'IN_PROGRESS').length;

  return (
    
      <DashboardLayout roleName="Tecnico" navItems={technicianNav}>
        <h1 className="text-xl font-bold text-text-primary mb-4">Mis ordenes de trabajo</h1>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <StatsCard
            label="Asignadas"
            value={loading ? 0 : assigned}
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="8.5" cy="7" r="4" /><polyline points="17 11 19 13 23 9" />
              </svg>
            }
            variant="default"
          />
          <StatsCard
            label="En proceso"
            value={loading ? 0 : inProgress}
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
              </svg>
            }
            variant="warning"
          />
        </div>

        {error && (
          <Card className="mb-4">
            <div className="text-center py-4 text-red-600 text-sm">{error}</div>
          </Card>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <SkeletonCard key={i} />)}
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon="wrench"
            title="Sin ordenes asignadas"
            description="Cuando el taller te asigne una orden de trabajo, aparecera aqui."
          />
        ) : (
          <AnimatedList className="space-y-3">
            {orders.map((order) => (
              <AnimatedListItem key={order.id}>
                <Card onClick={() => navigate(`/technician/orders/${order.id}`)}>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        {order.vehicle.brand} {order.vehicle.model}
                      </p>
                      <p className="text-xs text-text-secondary font-mono">{order.vehicle.plate}</p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-text-secondary">
                    <span>{order.workshop.name}</span>
                    <span>{formatDate(order.createdAt)}</span>
                  </div>
                </Card>
              </AnimatedListItem>
            ))}
          </AnimatedList>
        )}
      </DashboardLayout>
    
  );
}
