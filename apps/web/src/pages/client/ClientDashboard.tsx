import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, Badge, Button, Input, AnimatedList, AnimatedListItem, StatusBadge, SkeletonCard, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';

const clientNav = [
  { label: 'Inicio', href: '/client', icon: 'home' },
  { label: 'Vehiculos', href: '/client/vehicles', icon: 'car' },
  { label: 'Servicios', href: '/client/services', icon: 'clipboard' },
  { label: 'Facturas', href: '/client/invoices', icon: 'file-text' },
  { label: 'Mi perfil', href: '/client/profile', icon: 'user' },
];

interface CategoryOption {
  value: string;
  label: string;
  icon: string;
}

interface CategoryGroup {
  title: string;
  items: CategoryOption[];
}

const SERVICE_CATEGORY_GROUPS: CategoryGroup[] = [
  {
    title: 'Mantenimiento preventivo basico',
    items: [
      { value: 'OIL_CHANGE', label: 'Cambio de aceite', icon: '🛢️' },
      { value: 'TIRES', label: 'Llantas', icon: '🛞' },
      { value: 'BATTERY', label: 'Bateria', icon: '🔋' },
      { value: 'TECH_INSPECTION', label: 'Tecnomecanica', icon: '📋' },
    ],
  },
  {
    title: 'Mantenimiento correctivo y profundo',
    items: [
      { value: 'BRAKES', label: 'Frenos', icon: '🛑' },
      { value: 'SUSPENSION', label: 'Suspension', icon: '🔧' },
      { value: 'ENGINE', label: 'Motor', icon: '🔩' },
      { value: 'ELECTRICAL', label: 'Electrico', icon: '⚡' },
      { value: 'BODYWORK', label: 'Carroceria', icon: '🚗' },
      { value: 'COOLING_SYSTEM', label: 'Sistema de enfriamiento', icon: '❄️' },
    ],
  },
  {
    title: 'Diagnostico',
    items: [
      { value: 'OTHER', label: 'No se que tiene mi vehiculo', icon: '❓' },
    ],
  },
];

const MAX_CATEGORIES = 8;
const MAX_PHOTOS = 5;
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 25 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime'];
const DESCRIPTION_MAX = 200;
const AVAILABILITY_MAX = 200;

interface KpiData {
  vehicles: number;
  legalAlerts: number;
  activeServices: number;
}

interface Vehicle {
  id: string;
  brand: string;
  model: string;
  plate: string;
}

interface RecentDiagnostic {
  id: string;
  description: string;
  status: string;
  createdAt: string;
  vehicle: { brand: string; model: string; plate: string };
}

interface SelectedPhoto {
  file: File;
  previewUrl: string;
}

function formatFileSize(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ClientDashboard() {
  const navigate = useNavigate();
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [recentActivity, setRecentActivity] = useState<RecentDiagnostic[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit/delete state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  // New diagnostic form
  const [showForm, setShowForm] = useState(false);
  const [formVehicleId, setFormVehicleId] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategories, setFormCategories] = useState<string[]>([]);
  const [formAvailability, setFormAvailability] = useState('');
  const [formPreferredDate, setFormPreferredDate] = useState('');
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const fetchData = useCallback(async () => {
    const results = await Promise.allSettled([
      api.get<{ data: Vehicle[]; total: number }>('/vehicles'),
      api.get<{ data: RecentDiagnostic[]; total: number }>('/diagnostics', { limit: '10' }),
      api.get<{ total: number; unread: number }>('/notifications', { unread: 'true' }),
    ]);

    const vehiclesRes = results[0].status === 'fulfilled' ? results[0].value : null;
    const vehiclesTotal = vehiclesRes?.total ?? 0;
    const vehiclesList = vehiclesRes?.data ?? [];
    const diagData = results[1].status === 'fulfilled' ? results[1].value.data : [];
    const activeServices = diagData.filter((d) => d.status === 'PENDING' || d.status === 'IN_PROGRESS').length;

    setKpis({
      vehicles: vehiclesTotal,
      legalAlerts: 0,
      activeServices,
    });
    setVehicles(vehiclesList);
    setRecentActivity(diagData);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleEdit(diagId: string) {
    if (!editDescription.trim()) return;
    setEditSaving(true);
    setActionError('');
    try {
      await api.patch(`/diagnostics/${diagId}`, { description: editDescription.trim() });
      setEditingId(null);
      fetchData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al editar');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(diagId: string) {
    if (!window.confirm('¿Seguro que deseas eliminar esta solicitud? Esta acción no se puede deshacer.')) return;
    setDeletingId(diagId);
    setActionError('');
    try {
      await api.delete(`/diagnostics/${diagId}`);
      fetchData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al eliminar');
    } finally {
      setDeletingId(null);
    }
  }

  function toggleCategory(value: string) {
    setFormCategories((prev) => {
      if (prev.includes(value)) return prev.filter((v) => v !== value);
      if (prev.length >= MAX_CATEGORIES) return prev;
      return [...prev, value];
    });
  }

  function resetForm() {
    setFormVehicleId('');
    setFormDescription('');
    setFormCategories([]);
    setFormAvailability('');
    setFormPreferredDate('');
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPhotos([]);
    setVideo(null);
    setFileError('');
    setFormError('');
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  }

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setFileError('');
    const accepted: SelectedPhoto[] = [];
    let rejection = '';

    for (const file of files) {
      if (photos.length + accepted.length >= MAX_PHOTOS) {
        rejection = `Solo puedes adjuntar hasta ${MAX_PHOTOS} fotos.`;
        break;
      }
      if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
        rejection = `"${file.name}" no es una imagen valida (solo JPG, PNG o WEBP).`;
        continue;
      }
      if (file.size > MAX_PHOTO_SIZE) {
        rejection = `"${file.name}" excede el tamaño maximo de 5 MB (${formatFileSize(file.size)}).`;
        continue;
      }
      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }

    if (accepted.length > 0) setPhotos((prev) => [...prev, ...accepted]);
    if (rejection) setFileError(rejection);
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  function handleVideoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFileError('');
    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      setFileError('El video debe ser MP4 o MOV.');
      return;
    }
    if (file.size > MAX_VIDEO_SIZE) {
      setFileError(`El video excede el tamaño maximo de 25 MB (${formatFileSize(file.size)}).`);
      return;
    }
    setVideo(file);
  }

  function removeVideo() {
    setVideo(null);
  }

  async function handleSubmitDiagnostic(e: React.FormEvent) {
    e.preventDefault();
    if (formSubmitting) return;

    if (!formVehicleId) {
      setFormError('Selecciona un vehiculo');
      return;
    }
    const description = formDescription.trim();
    if (!description) {
      setFormError('Describe el problema');
      return;
    }
    if (description.length > DESCRIPTION_MAX) {
      setFormError(`La descripcion no puede exceder ${DESCRIPTION_MAX} caracteres`);
      return;
    }
    if (formAvailability.trim().length > AVAILABILITY_MAX) {
      setFormError(`La disponibilidad no puede exceder ${AVAILABILITY_MAX} caracteres`);
      return;
    }
    if (formCategories.length === 0) {
      setFormError('Selecciona al menos un tipo de servicio');
      return;
    }

    setFormSubmitting(true);
    setFormError('');
    try {
      const photoUrls: string[] = [];
      for (const p of photos) {
        const uploaded = await api.upload<{ url: string }>('/uploads', p.file, 'diagnostics');
        photoUrls.push(uploaded.url);
      }

      let videoUrl: string | undefined;
      if (video) {
        const uploaded = await api.upload<{ url: string }>('/uploads', video, 'diagnostics');
        videoUrl = uploaded.url;
      }

      await api.post('/diagnostics', {
        vehicleId: formVehicleId,
        description,
        serviceCategories: formCategories,
        availabilityText: formAvailability.trim() || undefined,
        preferredDate: formPreferredDate || undefined,
        ...(photoUrls.length > 0 && { photoUrls }),
        ...(videoUrl && { videoUrl }),
      });
      resetForm();
      setShowForm(false);
      fetchData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al crear solicitud');
    } finally {
      setFormSubmitting(false);
    }
  }

  const kpiItems = [
    { label: 'Vehiculos registrados', value: kpis?.vehicles ?? 0, variant: 'info' as const, badge: 'Al dia' },
    { label: 'Alertas legales', value: kpis?.legalAlerts ?? 0, variant: 'warning' as const, badge: 'Proximamente' },
    { label: 'Servicios activos', value: kpis?.activeServices ?? 0, variant: 'success' as const, badge: 'Al dia' },
  ];

  return (

    <DashboardLayout roleName="Cliente" navItems={clientNav}>
      <h1 className="text-xl font-bold text-text-primary mb-4">Mi panel</h1>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {kpiItems.map((kpi) => (
          <Card key={kpi.label} padding="sm">
            <p className="text-xs text-text-secondary">{kpi.label}</p>
            {loading ? (
              <div className="animate-pulse h-8 bg-surface-border rounded w-12 mt-1" />
            ) : (
              <p className="text-2xl font-bold text-text-primary mt-1">{kpi.value}</p>
            )}
            <Badge variant={kpi.variant} className="mt-2">{kpi.badge}</Badge>
          </Card>
        ))}
      </div>

      {/* New diagnostic form */}
      <Card className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-text-primary">Nueva solicitud de diagnostico</h2>
          <Button
            variant={showForm ? 'ghost' : 'primary'}
            size="sm"
            onClick={() => { setShowForm(!showForm); if (!showForm) resetForm(); }}
          >
            {showForm ? 'Cancelar' : 'Nueva solicitud'}
          </Button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmitDiagnostic} className="space-y-4">
            {formError && (
              <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-btn">{formError}</div>
            )}

            <div className="space-y-1">
              <label htmlFor="vehicle-select" className="block text-sm font-medium text-text-primary">
                Vehiculo
              </label>
              {vehicles.length === 0 ? (
                <p className="text-sm text-text-secondary">
                  No tienes vehiculos registrados.{' '}
                  <button type="button" onClick={() => navigate('/client/vehicles/new')} className="text-brand-orange underline">
                    Registra uno
                  </button>
                </p>
              ) : (
                <select
                  id="vehicle-select"
                  value={formVehicleId}
                  onChange={(e) => setFormVehicleId(e.target.value)}
                  className="w-full px-3 py-2 min-h-[44px] rounded-btn border border-surface-border text-text-primary text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                >
                  <option value="">Selecciona un vehiculo</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.brand} {v.model} — {v.plate}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="description" className="block text-sm font-medium text-text-primary">
                  Descripcion del problema
                </label>
                <span className={`text-xs ${formDescription.length > DESCRIPTION_MAX ? 'text-red-600 font-medium' : 'text-text-secondary'}`}>
                  {formDescription.length}/{DESCRIPTION_MAX}
                </span>
              </div>
              <textarea
                id="description"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={3}
                maxLength={DESCRIPTION_MAX}
                className="w-full px-3 py-2 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                placeholder="Describe el problema que presenta tu vehiculo..."
              />
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-text-primary">
                Tipo de servicio <span className="text-text-secondary font-normal">(selecciona al menos uno, maximo {MAX_CATEGORIES})</span>
              </label>
              {SERVICE_CATEGORY_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">{group.title}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {group.items.map((cat) => {
                      const selected = formCategories.includes(cat.value);
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => toggleCategory(cat.value)}
                          aria-pressed={selected}
                          className={`
                            flex items-center gap-2 px-3 py-2 rounded-btn border text-sm text-left
                            transition-all duration-150
                            ${selected
                              ? 'border-brand-orange bg-brand-orange/10 text-brand-orange font-medium ring-1 ring-brand-orange/30'
                              : 'border-surface-border text-text-primary hover:border-brand-orange/40 hover:bg-surface-muted'}
                          `}
                        >
                          <span className="text-base leading-none">{cat.icon}</span>
                          <span className="truncate">{cat.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="availability" className="block text-sm font-medium text-text-primary">
                  Disponibilidad <span className="text-text-secondary font-normal">(opcional)</span>
                </label>
                <span className={`text-xs ${formAvailability.length > AVAILABILITY_MAX ? 'text-red-600 font-medium' : 'text-text-secondary'}`}>
                  {formAvailability.length}/{AVAILABILITY_MAX}
                </span>
              </div>
              <textarea
                id="availability"
                value={formAvailability}
                onChange={(e) => setFormAvailability(e.target.value)}
                rows={2}
                maxLength={AVAILABILITY_MAX}
                className="w-full px-3 py-2 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange transition-colors duration-200"
                placeholder="Ej: Disponible lunes a viernes de 8am a 12m..."
              />
            </div>

            <div className="space-y-1">
              <Input
                label="Fecha preferida (opcional)"
                type="date"
                value={formPreferredDate}
                onChange={(e) => setFormPreferredDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            {/* Photos + video */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-text-primary">
                Fotos y video <span className="text-text-secondary font-normal">(opcional, hasta {MAX_PHOTOS} fotos y 1 video)</span>
              </label>

              {fileError && (
                <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-btn">{fileError}</div>
              )}

              <div className="flex flex-wrap gap-2">
                {photos.map((p, i) => (
                  <div key={p.previewUrl} className="relative w-20 h-20">
                    <img src={p.previewUrl} alt={`Foto ${i + 1}`} className="w-20 h-20 rounded-btn object-cover border border-surface-border" />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      aria-label="Quitar foto"
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-text-primary text-white flex items-center justify-center text-xs leading-none hover:bg-red-600 transition-colors"
                    >
                      ×
                    </button>
                  </div>
                ))}

                {photos.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="w-20 h-20 rounded-btn border-dashed border-2 border-surface-border flex flex-col items-center justify-center text-text-secondary hover:border-brand-orange/50 hover:text-brand-orange transition-colors text-xs gap-1"
                  >
                    <span className="text-lg leading-none">+</span>
                    Foto
                  </button>
                )}
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handlePhotoSelect}
                className="hidden"
              />

              {video ? (
                <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-btn border border-surface-border">
                  <span className="text-sm text-text-primary truncate">🎬 {video.name} ({formatFileSize(video.size)})</span>
                  <button type="button" onClick={removeVideo} className="text-sm text-red-600 hover:text-red-700 flex-shrink-0">
                    Quitar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full h-10 rounded-btn border-dashed border-2 border-surface-border text-sm text-text-secondary hover:border-brand-orange/50 hover:text-brand-orange transition-colors"
                >
                  + Agregar video (opcional, maximo 25 MB)
                </button>
              )}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/quicktime"
                onChange={handleVideoSelect}
                className="hidden"
              />
            </div>

            <Button type="submit" loading={formSubmitting} disabled={vehicles.length === 0}>
              Enviar solicitud
            </Button>
          </form>
        )}
      </Card>

      {/* Recent activity */}
      <Card>
        <h2 className="font-semibold text-text-primary mb-3">Actividad reciente</h2>
        {loading ? (
          <div className="space-y-3">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : recentActivity.length === 0 ? (
          <EmptyState
            icon="clipboard"
            title="Sin actividad"
            description="No hay actividad reciente. Crea una solicitud de diagnostico para empezar."
            action={{ label: 'Nueva solicitud', onClick: () => setShowForm(true) }}
          />
        ) : (
          <div>
            {actionError && (
              <div className="px-1 py-2 text-sm text-red-600 mb-2">{actionError}</div>
            )}
            <AnimatedList className="divide-y divide-surface-border">
              {recentActivity.map((d) => (
                <AnimatedListItem key={d.id}>
                  <div className="py-3 px-1">
                    {editingId === d.id ? (
                      <div className="space-y-2">
                        <p className="text-xs text-text-secondary">{d.vehicle?.brand} {d.vehicle?.model} — {d.vehicle?.plate}</p>
                        <Input
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Descripcion de la solicitud"
                          maxLength={DESCRIPTION_MAX}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" loading={editSaving} onClick={() => handleEdit(d.id)}>Guardar</Button>
                          <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>Cancelar</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/client/diagnostics/${d.id}`)}
                          className="min-w-0 flex-1 text-left hover:bg-surface-muted/50 -mx-1 px-1 rounded transition-colors"
                        >
                          <p className="text-sm font-medium text-text-primary truncate">
                            {d.vehicle?.brand} {d.vehicle?.model} — {d.vehicle?.plate}
                          </p>
                          <p className="text-xs text-text-secondary truncate">{d.description}</p>
                        </button>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {d.status === 'PENDING' && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => { setEditingId(d.id); setEditDescription(d.description); }}
                              >
                                Editar
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                loading={deletingId === d.id}
                                onClick={() => handleDelete(d.id)}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                Eliminar
                              </Button>
                            </>
                          )}
                          <StatusBadge status={d.status as 'PENDING' | 'TAKEN' | 'DIAGNOSED' | 'EXPIRED'} />
                        </div>
                      </div>
                    )}
                  </div>
                </AnimatedListItem>
              ))}
            </AnimatedList>
          </div>
        )}
      </Card>
    </DashboardLayout>

  );
}
