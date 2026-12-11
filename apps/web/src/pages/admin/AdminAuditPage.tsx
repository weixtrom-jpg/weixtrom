import { useState, useEffect, useCallback, useRef } from 'react';
import { DashboardLayout } from '@/layouts';
import { Card, Badge, Button, Input } from '@/components/ui';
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

const ENTITY_OPTIONS = [
  { value: '', label: 'Todas las entidades' },
  { value: 'User', label: 'Usuario' },
  { value: 'Vehicle', label: 'Vehiculo' },
  { value: 'Workshop', label: 'Taller' },
  { value: 'DiagnosticRequest', label: 'Solicitud diagnostico' },
  { value: 'Quotation', label: 'Cotizacion' },
  { value: 'WorkOrder', label: 'Orden de trabajo' },
  { value: 'Invoice', label: 'Factura' },
  { value: 'Supplier', label: 'Proveedor' },
  { value: 'Product', label: 'Producto' },
];

const ACTION_BADGE: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'default'> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'danger',
  ACTIVATE: 'success',
  SUSPEND: 'warning',
  VERIFY: 'info',
  LOGIN: 'default',
  ROLE_CHANGE: 'warning',
};

interface AuditLog {
  id: string;
  userId: string;
  user: { firstName: string; lastName: string; email: string };
  action: string;
  entity: string;
  entityId: string | null;
  oldValue: string | null;
  newValue: string | null;
  ipAddress: string | null;
  createdAt: string;
}

interface PaginatedAuditLogs {
  data: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [entityFilter, setEntityFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailLog, setDetailLog] = useState<AuditLog | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchLogs = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { page: String(page), pageSize: '20' };
      if (entityFilter) params.entity = entityFilter;
      if (dateFrom) params.from = new Date(dateFrom).toISOString();
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        params.to = end.toISOString();
      }
      if (debouncedSearch.trim()) params.userId = debouncedSearch.trim();

      const res = await api.get<PaginatedAuditLogs>('/audit', params);
      if (!controller.signal.aborted) {
        setLogs(res.data);
        setTotalPages(res.totalPages);
        setTotal(res.total);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Error al cargar logs de auditoria');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [page, entityFilter, dateFrom, dateTo, debouncedSearch]);

  useEffect(() => {
    fetchLogs();
    return () => abortRef.current?.abort();
  }, [fetchLogs]);

  function handleFilter() {
    setPage(1);
  }

  function handleClearFilters() {
    setEntityFilter('');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    setDebouncedSearch('');
    setPage(1);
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

  function getActionVariant(action: string): 'success' | 'warning' | 'danger' | 'info' | 'default' {
    return ACTION_BADGE[action] || 'default';
  }

  function tryFormatJson(value: string | null): string {
    if (!value) return '—';
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }

  const selectClasses = "px-3 py-2 min-h-[44px] rounded-btn border border-surface-border text-text-primary text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-orange/50";

  return (
    <DashboardLayout roleName="Super Admin" navItems={adminNav}>
      <h1 className="text-xl font-bold text-text-primary mb-4">Log de auditoria</h1>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="flex-1">
          <Input
            placeholder="Buscar por ID de usuario..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); if (page !== 1) setPage(1); }}
          />
        </div>
        <select
          value={entityFilter}
          onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}
          className={selectClasses}
        >
          {ENTITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => { setDateFrom(e.target.value); if (page !== 1) setPage(1); }}
          className={selectClasses}
          placeholder="Desde"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => { setDateTo(e.target.value); if (page !== 1) setPage(1); }}
          className={selectClasses}
          placeholder="Hasta"
        />
        <Button size="sm" onClick={handleFilter}>Filtrar</Button>
        <Button variant="ghost" size="sm" onClick={handleClearFilters}>Limpiar</Button>
      </div>

      {error && (
        <Card className="mb-4">
          <div className="text-center py-3 text-red-600 text-sm">{error}</div>
        </Card>
      )}

      {/* Detail modal */}
      {detailLog && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-lg max-h-[80vh] overflow-y-auto">
            <h3 className="font-semibold text-text-primary mb-3">Detalle de auditoria</h3>
            <div className="space-y-3 text-sm">
              <div>
                <span className="font-medium text-text-secondary">Fecha:</span>{' '}
                <span className="text-text-primary">{formatDateTime(detailLog.createdAt)}</span>
              </div>
              <div>
                <span className="font-medium text-text-secondary">Usuario:</span>{' '}
                <span className="text-text-primary">
                  {detailLog.user.firstName} {detailLog.user.lastName} ({detailLog.user.email})
                </span>
              </div>
              <div>
                <span className="font-medium text-text-secondary">Accion:</span>{' '}
                <Badge variant={getActionVariant(detailLog.action)}>{detailLog.action}</Badge>
              </div>
              <div>
                <span className="font-medium text-text-secondary">Entidad:</span>{' '}
                <span className="text-text-primary">{detailLog.entity}</span>
                {detailLog.entityId && (
                  <span className="text-text-secondary text-xs ml-2">ID: {detailLog.entityId}</span>
                )}
              </div>
              <div>
                <span className="font-medium text-text-secondary">IP:</span>{' '}
                <span className="text-text-primary">{detailLog.ipAddress || '—'}</span>
              </div>
              {detailLog.oldValue && (
                <div>
                  <span className="font-medium text-text-secondary block mb-1">Valor anterior:</span>
                  <pre className="bg-surface-muted p-2 rounded text-xs overflow-x-auto max-h-40">
                    {tryFormatJson(detailLog.oldValue)}
                  </pre>
                </div>
              )}
              {detailLog.newValue && (
                <div>
                  <span className="font-medium text-text-secondary block mb-1">Valor nuevo:</span>
                  <pre className="bg-surface-muted p-2 rounded text-xs overflow-x-auto max-h-40">
                    {tryFormatJson(detailLog.newValue)}
                  </pre>
                </div>
              )}
            </div>
            <div className="flex justify-end mt-4">
              <Button variant="ghost" size="sm" onClick={() => setDetailLog(null)}>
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
        ) : logs.length === 0 ? (
          <div className="text-center py-12 text-text-secondary text-sm">
            No se encontraron registros de auditoria con los filtros seleccionados.
          </div>
        ) : (
          <>
            <div className="px-4 py-2 text-xs text-text-secondary border-b border-surface-border">
              {total} registro{total !== 1 ? 's' : ''} encontrado{total !== 1 ? 's' : ''}
            </div>

            {/* Desktop table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Fecha/hora</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Usuario</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Accion</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">Entidad</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">ID Entidad</th>
                    <th className="text-left px-4 py-3 font-medium text-text-secondary">IP</th>
                    <th className="text-right px-4 py-3 font-medium text-text-secondary"></th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b border-surface-border last:border-b-0 hover:bg-surface-muted/30 transition-colors">
                      <td className="px-4 py-3 text-text-secondary text-xs whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-text-primary text-sm font-medium">
                          {log.user.firstName} {log.user.lastName}
                        </div>
                        <div className="text-text-secondary text-xs">{log.user.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={getActionVariant(log.action)}>{log.action}</Badge>
                      </td>
                      <td className="px-4 py-3 text-text-primary text-sm">{log.entity}</td>
                      <td className="px-4 py-3 text-text-secondary text-xs font-mono">
                        {log.entityId ? log.entityId.substring(0, 8) + '...' : '—'}
                      </td>
                      <td className="px-4 py-3 text-text-secondary text-xs">{log.ipAddress || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        {(log.oldValue || log.newValue) && (
                          <Button variant="ghost" size="sm" onClick={() => setDetailLog(log)}>
                            Detalles
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="lg:hidden divide-y divide-surface-border">
              {logs.map((log) => (
                <div key={log.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-text-primary">
                        {log.user.firstName} {log.user.lastName}
                      </p>
                      <p className="text-xs text-text-secondary">{log.user.email}</p>
                    </div>
                    <Badge variant={getActionVariant(log.action)}>{log.action}</Badge>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-text-secondary">{log.entity}</span>
                    {log.entityId && (
                      <span className="text-xs text-text-secondary font-mono">
                        {log.entityId.substring(0, 8)}...
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-text-secondary">{formatDateTime(log.createdAt)}</span>
                    {(log.oldValue || log.newValue) && (
                      <Button variant="ghost" size="sm" onClick={() => setDetailLog(log)}>
                        Detalles
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-surface-border">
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
      </Card>
    </DashboardLayout>
  );
}
