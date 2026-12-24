import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, Button, StatusBadge, SkeletonCard } from '@/components/ui';
import { api } from '@/lib/api';
import { workshopNav } from '@/constants/workshop-nav';

type DiagnosticStatus = 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED';

interface DiagnosticPhoto {
  id: string;
  url: string;
  type: 'PHOTO' | 'VIDEO';
}

interface OwnWorkshopResponse {
  id: string;
  proposedDate?: string;
  proposedTime?: string;
  comment?: string;
  estimatedPrice?: string;
  declined?: boolean;
  declineReason?: string;
  isSelected?: boolean;
}

interface DiagnosticDetail {
  id: string;
  description: string;
  status: DiagnosticStatus;
  serviceCategories?: string[];
  serviceCategory?: string;
  availabilityText?: string;
  preferredDate?: string;
  clientArrived?: boolean;
  vehicle: { brand: string; model: string; year: number; plate: string };
  createdAt: string;
  photos?: DiagnosticPhoto[];
  workshopResponses?: OwnWorkshopResponse[];
  diagnosis?: {
    findings: string;
    recommendation: string;
    parts?: { name: string; quantity: number }[];
    estimatedHours?: number;
    services?: { name: string }[];
  };
}

interface PartRow {
  name: string;
  quantity: number;
}

interface ServiceRow {
  name: string;
}

const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  COOLING_SYSTEM: 'Sistema de enfriamiento',
  BRAKES: 'Frenos',
  SUSPENSION: 'Suspension',
  ELECTRICAL: 'Electrico',
  ENGINE: 'Motor',
  TIRES: 'Llantas',
  BATTERY: 'Bateria',
  OIL_CHANGE: 'Cambio de aceite',
  TECH_INSPECTION: 'Tecnomecanica',
  BODYWORK: 'Carroceria',
  OTHER: 'Otro',
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  COOLING_SYSTEM: { bg: 'bg-blue-50', text: 'text-blue-700' },
  BRAKES: { bg: 'bg-red-50', text: 'text-red-700' },
  SUSPENSION: { bg: 'bg-purple-50', text: 'text-purple-700' },
  ELECTRICAL: { bg: 'bg-yellow-50', text: 'text-yellow-700' },
  ENGINE: { bg: 'bg-orange-50', text: 'text-orange-700' },
  TIRES: { bg: 'bg-gray-100', text: 'text-gray-700' },
  BATTERY: { bg: 'bg-green-50', text: 'text-green-700' },
  OIL_CHANGE: { bg: 'bg-amber-50', text: 'text-amber-700' },
  TECH_INSPECTION: { bg: 'bg-indigo-50', text: 'text-indigo-700' },
  BODYWORK: { bg: 'bg-teal-50', text: 'text-teal-700' },
  OTHER: { bg: 'bg-gray-100', text: 'text-gray-600' },
};

const DECLINE_REASON_MAX = 500;

const PRICE_REGEX = /^\d+(\.\d{1,2})?$/;

function categoriesOf(detail: DiagnosticDetail): string[] {
  if (detail.serviceCategories && detail.serviceCategories.length > 0) return detail.serviceCategories;
  return detail.serviceCategory ? [detail.serviceCategory] : [];
}

function formatCurrency(value: string | number) {
  const n = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(n)) return String(value);
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(n);
}

const inputClasses = (hasError: boolean) => `
  w-full h-11 px-3 border rounded-btn font-sans text-sm text-text-primary
  placeholder:text-text-secondary/50
  focus:border-brand-navy focus:ring-[3px] focus:ring-brand-navy/[0.12] focus:outline-none
  transition-all duration-200
  ${hasError ? 'border-red-500' : 'border-surface-border'}
`;

const textareaClasses = (hasError: boolean) => `
  w-full px-3 py-2.5 border rounded-btn font-sans text-sm text-text-primary
  placeholder:text-text-secondary/50
  focus:border-brand-navy focus:ring-[3px] focus:ring-brand-navy/[0.12] focus:outline-none
  transition-all duration-200
  ${hasError ? 'border-red-500' : 'border-surface-border'}
`;

export function WorkshopRequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<DiagnosticDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  // Propose date form
  const [proposedDate, setProposedDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [proposeComment, setProposeComment] = useState('');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [proposeErrors, setProposeErrors] = useState<{ date?: string; price?: string }>({});

  // Decline form
  const [showDeclineForm, setShowDeclineForm] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [declineError, setDeclineError] = useState('');

  // Diagnosis form
  const [findings, setFindings] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [parts, setParts] = useState<PartRow[]>([]);
  const [estimatedHours, setEstimatedHours] = useState('');
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [formErrors, setFormErrors] = useState<{ findings?: string; recommendation?: string; estimatedHours?: string }>({});

  const fetchDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get<DiagnosticDetail>(`/diagnostics/${id}`);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la solicitud');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  async function handlePropose(e: React.FormEvent) {
    e.preventDefault();
    if (!id || actionLoading) return;

    const errors: { date?: string; price?: string } = {};
    if (!proposedDate) errors.date = 'La fecha es requerida';
    const priceTrimmed = estimatedPrice.trim();
    if (!priceTrimmed) {
      errors.price = 'El precio estimado es requerido';
    } else if (!PRICE_REGEX.test(priceTrimmed) || Number(priceTrimmed) <= 0) {
      errors.price = 'Ingresa un precio valido mayor a 0 (maximo 2 decimales)';
    }
    setProposeErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setActionLoading(true);
    setActionError('');
    try {
      await api.post(`/diagnostics/${id}/respond`, {
        proposedDate,
        proposedTime: timeSlot.trim() || undefined,
        comment: proposeComment.trim() || undefined,
        estimatedPrice: priceTrimmed,
      });
      setProposedDate('');
      setTimeSlot('');
      setProposeComment('');
      setEstimatedPrice('');
      await fetchDetail();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al enviar propuesta');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDecline(e: React.FormEvent) {
    e.preventDefault();
    if (!id || actionLoading) return;

    const reason = declineReason.trim();
    if (!reason) {
      setDeclineError('El motivo del rechazo es obligatorio');
      return;
    }
    if (reason.length > DECLINE_REASON_MAX) {
      setDeclineError(`El motivo no puede exceder ${DECLINE_REASON_MAX} caracteres`);
      return;
    }

    setActionLoading(true);
    setActionError('');
    setDeclineError('');
    try {
      await api.post(`/diagnostics/${id}/decline`, { reason });
      setDeclineReason('');
      setShowDeclineForm(false);
      await fetchDetail();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al rechazar la solicitud');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleTake() {
    if (!id || actionLoading) return;
    setActionLoading(true);
    setActionError('');
    try {
      await api.patch(`/diagnostics/${id}/take`);
      await fetchDetail();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al tomar la solicitud';
      setActionError(message);
    } finally {
      setActionLoading(false);
    }
  }

  function validateDiagnosis(): boolean {
    const errors: { findings?: string; recommendation?: string; estimatedHours?: string } = {};
    if (!findings.trim()) errors.findings = 'Los hallazgos son requeridos';
    if (!recommendation.trim()) errors.recommendation = 'La recomendacion es requerida';
    if (estimatedHours.trim() && (Number.isNaN(Number(estimatedHours)) || Number(estimatedHours) < 0)) {
      errors.estimatedHours = 'Las horas estimadas deben ser un numero valido';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function addPart() {
    setParts([...parts, { name: '', quantity: 1 }]);
  }

  function updatePart(index: number, field: keyof PartRow, value: string | number) {
    setParts(parts.map((p, i) => i === index ? { ...p, [field]: value } : p));
  }

  function removePart(index: number) {
    setParts(parts.filter((_, i) => i !== index));
  }

  function addService() {
    setServices([...services, { name: '' }]);
  }

  function updateService(index: number, value: string) {
    setServices(services.map((s, i) => i === index ? { name: value } : s));
  }

  function removeService(index: number) {
    setServices(services.filter((_, i) => i !== index));
  }

  async function handleDiagnose(e: React.FormEvent) {
    e.preventDefault();
    if (!id || actionLoading || !validateDiagnosis()) return;

    setActionLoading(true);
    setActionError('');
    try {
      const validServices = services.filter((s) => s.name.trim()).map((s) => ({ name: s.name.trim() }));
      await api.patch(`/diagnostics/${id}/diagnose`, {
        findings: findings.trim(),
        recommendation: recommendation.trim(),
        parts: parts.filter(p => p.name.trim()).map(p => ({ name: p.name.trim(), quantity: p.quantity })),
        ...(estimatedHours.trim() && { estimatedHours: Number(estimatedHours) }),
        ...(validServices.length > 0 && { services: validServices }),
      });
      await fetchDetail();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al registrar diagnostico');
    } finally {
      setActionLoading(false);
    }
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  const ownResponse = detail?.workshopResponses?.[0];

  return (
    <DashboardLayout roleName="Admin. Taller" navItems={workshopNav}>
      {/* Back link */}
      <button
        onClick={() => navigate('/workshop/requests')}
        className="flex items-center gap-1.5 text-[13px] font-medium text-brand-navy hover:text-brand-orange transition-colors mb-4"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        Volver a solicitudes
      </button>

      {loading && (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {error && (
        <Card>
          <div className="text-center py-8 text-red-600 text-sm">{error}</div>
        </Card>
      )}

      {!loading && !error && detail && (() => {
        const categories = categoriesOf(detail);
        return (
          <div className="space-y-4">
            {/* Vehicle + status header */}
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <h1 className="text-xl font-bold text-text-primary">Solicitud de diagnostico</h1>
                  {detail.id && (
                    <span className="font-mono text-[13px] font-semibold text-brand-navy">
                      #{detail.id.slice(0, 8)}
                    </span>
                  )}
                </div>
                <StatusBadge status={detail.status} />
              </div>

              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
                <div>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Vehiculo</p>
                  <p className="text-sm font-medium text-text-primary">
                    {detail.vehicle.brand} {detail.vehicle.model} {detail.vehicle.year}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Placa</p>
                  <p className="text-sm font-medium text-text-primary font-mono">{detail.vehicle.plate}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Descripcion del problema</p>
                  <p className="text-sm text-text-primary leading-relaxed">{detail.description}</p>
                </div>
                {categories.length > 0 && (
                  <div className="sm:col-span-2">
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Categorias</p>
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((cat) => (
                        <span key={cat} className={`inline-flex items-center h-[22px] px-[9px] rounded-full text-[12px] font-semibold ${CATEGORY_COLORS[cat]?.bg ?? 'bg-brand-orange/10'} ${CATEGORY_COLORS[cat]?.text ?? 'text-brand-orange'}`}>
                          {SERVICE_CATEGORY_LABELS[cat] || cat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {detail.preferredDate && (
                  <div>
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Fecha preferida del cliente</p>
                    <p className="text-sm text-text-primary font-mono">{formatDate(detail.preferredDate)}</p>
                  </div>
                )}
                {detail.availabilityText && (
                  <div className="sm:col-span-2">
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Disponibilidad del cliente</p>
                    <p className="text-sm text-text-primary">{detail.availabilityText}</p>
                  </div>
                )}
                <div>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Fecha de solicitud</p>
                  <p className="text-sm text-text-primary font-mono">{formatDate(detail.createdAt)}</p>
                </div>
                {detail.status === 'TAKEN' && (
                  <div>
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Llegada del cliente</p>
                    <p className="text-sm text-text-primary">
                      {detail.clientArrived ? 'Confirmada' : 'Pendiente'}
                    </p>
                  </div>
                )}
              </div>
            </Card>

            {/* Fotos / video adjuntos a la solicitud */}
            {detail.photos && detail.photos.length > 0 && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-3">Fotos y video del cliente</h2>
                <div className="flex flex-wrap gap-2">
                  {detail.photos.map((p) =>
                    p.type === 'VIDEO' ? (
                      <video key={p.id} src={p.url} controls className="w-48 h-32 rounded-btn bg-black object-cover" />
                    ) : (
                      <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
                        <img src={p.url} alt="Adjunto de la solicitud" className="w-24 h-24 rounded-btn object-cover border border-surface-border" />
                      </a>
                    ),
                  )}
                </div>
              </Card>
            )}

            {actionError && (
              <Card>
                <div className="text-center py-3 text-red-600 text-sm">{actionError}</div>
              </Card>
            )}

            {/* PENDING: already responded/declined by this workshop */}
            {detail.status === 'PENDING' && ownResponse && ownResponse.declined && (
              <Card>
                <h2 className="text-base font-semibold text-text-primary mb-1">Rechazaste esta solicitud</h2>
                <p className="text-sm text-text-secondary">
                  <span className="font-medium text-text-primary">Motivo:</span> {ownResponse.declineReason}
                </p>
              </Card>
            )}

            {detail.status === 'PENDING' && ownResponse && !ownResponse.declined && (
              <Card>
                <h2 className="text-base font-semibold text-text-primary mb-1">Ya enviaste tu propuesta</h2>
                <p className="text-sm text-text-secondary mb-3">
                  El cliente esta revisando las propuestas de los talleres. Te notificaremos si te selecciona.
                </p>
                <div className="grid sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1">Precio estimado</p>
                    <p className="text-text-primary font-semibold">{formatCurrency(ownResponse.estimatedPrice ?? '0')}</p>
                  </div>
                  {ownResponse.proposedDate && (
                    <div>
                      <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1">Fecha propuesta</p>
                      <p className="text-text-primary">{formatDate(ownResponse.proposedDate)}</p>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* PENDING: Propose date form + decline + legacy take button */}
            {detail.status === 'PENDING' && !ownResponse && (
              <>
                <Card>
                  <h2 className="text-base font-semibold text-text-primary mb-1">Proponer fecha y precio</h2>
                  <p className="text-sm text-text-secondary mb-5">
                    Enviale una propuesta al cliente. El podra comparar propuestas de diferentes talleres y elegir una.
                  </p>
                  <form onSubmit={handlePropose} className="space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="estimated-price" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                        Precio estimado (COP)
                      </label>
                      <input
                        id="estimated-price"
                        type="text"
                        inputMode="decimal"
                        value={estimatedPrice}
                        onChange={(e) => setEstimatedPrice(e.target.value)}
                        placeholder="150000.00"
                        className={inputClasses(!!proposeErrors.price)}
                      />
                      {proposeErrors.price && <p className="text-sm text-red-600">{proposeErrors.price}</p>}
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="proposed-date" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                        Fecha propuesta
                      </label>
                      <input
                        id="proposed-date"
                        type="date"
                        value={proposedDate}
                        onChange={(e) => setProposedDate(e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className={inputClasses(!!proposeErrors.date)}
                      />
                      {proposeErrors.date && <p className="text-sm text-red-600">{proposeErrors.date}</p>}
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="time-slot" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                        Franja horaria <span className="text-text-secondary/70 font-normal normal-case">(opcional)</span>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {['7:00 - 9:00 AM', '9:00 - 11:00 AM', '11:00 AM - 1:00 PM', '2:00 - 4:00 PM', '4:00 - 6:00 PM'].map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setTimeSlot(timeSlot === slot ? '' : slot)}
                            className={`h-9 px-3.5 rounded-full text-[13px] font-medium border transition-all duration-200 ${
                              timeSlot === slot
                                ? 'bg-brand-navy text-white border-brand-navy shadow-sm'
                                : 'bg-white text-text-secondary border-surface-border hover:border-brand-navy hover:text-brand-navy'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                      <input
                        id="time-slot"
                        type="text"
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        maxLength={100}
                        placeholder="O escribe una franja personalizada..."
                        className={`${inputClasses(false)} mt-2`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="propose-comment" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                        Comentario <span className="text-text-secondary/70 font-normal normal-case">(opcional)</span>
                      </label>
                      <textarea
                        id="propose-comment"
                        value={proposeComment}
                        onChange={(e) => setProposeComment(e.target.value)}
                        rows={2}
                        maxLength={1000}
                        className={textareaClasses(false)}
                        placeholder="Informacion adicional para el cliente..."
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {actionLoading ? 'Enviando...' : 'Enviar propuesta'}
                    </button>
                  </form>
                </Card>

                <Card>
                  <div className="flex items-center justify-between mb-1">
                    <h2 className="text-base font-semibold text-text-primary">¿No puedes atender esta solicitud?</h2>
                    {!showDeclineForm && (
                      <Button variant="outline" size="sm" onClick={() => setShowDeclineForm(true)}>
                        Rechazar
                      </Button>
                    )}
                  </div>
                  {showDeclineForm && (
                    <form onSubmit={handleDecline} className="space-y-3 mt-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="decline-reason" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                            Motivo del rechazo
                          </label>
                          <span className={`text-xs ${declineReason.length > DECLINE_REASON_MAX ? 'text-red-600 font-medium' : 'text-text-secondary'}`}>
                            {declineReason.length}/{DECLINE_REASON_MAX}
                          </span>
                        </div>
                        <textarea
                          id="decline-reason"
                          value={declineReason}
                          onChange={(e) => setDeclineReason(e.target.value)}
                          rows={3}
                          maxLength={DECLINE_REASON_MAX}
                          className={textareaClasses(!!declineError)}
                          placeholder="Ej: No contamos con disponibilidad esta semana..."
                        />
                        {declineError && <p className="text-sm text-red-600">{declineError}</p>}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={actionLoading}
                          className="h-[42px] px-5 bg-red-600 text-white font-semibold text-sm rounded-btn hover:bg-red-700 active:scale-[0.98] transition-all disabled:opacity-50"
                        >
                          {actionLoading ? 'Rechazando...' : 'Confirmar rechazo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowDeclineForm(false); setDeclineReason(''); setDeclineError(''); }}
                          className="h-[42px] px-5 text-sm text-text-secondary hover:text-text-primary transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}
                </Card>

                <Card>
                  <h2 className="text-base font-semibold text-text-primary mb-1">Tomar solicitud directamente</h2>
                  <p className="text-sm text-text-secondary mb-4">
                    Si ya coordinaste con el cliente, puedes tomar la solicitud directamente para iniciar el diagnostico.
                  </p>
                  <Button variant="outline" onClick={handleTake} loading={actionLoading}>
                    Tomar solicitud
                  </Button>
                </Card>
              </>
            )}

            {/* TAKEN: Diagnosis form with parts + services */}
            {detail.status === 'TAKEN' && (
              <Card>
                <h2 className="text-base font-semibold text-text-primary mb-4">Registrar diagnostico</h2>
                <form onSubmit={handleDiagnose} className="space-y-5">
                  <div className="space-y-1.5">
                    <label htmlFor="findings" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                      Hallazgos
                    </label>
                    <textarea
                      id="findings"
                      value={findings}
                      onChange={(e) => setFindings(e.target.value)}
                      rows={4}
                      maxLength={5000}
                      className={textareaClasses(!!formErrors.findings)}
                      placeholder="Describe los hallazgos del diagnostico..."
                    />
                    <div className="flex justify-between">
                      {formErrors.findings ? <p className="text-sm text-red-600">{formErrors.findings}</p> : <span />}
                      <span className="text-xs text-text-secondary">{findings.length}/5000</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="recommendation" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                      Recomendacion
                    </label>
                    <textarea
                      id="recommendation"
                      value={recommendation}
                      onChange={(e) => setRecommendation(e.target.value)}
                      rows={4}
                      maxLength={2000}
                      className={textareaClasses(!!formErrors.recommendation)}
                      placeholder="Que recomiendas para el vehiculo..."
                    />
                    <div className="flex justify-between">
                      {formErrors.recommendation ? <p className="text-sm text-red-600">{formErrors.recommendation}</p> : <span />}
                      <span className="text-xs text-text-secondary">{recommendation.length}/2000</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="estimated-hours" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                      Horas estimadas <span className="text-text-secondary/70 font-normal normal-case">(opcional)</span>
                    </label>
                    <input
                      id="estimated-hours"
                      type="number"
                      min={0}
                      step="0.5"
                      value={estimatedHours}
                      onChange={(e) => setEstimatedHours(e.target.value)}
                      placeholder="Ej: 3.5"
                      className={`max-w-[160px] ${inputClasses(!!formErrors.estimatedHours)}`}
                    />
                    {formErrors.estimatedHours && <p className="text-sm text-red-600">{formErrors.estimatedHours}</p>}
                  </div>

                  {/* Services section */}
                  <div className="space-y-3">
                    <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                      Servicios identificados <span className="text-text-secondary/70 font-normal normal-case">(opcional)</span>
                    </label>
                    {services.length > 0 && (
                      <div className="space-y-2">
                        {services.map((service, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={service.name}
                              onChange={(e) => updateService(index, e.target.value)}
                              placeholder="Ej: Cambio de balatas"
                              maxLength={200}
                              className={`flex-1 ${inputClasses(false)}`}
                            />
                            <button
                              type="button"
                              onClick={() => removeService(index)}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-btn transition-colors"
                              aria-label="Eliminar servicio"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={addService}
                      className="h-10 w-full border-dashed border border-[#C5CCD8] rounded-btn text-sm text-text-secondary hover:border-brand-navy hover:text-brand-navy transition-colors"
                    >
                      + Agregar servicio
                    </button>
                  </div>

                  {/* Parts section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">
                        Repuestos necesarios <span className="text-text-secondary/70 font-normal normal-case">(opcional)</span>
                      </label>
                    </div>
                    {parts.length > 0 && (
                      <div className="space-y-2">
                        {parts.map((part, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={part.name}
                              onChange={(e) => updatePart(index, 'name', e.target.value)}
                              placeholder="Nombre del repuesto"
                              maxLength={200}
                              className={`flex-1 ${inputClasses(false)}`}
                            />
                            <input
                              type="number"
                              value={part.quantity}
                              onChange={(e) => updatePart(index, 'quantity', Math.max(1, parseInt(e.target.value) || 1))}
                              min={1}
                              className={`w-20 text-center ${inputClasses(false)}`}
                            />
                            <button
                              type="button"
                              onClick={() => removePart(index)}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-btn transition-colors"
                              aria-label="Eliminar repuesto"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={addPart}
                      className="h-10 w-full border-dashed border border-[#C5CCD8] rounded-btn text-sm text-text-secondary hover:border-brand-navy hover:text-brand-navy transition-colors"
                    >
                      + Agregar repuesto
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {actionLoading ? 'Registrando...' : 'Registrar diagnostico'}
                  </button>
                </form>
              </Card>
            )}

            {/* DIAGNOSED: Show results */}
            {detail.status === 'DIAGNOSED' && detail.diagnosis && (
              <Card>
                <h2 className="text-base font-semibold text-text-primary mb-4">Diagnostico registrado</h2>
                <div className="divide-y divide-surface-border">
                  <div className="pb-4">
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Hallazgos</p>
                    <p className="text-sm text-text-primary whitespace-pre-wrap leading-relaxed">{detail.diagnosis.findings}</p>
                  </div>
                  <div className="py-4">
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Recomendacion</p>
                    <p className="text-sm text-text-primary whitespace-pre-wrap leading-relaxed">{detail.diagnosis.recommendation}</p>
                  </div>
                  {detail.diagnosis.estimatedHours != null && (
                    <div className="py-4">
                      <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Horas estimadas</p>
                      <p className="text-sm text-text-primary">{detail.diagnosis.estimatedHours}</p>
                    </div>
                  )}
                  {detail.diagnosis.services && detail.diagnosis.services.length > 0 && (
                    <div className="py-4">
                      <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-2">Servicios</p>
                      <ul className="list-disc list-inside text-sm text-text-primary space-y-0.5">
                        {detail.diagnosis.services.map((s, i) => <li key={i}>{s.name}</li>)}
                      </ul>
                    </div>
                  )}
                  {detail.diagnosis.parts && detail.diagnosis.parts.length > 0 && (
                    <div className="pt-4">
                      <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-3">Repuestos</p>
                      <div className="border border-surface-border rounded-btn overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-[#FAFBFC] border-b border-surface-border">
                              <th className="text-left px-4 py-2.5 text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Repuesto</th>
                              <th className="text-right px-4 py-2.5 text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Cantidad</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.diagnosis.parts.map((part, i) => (
                              <tr key={i} className="border-b border-surface-border last:border-b-0">
                                <td className="px-4 py-2.5 text-text-primary">{part.name}</td>
                                <td className="px-4 py-2.5 text-text-primary text-right font-mono">{part.quantity}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* EXPIRED */}
            {detail.status === 'EXPIRED' && (
              <Card>
                <div className="text-center py-4 text-text-secondary text-sm">
                  Esta solicitud ha expirado y ya no puede ser atendida.
                </div>
              </Card>
            )}
          </div>
        );
      })()}
    </DashboardLayout>
  );
}
