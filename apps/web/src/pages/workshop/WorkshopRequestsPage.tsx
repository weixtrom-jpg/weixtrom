import { useState, useEffect, useCallback } from 'react';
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
  workshopResponses?: { id: string }[];
}

interface PaginatedResponse {
  data: DiagnosticRequest[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'PENDING', label: 'Pendientes' },
  { value: 'TAKEN', label: 'Tomadas' },
  { value: 'DIAGNOSED', label: 'Diagnosticadas' },
];

export function WorkshopRequestsPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<DiagnosticRequest[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (statusFilter) params.status = statusFilter;

      const res = await api.get<PaginatedResponse>('/diagnostics', params);
      setRequests(res.data);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar solicitudes');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  function handleFilterChange(value: string) {
    setStatusFilter(value);
    setPage(1);
  }

  function truncate(text: string, max: number) {
    return text.length > max ? text.slice(0, max) + '...' : text;
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  // Una solicitud PENDING en la que este taller ya respondio o rechazo ya no es
  // "pendiente de actuar": desaparece de la bandeja aunque siga abierta para otros talleres.
  const visibleRequests = requests.filter(
    (req) => !(req.status === 'PENDING' && (req.workshopResponses?.length ?? 0) > 0),
  );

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
        <h1 className="text-[24px] font-bold tracking-tight text-text-primary">Solicitudes de diagnostico</h1>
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

      <Card padding="none">
        {loading ? (
          <div className="animate-pulse space-y-3 p-4">
            <div className="h-4 bg-surface-border rounded w-1/3" />
            <div className="h-4 bg-surface-border rounded w-full" />
            <div className="h-4 bg-surface-border rounded w-2/3" />
          </div>
        ) : visibleRequests.length === 0 ? (
          <>
            <div className="text-center py-12 text-text-secondary text-sm">
              {totalPages > 1
                ? 'Ya respondiste o rechazaste todas las solicitudes de esta pagina. Avanza de pagina para ver mas.'
                : `No hay solicitudes${statusFilter ? ` con este filtro` : ''}. Cuando un cliente solicite un diagnostico, aparecera aqui.`}
            </div>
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
          </>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-[#FAFBFC]">
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Vehiculo</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Placa</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Descripcion</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Estado</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRequests.map((req) => (
                    <tr
                      key={req.id}
                      className="border-b border-surface-border last:border-b-0 min-h-[46px] hover:bg-[#FAFBFC] transition-colors cursor-pointer"
                      onClick={() => navigate(`/workshop/requests/${req.id}`)}
                    >
                      <td className="px-4 py-3 text-text-primary font-medium">
                        {req.vehicle.brand} {req.vehicle.model} {req.vehicle.year}
                      </td>
                      <td className="px-4 py-3 font-mono text-[13px] text-text-secondary">
                        {req.vehicle.plate}
                      </td>
                      <td className="px-4 py-3 text-text-secondary">
                        {truncate(req.description, 60)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-text-secondary text-xs">
                        {formatDate(req.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-surface-border">
              {visibleRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 space-y-2 cursor-pointer hover:bg-[#FAFBFC] transition-colors"
                  onClick={() => navigate(`/workshop/requests/${req.id}`)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-text-primary">
                        {req.vehicle.brand} {req.vehicle.model} {req.vehicle.year}
                      </p>
                      <p className="text-xs text-text-secondary font-mono">{req.vehicle.plate}</p>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="text-sm text-text-secondary">{truncate(req.description, 60)}</p>
                  <span className="text-xs font-mono text-text-secondary">{formatDate(req.createdAt)}</span>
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
          </>
        )}
      </Card>
    </DashboardLayout>
  );
}
