import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, Input } from '@/components/ui';
import { api } from '@/lib/api';
import { workshopNav } from '@/constants/workshop-nav';

interface DiagnosticOption {
  id: string;
  description: string;
  vehicle: { id: string; brand: string; model: string; year: number; plate: string };
}

interface DiagnosticListResponse {
  data: DiagnosticOption[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface CreatedQuotation {
  id: string;
}

export function WorkshopQuotationNewPage() {
  const navigate = useNavigate();

  const [diagnostics, setDiagnostics] = useState<DiagnosticOption[]>([]);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const [selectedDiagnosticId, setSelectedDiagnosticId] = useState('');
  const [description, setDescription] = useState('');
  const [formErrors, setFormErrors] = useState<{ diagnostic?: string; description?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    async function loadDiagnostics() {
      setLoadingDiagnostics(true);
      setFetchError('');
      try {
        const res = await api.get<DiagnosticListResponse>('/diagnostics', { status: 'DIAGNOSED', limit: '100' });
        setDiagnostics(res.data);
      } catch (err) {
        setFetchError(err instanceof Error ? err.message : 'Error al cargar diagnosticos');
      } finally {
        setLoadingDiagnostics(false);
      }
    }
    loadDiagnostics();
  }, []);

  function validate(): boolean {
    const errors: { diagnostic?: string; description?: string } = {};
    if (!selectedDiagnosticId) errors.diagnostic = 'Selecciona un diagnostico';
    if (!description.trim()) errors.description = 'La descripcion es requerida';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    const selected = diagnostics.find((d) => d.id === selectedDiagnosticId);
    if (!selected) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await api.post<CreatedQuotation>('/quotations', {
        diagnosticRequestId: selected.id,
      });
      navigate(`/workshop/quotations/${res.id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Error al crear la cotizacion');
    } finally {
      setSubmitting(false);
    }
  }

  const sectionNumber = (n: number) => (
    <div className="w-8 h-8 rounded-full bg-brand-navy text-white text-sm font-bold flex items-center justify-center shrink-0">
      {n}
    </div>
  );

  return (
    <DashboardLayout roleName="Admin. Taller" navItems={workshopNav}>
      {/* Back link */}
      <button
        onClick={() => navigate('/workshop/quotations')}
        className="flex items-center gap-1.5 text-[13px] font-medium text-brand-navy hover:text-brand-orange transition-colors mb-4"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        Volver a cotizaciones
      </button>

      <div>
        <Card>
          <h1 className="text-[24px] font-bold text-text-primary mb-8">Nueva cotizacion</h1>

          {fetchError && (
            <div className="mb-4 text-center py-3 text-red-600 text-sm">{fetchError}</div>
          )}

          {loadingDiagnostics ? (
            <div className="animate-pulse space-y-3 p-4">
              <div className="h-4 bg-surface-border rounded w-1/3" />
              <div className="h-4 bg-surface-border rounded w-full" />
              <div className="h-4 bg-surface-border rounded w-2/3" />
            </div>
          ) : diagnostics.length === 0 && !fetchError ? (
            <div className="text-center py-8 text-text-secondary text-sm">
              No hay diagnosticos disponibles para cotizar. Primero debe existir una solicitud diagnosticada.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Section 1: Select diagnostic */}
              <div className="flex gap-4">
                {sectionNumber(1)}
                <div className="flex-1 space-y-2">
                  <label htmlFor="diagnostic-select" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                    Seleccionar solicitud
                  </label>
                  <select
                    id="diagnostic-select"
                    value={selectedDiagnosticId}
                    onChange={(e) => {
                      setSelectedDiagnosticId(e.target.value);
                      if (formErrors.diagnostic) setFormErrors((prev) => ({ ...prev, diagnostic: undefined }));
                    }}
                    className={`
                      w-full h-11 px-3 rounded-btn border text-text-primary text-sm bg-white
                      focus:border-brand-navy focus:ring-[3px] focus:ring-brand-navy/[0.12] focus:outline-none
                      transition-all duration-200
                      ${formErrors.diagnostic ? 'border-red-500' : 'border-surface-border'}
                    `}
                  >
                    <option value="">Selecciona un diagnostico...</option>
                    {diagnostics.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.vehicle.plate} - {d.vehicle.brand} {d.vehicle.model} {d.vehicle.year} — {d.description.length > 40 ? d.description.slice(0, 40) + '...' : d.description}
                      </option>
                    ))}
                  </select>
                  {formErrors.diagnostic && (
                    <p className="text-sm text-red-600">{formErrors.diagnostic}</p>
                  )}
                </div>
              </div>

              {/* Section 2: Description */}
              <div className="flex gap-4">
                {sectionNumber(2)}
                <div className="flex-1 space-y-2">
                  <Input
                    label="Descripcion / Notas"
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (formErrors.description) setFormErrors((prev) => ({ ...prev, description: undefined }));
                    }}
                    placeholder="Describe brevemente la cotizacion..."
                    error={formErrors.description}
                  />
                </div>
              </div>

              {/* Section 3: Actions */}
              <div className="flex gap-4">
                {sectionNumber(3)}
                <div className="flex-1">
                  {submitError && (
                    <div className="text-center py-2 text-red-600 text-sm mb-3">{submitError}</div>
                  )}

                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {submitting ? 'Creando...' : 'Crear cotizacion'}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/workshop/quotations')}
                      className="h-[46px] px-6 border border-surface-border bg-white text-text-primary font-semibold text-sm rounded-btn hover:bg-surface-muted transition-colors"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
