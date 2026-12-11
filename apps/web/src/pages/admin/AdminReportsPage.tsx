import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from 'recharts';
import { DashboardLayout } from '@/layouts';
import { Card, Button, StatsCard } from '@/components/ui';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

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

type WorkOrderStatusKey =
  | 'CREATED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED';

interface ReportScope {
  role: string;
  workshopId: string | null;
  workshopName: string | null;
  supplierId: string | null;
  supplierName: string | null;
}

interface ReportSummary {
  scope: ReportScope;
  range: { from: string | null; to: string | null };
  activeUsers: number;
  workOrdersByStatus: Record<WorkOrderStatusKey, number>;
  billedRevenue: number;
  limitations: string[];
}

// Progresion operativa (CREATED -> PAUSED): rampa ordinal en un solo tono
// (azul marca), oscureciendo con cada etapa. COMPLETED/CANCELLED son
// desenlaces, no etapas de la rampa, por eso usan los mismos tokens de
// estado (verde/rojo) que StatusBadge en el resto de la app.
const STATUS_ORDER: WorkOrderStatusKey[] = [
  'CREATED',
  'ASSIGNED',
  'IN_PROGRESS',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
];

const STATUS_META: Record<WorkOrderStatusKey, { label: string; color: string }> = {
  CREATED: { label: 'Creada', color: '#A5AFC1' },
  ASSIGNED: { label: 'Asignada', color: '#7988A2' },
  IN_PROGRESS: { label: 'En progreso', color: '#4C6083' },
  PAUSED: { label: 'Pausada', color: '#1F3864' },
  COMPLETED: { label: 'Completada', color: '#15803D' },
  CANCELLED: { label: 'Cancelada', color: '#B91C1C' },
};

const dateInputClasses =
  'w-full px-3 py-2 min-h-[44px] rounded-btn border border-surface-border text-text-primary text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-orange/50';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
  }).format(amount);
}

function UsersIcon() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </svg>
  );
}

function RevenueIcon() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 mt-0.5">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

interface ChartDatum {
  key: WorkOrderStatusKey;
  label: string;
  count: number;
  color: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartDatum }>;
}

function useIsNarrowViewport(): boolean {
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640,
  );

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 639px)');
    const handler = (e: MediaQueryListEvent) => setIsNarrow(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  return isNarrow;
}

function ChartTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="bg-white border border-surface-border rounded-btn shadow-lg px-3 py-2">
      <p className="text-xs text-text-secondary">{datum.label}</p>
      <p className="text-sm font-semibold text-text-primary">
        {datum.count} orden{datum.count !== 1 ? 'es' : ''}
      </p>
    </div>
  );
}

export function AdminReportsPage() {
  const { toast } = useToast();
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');
  const [exportingFormat, setExportingFormat] = useState<'xlsx' | 'pdf' | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const hasLoadedOnce = useRef(false);
  const exportingRef = useRef<'xlsx' | 'pdf' | null>(null);
  const isNarrow = useIsNarrowViewport();

  const buildParams = useCallback((): Record<string, string> => {
    const params: Record<string, string> = {};
    // Se construye la hora local directamente en el string ISO (sin "Z") en
    // vez de parsear la fecha como UTC y luego llamar setHours/setUTCHours:
    // mezclar una base UTC con una mutacion en hora local corre el dia un
    // huso horario entero en zonas con offset negativo (bug encontrado en
    // review, ver AdminAuditPage.tsx para el mismo patron sin corregir).
    if (appliedFrom) {
      params.from = new Date(`${appliedFrom}T00:00:00.000`).toISOString();
    }
    if (appliedTo) {
      params.to = new Date(`${appliedTo}T23:59:59.999`).toISOString();
    }
    return params;
  }, [appliedFrom, appliedTo]);

  const fetchSummary = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const data = await api.get<ReportSummary>('/reports/summary', buildParams());
      if (!controller.signal.aborted) {
        setSummary(data);
        hasLoadedOnce.current = true;
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Error al cargar el reporte');
        setSummary(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [buildParams]);

  useEffect(() => {
    fetchSummary();
    return () => abortRef.current?.abort();
  }, [fetchSummary]);

  function handleApply() {
    setAppliedFrom(draftFrom);
    setAppliedTo(draftTo);
  }

  function handleClear() {
    setDraftFrom('');
    setDraftTo('');
    setAppliedFrom('');
    setAppliedTo('');
  }

  async function handleExport(format: 'xlsx' | 'pdf') {
    if (exportingRef.current) return;
    exportingRef.current = format;
    setExportingFormat(format);
    try {
      const { blob, filename } = await api.getBlob('/reports/summary/export', {
        ...buildParams(),
        format,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || `reporte-resumen-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast({ type: 'success', message: `Reporte ${format.toUpperCase()} descargado` });
    } catch (err) {
      toast({
        type: 'error',
        message: err instanceof Error ? err.message : 'No se pudo generar el archivo',
      });
    } finally {
      exportingRef.current = null;
      setExportingFormat(null);
    }
  }

  const chartData: ChartDatum[] = STATUS_ORDER.map((key) => ({
    key,
    label: STATUS_META[key].label,
    count: summary?.workOrdersByStatus?.[key] ?? 0,
    color: STATUS_META[key].color,
  }));

  const totalOrders = chartData.reduce((sum, d) => sum + d.count, 0);
  const showSkeleton = loading && !hasLoadedOnce.current;

  const activeUsersLabel =
    summary?.scope.role === 'SUPER_ADMIN' ? 'Usuarios activos de la plataforma' : 'Usuarios activos';

  return (
    <DashboardLayout roleName="Super Admin" navItems={adminNav}>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-5">
        <div>
          <h1 className="text-xl font-bold text-text-primary">Reportes gerenciales</h1>
          <p className="text-sm text-text-secondary mt-0.5">
            Indicadores generales de la plataforma
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('xlsx')}
            loading={exportingFormat === 'xlsx'}
            disabled={exportingFormat !== null}
          >
            Exportar Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('pdf')}
            loading={exportingFormat === 'pdf'}
            disabled={exportingFormat !== null}
          >
            Exportar PDF
          </Button>
        </div>
      </div>

      <Card padding="sm" className="mb-5">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label htmlFor="report-from" className="block text-xs font-medium text-text-secondary mb-1">
              Desde
            </label>
            <input
              id="report-from"
              type="date"
              value={draftFrom}
              onChange={(e) => setDraftFrom(e.target.value)}
              className={dateInputClasses}
            />
          </div>
          <div className="flex-1">
            <label htmlFor="report-to" className="block text-xs font-medium text-text-secondary mb-1">
              Hasta
            </label>
            <input
              id="report-to"
              type="date"
              value={draftTo}
              onChange={(e) => setDraftTo(e.target.value)}
              className={dateInputClasses}
            />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={handleApply}>
              Aplicar
            </Button>
            <Button variant="ghost" size="sm" onClick={handleClear}>
              Limpiar
            </Button>
          </div>
        </div>
      </Card>

      {error && (
        <Card className="mb-5">
          <div className="text-center py-3 text-red-600 text-sm">{error}</div>
        </Card>
      )}

      {summary && summary.limitations.length > 0 && (
        <div className="mb-5 rounded-btn border border-brand-amber/30 bg-[#FEF3C7] px-4 py-3 flex gap-3 items-start">
          <span className="text-[#92400E]">
            <WarningIcon />
          </span>
          <div className="text-sm text-[#92400E] space-y-1">
            {summary.limitations.map((limitation, idx) => (
              <p key={idx}>{limitation}</p>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <StatsCard
          label={activeUsersLabel}
          value={summary?.activeUsers ?? 0}
          icon={<UsersIcon />}
          variant="default"
        />
        <Card className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-btn flex items-center justify-center shrink-0 text-green-600 bg-green-100">
            <RevenueIcon />
          </div>
          <div className="min-w-0">
            <p className="text-sm text-text-secondary">Ingresos facturados (pagados)</p>
            <p className="text-2xl font-bold text-text-primary leading-tight mt-0.5">
              {showSkeleton ? (
                <span className="inline-block h-7 w-28 bg-surface-border rounded animate-pulse" />
              ) : (
                formatCurrency(summary?.billedRevenue ?? 0)
              )}
            </p>
          </div>
        </Card>
      </div>

      <Card padding="sm">
        <div className="mb-4">
          <h2 className="font-semibold text-text-primary">Ordenes de trabajo por estado</h2>
          <p className="text-xs text-text-secondary mt-0.5">
            {totalOrders} orden{totalOrders !== 1 ? 'es' : ''} en el rango seleccionado
          </p>
        </div>

        {showSkeleton ? (
          <div className="animate-pulse space-y-2 py-6">
            <div className="h-48 bg-surface-border rounded w-full" />
          </div>
        ) : (
          <div style={{ opacity: loading ? 0.5 : 1 }} className="transition-opacity duration-200">
            <div style={{ width: '100%', height: isNarrow ? 300 : 280 }}>
              <ResponsiveContainer>
                <BarChart
                  data={chartData}
                  margin={{ top: 24, right: 8, left: 0, bottom: isNarrow ? 48 : 8 }}
                >
                  <CartesianGrid vertical={false} stroke="#E2E6ED" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: isNarrow ? 11 : 12, fill: '#6B7280' }}
                    axisLine={{ stroke: '#C3C2B7' }}
                    tickLine={false}
                    interval={0}
                    angle={isNarrow ? -40 : 0}
                    textAnchor={isNarrow ? 'end' : 'middle'}
                    height={isNarrow ? 56 : 30}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#6B7280' }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    content={(props) => <ChartTooltip {...props} />}
                    cursor={{ fill: '#F7F8FA' }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={32}>
                    {chartData.map((d) => (
                      <Cell key={d.key} fill={d.color} />
                    ))}
                    <LabelList
                      dataKey="count"
                      position="top"
                      style={{ fill: '#111827', fontSize: 12, fontWeight: 600 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 border-t border-surface-border pt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="text-left text-xs font-medium text-text-secondary pb-2">Estado</th>
                    <th className="text-right text-xs font-medium text-text-secondary pb-2">Cantidad</th>
                  </tr>
                </thead>
                <tbody>
                  {chartData.map((d) => (
                    <tr key={d.key} className="border-t border-surface-border">
                      <td className="py-1.5 text-text-primary">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: d.color }}
                          />
                          {d.label}
                        </span>
                      </td>
                      <td className="py-1.5 text-right text-text-primary font-medium">{d.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
