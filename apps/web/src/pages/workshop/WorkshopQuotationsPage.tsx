import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { workshopNav } from '@/constants/workshop-nav';

type QuotationStatus = 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED';

interface Quotation {
  id: string;
  shortId?: string;
  status: QuotationStatus;
  total: number;
  diagnosticRequest?: { vehicle: { brand: string; model: string; year: number; plate: string } };
  createdAt: string;
}

interface PaginatedResponse {
  data: Quotation[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'DRAFT', label: 'Borradores' },
  { value: 'SENT', label: 'Enviadas' },
  { value: 'APPROVED', label: 'Aprobadas' },
  { value: 'REJECTED', label: 'Rechazadas' },
];

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function WorkshopQuotationsPage() {
  const navigate = useNavigate();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchQuotations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (statusFilter) params.status = statusFilter;

      const res = await api.get<PaginatedResponse>('/quotations', params);
      setQuotations(res.data);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar cotizaciones');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchQuotations();
  }, [fetchQuotations]);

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
        <h1 className="text-[24px] font-bold tracking-tight text-text-primary">Cotizaciones</h1>
        <div className="flex items-center gap-3">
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
          <button
            onClick={() => navigate('/workshop/quotations/new')}
            className="h-11 px-5 bg-brand-orange text-white rounded-btn font-semibold text-sm shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:bg-[#F05A24] transition-colors flex items-center gap-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Nueva cotizacion
          </button>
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
        ) : quotations.length === 0 ? (
          <div className="text-center py-12 text-text-secondary text-sm">
            No hay cotizaciones{statusFilter ? ` con este filtro` : ''}. Crea una nueva cotizacion para comenzar.
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-[#FAFBFC]">
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">ID</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Vehiculo</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Placa</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Estado</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Total</th>
                    <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {quotations.map((q) => (
                    <tr
                      key={q.id}
                      className="border-b border-surface-border last:border-b-0 min-h-[46px] hover:bg-[#FAFBFC] transition-colors cursor-pointer"
                      onClick={() => navigate(`/workshop/quotations/${q.id}`)}
                    >
                      <td className="px-4 py-3 font-mono text-[13px] font-semibold text-brand-navy">
                        {q.shortId || q.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3 text-text-primary font-medium">
                        {q.diagnosticRequest?.vehicle?.brand} {q.diagnosticRequest?.vehicle?.model} {q.diagnosticRequest?.vehicle?.year}
                      </td>
                      <td className="px-4 py-3 font-mono text-[13px] text-text-secondary">
                        {q.diagnosticRequest?.vehicle?.plate}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={q.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-text-primary">
                        {formatCurrency(q.total)}
                      </td>
                      <td className="px-4 py-3 font-mono text-text-secondary text-xs">
                        {formatDate(q.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-surface-border">
              {quotations.map((q) => (
                <div
                  key={q.id}
                  className="p-4 space-y-2 cursor-pointer hover:bg-[#FAFBFC] transition-colors"
                  onClick={() => navigate(`/workshop/quotations/${q.id}`)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-text-primary">
                        {q.diagnosticRequest?.vehicle?.brand} {q.diagnosticRequest?.vehicle?.model} {q.diagnosticRequest?.vehicle?.year}
                      </p>
                      <p className="text-xs text-text-secondary font-mono">{q.diagnosticRequest?.vehicle?.plate}</p>
                    </div>
                    <StatusBadge status={q.status} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-sm text-text-primary">{formatCurrency(q.total)}</span>
                    <span className="text-xs font-mono text-text-secondary">{formatDate(q.createdAt)}</span>
                  </div>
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
