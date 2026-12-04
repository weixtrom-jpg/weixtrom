import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { workshopNav } from '@/constants/workshop-nav';

interface DiagnosticRequest {
  id: string;
  description: string;
  status: 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED';
  vehicle: { brand: string; model: string; year: number; plate: string };
  createdAt: string;
}

interface Quotation {
  id: string;
  shortId?: string;
  status: 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED';
  total: number;
  diagnosticRequest?: { vehicle: { brand: string; model: string; year: number; plate: string } };
  createdAt: string;
}

interface KpiData {
  pending: number;
  taken: number;
  diagnosed: number;
  quotations: number;
}

export function WorkshopDashboard() {
  const navigate = useNavigate();
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [recentRequests, setRecentRequests] = useState<DiagnosticRequest[]>([]);
  const [recentQuotations, setRecentQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      const results = await Promise.allSettled([
        api.get<{ data: DiagnosticRequest[]; total: number }>('/diagnostics', { status: 'PENDING', limit: '1' }),
        api.get<{ data: unknown[]; total: number }>('/diagnostics', { status: 'TAKEN', limit: '1' }),
        api.get<{ data: unknown[]; total: number }>('/diagnostics', { status: 'DIAGNOSED', limit: '1' }),
        api.get<{ data: unknown[]; total: number }>('/quotations', { limit: '1' }),
        api.get<{ data: DiagnosticRequest[]; total: number }>('/diagnostics', { limit: '5' }),
        api.get<{ data: Quotation[]; total: number }>('/quotations', { limit: '5' }),
      ]);

      setKpis({
        pending: results[0].status === 'fulfilled' ? results[0].value.total : 0,
        taken: results[1].status === 'fulfilled' ? results[1].value.total : 0,
        diagnosed: results[2].status === 'fulfilled' ? results[2].value.total : 0,
        quotations: results[3].status === 'fulfilled' ? results[3].value.total : 0,
      });

      if (results[4].status === 'fulfilled') {
        setRecentRequests(results[4].value.data);
      }

      if (results[5].status === 'fulfilled') {
        setRecentQuotations(results[5].value.data);
      }

      setLoading(false);
    }

    fetchData();
  }, []);

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
  }

  function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(amount);
  }

  const kpiItems = [
    { label: 'Solicitudes pendientes', value: kpis?.pending ?? 0 },
    { label: 'En proceso', value: kpis?.taken ?? 0 },
    { label: 'Diagnosticadas', value: kpis?.diagnosed ?? 0 },
    { label: 'Cotizaciones', value: kpis?.quotations ?? 0 },
  ];

  return (
    <DashboardLayout roleName="Admin. Taller" navItems={workshopNav}>
      <h1 className="text-[24px] font-bold tracking-[-0.01em] text-text-primary mb-4">Panel del Taller</h1>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4 mb-6">
        {kpiItems.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-surface-border rounded-card p-[18px] shadow-[0_1px_3px_rgba(17,24,39,0.04)] hover:shadow-[0_8px_24px_rgba(17,24,39,0.08)] hover:-translate-y-px transition-all"
          >
            <p className="text-[13px] text-text-secondary">{kpi.label}</p>
            {loading ? (
              <div className="animate-pulse h-8 bg-surface-border rounded w-12 mt-1" />
            ) : (
              <p className="font-mono text-[32px] font-bold text-text-primary leading-tight mt-1">{kpi.value}</p>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <h2 className="font-semibold text-text-primary mb-3">Solicitudes recientes</h2>
          {loading ? (
            <div className="animate-pulse space-y-3 p-2">
              <div className="h-4 bg-surface-border rounded w-1/3" />
              <div className="h-4 bg-surface-border rounded w-full" />
              <div className="h-4 bg-surface-border rounded w-2/3" />
            </div>
          ) : recentRequests.length === 0 ? (
            <div className="text-center py-8 text-text-secondary text-sm">
              No hay solicitudes pendientes. Cuando un cliente solicite un diagnostico, aparecera aqui.
            </div>
          ) : (
            <div>
              {recentRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between border-b border-surface-border last:border-b-0 py-3 px-1 hover:bg-[#FAFBFC] cursor-pointer transition-colors"
                  onClick={() => navigate(`/workshop/requests/${req.id}`)}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-text-primary truncate">
                      {req.vehicle.brand} {req.vehicle.model} — {req.vehicle.plate}
                    </p>
                    <p className="text-xs text-text-secondary truncate">{req.description}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <span className="font-mono text-xs text-text-secondary">{formatDate(req.createdAt)}</span>
                    <StatusBadge status={req.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="font-semibold text-text-primary mb-3">Cotizaciones recientes</h2>
          {loading ? (
            <div className="animate-pulse space-y-3 p-2">
              <div className="h-4 bg-surface-border rounded w-1/3" />
              <div className="h-4 bg-surface-border rounded w-full" />
              <div className="h-4 bg-surface-border rounded w-2/3" />
            </div>
          ) : recentQuotations.length === 0 ? (
            <div className="text-center py-8 text-text-secondary text-sm">
              No hay cotizaciones recientes. Crea una desde el detalle de una solicitud diagnosticada.
            </div>
          ) : (
            <div>
              {recentQuotations.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between border-b border-surface-border last:border-b-0 py-3 px-1 hover:bg-[#FAFBFC] cursor-pointer transition-colors"
                  onClick={() => navigate(`/workshop/quotations/${q.id}`)}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-text-primary truncate">
                      {q.diagnosticRequest?.vehicle?.brand} {q.diagnosticRequest?.vehicle?.model} — {q.diagnosticRequest?.vehicle?.plate || 'Sin vehiculo'}
                    </p>
                    <p className="font-mono text-xs text-text-secondary">{formatCurrency(q.total)}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <span className="font-mono text-xs text-text-secondary">{formatDate(q.createdAt)}</span>
                    <StatusBadge status={q.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
