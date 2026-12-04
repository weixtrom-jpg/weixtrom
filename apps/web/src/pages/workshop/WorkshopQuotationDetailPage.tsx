import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/layouts';
import { Card, Badge, Button, Input, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { workshopNav } from '@/constants/workshop-nav';

type QuotationStatus = 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED';
type ItemType = 'SERVICE' | 'PART';

interface QuotationItem {
  id: string;
  type: ItemType;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

interface QuotationDetail {
  id: string;
  shortId?: string;
  status: QuotationStatus;
  description: string;
  subtotal: number;
  tax: number;
  total: number;
  rejectionReason?: string;
  clientComment?: string;
  diagnosticRequest?: {
    description: string;
    vehicle: { brand: string; model: string; year: number; plate: string };
    client?: { firstName?: string; lastName?: string };
    diagnosis?: { findings: string; recommendation?: string };
  };
  items: QuotationItem[];
  supplierQuoteRequests?: {
    id: string;
    partName: string;
    quantity: number;
    status: string;
    responses: { id: string; supplier: { id: string; name: string }; price: number | string; deliveryDays?: number }[];
  }[];
  createdAt: string;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
}

interface ItemFormData {
  type: ItemType;
  description: string;
  quantity: string;
  unitPrice: string;
}

const EMPTY_ITEM_FORM: ItemFormData = { type: 'SERVICE', description: '', quantity: '1', unitPrice: '' };

const inputFocusClasses = 'focus:border-brand-navy focus:ring-[3px] focus:ring-brand-navy/[0.12] focus:outline-none';

export function WorkshopQuotationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<QuotationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Item form state
  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState<ItemFormData>(EMPTY_ITEM_FORM);
  const [itemFormErrors, setItemFormErrors] = useState<Partial<Record<keyof ItemFormData, string>>>({});
  const [itemSubmitting, setItemSubmitting] = useState(false);
  const [itemError, setItemError] = useState('');

  // Action states
  const [sendLoading, setSendLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);

  // Supplier quote request
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [supplierPartName, setSupplierPartName] = useState('');
  const [supplierQuantity, setSupplierQuantity] = useState('1');
  const [suppliers, setSuppliers] = useState<{ id: string; name: string }[]>([]);
  const [selectedSupplierIds, setSelectedSupplierIds] = useState<string[]>([]);
  const [supplierLoading, setSupplierLoading] = useState(false);
  const [supplierError, setSupplierError] = useState('');
  const [supplierSuccess, setSupplierSuccess] = useState('');


  const fetchDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get<QuotationDetail>(`/quotations/${id}`);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la cotizacion');
    } finally {
      setLoading(false);
    }
  }, [id]);


  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  function openAddForm() {
    setEditingItemId(null);
    setItemForm(EMPTY_ITEM_FORM);
    setItemFormErrors({});
    setItemError('');
    setShowItemForm(true);
  }

  function openEditForm(item: QuotationItem) {
    setEditingItemId(item.id);
    setItemForm({
      type: item.type,
      description: item.description,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
    });
    setItemFormErrors({});
    setItemError('');
    setShowItemForm(true);
  }

  function closeItemForm() {
    setShowItemForm(false);
    setEditingItemId(null);
    setItemForm(EMPTY_ITEM_FORM);
    setItemFormErrors({});
    setItemError('');
  }

  function validateItemForm(): boolean {
    const errors: Partial<Record<keyof ItemFormData, string>> = {};
    if (!itemForm.description.trim()) errors.description = 'La descripcion es requerida';
    const qty = parseInt(itemForm.quantity, 10);
    if (isNaN(qty) || qty < 1) errors.quantity = 'Cantidad minima: 1';
    const price = parseFloat(itemForm.unitPrice);
    if (isNaN(price) || price < 0) errors.unitPrice = 'Precio invalido';
    setItemFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleItemSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !validateItemForm()) return;

    setItemSubmitting(true);
    setItemError('');
    const payload = {
      type: itemForm.type,
      description: itemForm.description.trim(),
      quantity: parseInt(itemForm.quantity, 10),
      unitPrice: parseFloat(itemForm.unitPrice),
    };

    try {
      if (editingItemId) {
        await api.patch(`/quotations/${id}/items/${editingItemId}`, payload);
      } else {
        await api.post(`/quotations/${id}/items`, payload);
      }
      closeItemForm();
      await fetchDetail();
    } catch (err) {
      setItemError(err instanceof Error ? err.message : 'Error al guardar el item');
    } finally {
      setItemSubmitting(false);
    }
  }

  async function handleDeleteItem(itemId: string) {
    if (!id) return;
    setDeletingItemId(itemId);
    setActionError('');
    try {
      await api.delete(`/quotations/${id}/items/${itemId}`);
      await fetchDetail();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al eliminar el item');
    } finally {
      setDeletingItemId(null);
    }
  }

  async function handleSend() {
    if (!id) return;
    setSendLoading(true);
    setActionError('');
    try {
      await api.patch(`/quotations/${id}/send`);
      await fetchDetail();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al enviar la cotizacion');
    } finally {
      setSendLoading(false);
    }
  }

  async function openSupplierModal() {
    setShowSupplierModal(true);
    setSupplierPartName('');
    setSupplierQuantity('1');
    setSelectedSupplierIds([]);
    setSupplierError('');
    setSupplierSuccess('');
    try {
      const res = await api.get<{ id: string; name: string }[]>('/supplier-quotes/suppliers');
      setSuppliers(Array.isArray(res) ? res : []);
    } catch {
      setSuppliers([]);
    }
  }

  function toggleSupplier(supplierId: string) {
    setSelectedSupplierIds((prev) =>
      prev.includes(supplierId) ? prev.filter((id) => id !== supplierId) : [...prev, supplierId],
    );
  }

  async function handleSupplierRequest() {
    if (!supplierPartName.trim()) { setSupplierError('Ingresa el nombre del repuesto'); return; }
    if (selectedSupplierIds.length === 0) { setSupplierError('Selecciona al menos un proveedor'); return; }

    setSupplierLoading(true);
    setSupplierError('');
    try {
      await api.post('/supplier-quotes/requests', {
        partName: supplierPartName.trim(),
        quantity: parseInt(supplierQuantity, 10) || 1,
        supplierIds: selectedSupplierIds,
        quotationId: id,
      });
      setSupplierSuccess('Solicitud enviada a los proveedores seleccionados.');
      await fetchDetail();
      setTimeout(() => { setShowSupplierModal(false); setSupplierSuccess(''); }, 2000);
    } catch (err) {
      setSupplierError(err instanceof Error ? err.message : 'Error al enviar solicitud');
    } finally {
      setSupplierLoading(false);
    }
  }

  const [selectingResponse, setSelectingResponse] = useState<string | null>(null);

  async function handleSelectSupplierResponse(req: any, response: any) {
    if (!id) return;
    setSelectingResponse(response.id);
    try {
      await api.post(`/quotations/${id}/items`, {
        type: 'PART',
        description: `${req.partName} (${response.supplier.name})`,
        quantity: req.quantity,
        unitPrice: Number(response.price),
      });
      await fetchDetail();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Error al agregar item');
    } finally {
      setSelectingResponse(null);
    }
  }

  const isDraft = detail?.status === 'DRAFT';
  const hasItems = (detail?.items?.length ?? 0) > 0;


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

      {loading && (
        <div className="animate-pulse space-y-3 p-4">
          <div className="h-4 bg-surface-border rounded w-1/3" />
            <div className="h-4 bg-surface-border rounded w-full" />
            <div className="h-4 bg-surface-border rounded w-2/3" />
        </div>
      )}

      {error && (
        <Card>
          <div className="text-center py-8 text-red-600 text-sm">{error}</div>
        </Card>
      )}

      {!loading && !error && detail && (() => {
        return (
          <div className="space-y-4">
            {/* Header */}
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h1 className="font-mono text-[20px] font-semibold text-brand-navy">
                      Cotizacion {detail.shortId || detail.id.slice(0, 8)}
                    </h1>
                    <StatusBadge status={detail.status} />
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1">Total</p>
                  <p className="font-mono text-[26px] font-bold text-brand-orange leading-none">
                    {formatCurrency(detail.total)}
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
                <div>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Vehiculo</p>
                  <p className="text-sm font-medium text-text-primary">
                    {detail.diagnosticRequest?.vehicle?.brand} {detail.diagnosticRequest?.vehicle?.model} {detail.diagnosticRequest?.vehicle?.year}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Placa</p>
                  <p className="text-sm font-medium text-text-primary font-mono">{detail.diagnosticRequest?.vehicle?.plate}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Fecha de creacion</p>
                  <p className="text-sm text-text-primary font-mono">{formatDate(detail.createdAt)}</p>
                </div>
                {detail.diagnosticRequest?.client && (
                  <div>
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Cliente</p>
                    <p className="text-sm font-medium text-text-primary">
                      {detail.diagnosticRequest.client.firstName} {detail.diagnosticRequest.client.lastName}
                    </p>
                  </div>
                )}
                {detail.description && (
                  <div className="sm:col-span-2">
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Descripcion de la cotizacion</p>
                    <p className="text-sm text-text-primary">{detail.description}</p>
                  </div>
                )}
              </div>
              {detail.diagnosticRequest?.description && (
                <div className="mt-4 p-3 bg-surface-muted/50 rounded-btn">
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em] mb-1.5">Solicitud del cliente</p>
                  <p className="text-sm text-text-primary whitespace-pre-wrap">{detail.diagnosticRequest.description}</p>
                </div>
              )}
              {detail.diagnosticRequest?.diagnosis && (
                <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-btn">
                  <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-[0.06em] mb-1.5">Diagnostico del taller</p>
                  <p className="text-sm text-text-primary whitespace-pre-wrap">{detail.diagnosticRequest.diagnosis.findings}</p>
                  {detail.diagnosticRequest.diagnosis.recommendation && (
                    <div className="mt-2">
                      <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-[0.06em] mb-1.5">Recomendacion</p>
                      <p className="text-sm text-text-primary whitespace-pre-wrap">{detail.diagnosticRequest.diagnosis.recommendation}</p>
                    </div>
                  )}
                </div>
              )}
            </Card>

            {/* Client comment */}
            {detail.clientComment && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-2">Comentario del cliente</h2>
                <p className="text-sm text-text-primary whitespace-pre-wrap">{detail.clientComment}</p>
              </Card>
            )}

            {/* Rejection reason */}
            {detail.status === 'REJECTED' && detail.rejectionReason && (
              <Card>
                <h2 className="font-semibold text-red-700 mb-2">Motivo de rechazo</h2>
                <p className="text-sm text-text-primary whitespace-pre-wrap">{detail.rejectionReason}</p>
              </Card>
            )}

            {/* Items table */}
            <Card padding="none">
              <div className="flex items-center justify-between px-4 py-3 sm:px-6">
                <h2 className="font-semibold text-text-primary">Items de la cotizacion</h2>
                {isDraft && (
                  <button
                    onClick={openAddForm}
                    disabled={showItemForm}
                    className="h-9 px-4 border-dashed border border-[#C5CCD8] rounded-btn text-sm text-text-secondary hover:border-brand-navy hover:text-brand-navy transition-colors disabled:opacity-50"
                  >
                    + Agregar item
                  </button>
                )}
              </div>

              {actionError && (
                <div className="px-4 sm:px-6 pb-3 text-red-600 text-sm">{actionError}</div>
              )}

              {/* Item form (inline) */}
              {showItemForm && (
                <div className="px-4 sm:px-6 pb-4 border-b border-surface-border">
                  <form onSubmit={handleItemSubmit} className="space-y-3">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label htmlFor="item-type" className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Tipo</label>
                        <select
                          id="item-type"
                          value={itemForm.type}
                          onChange={(e) => setItemForm((f) => ({ ...f, type: e.target.value as ItemType }))}
                          className={`w-full h-11 px-3 rounded-btn border border-surface-border text-text-primary text-sm bg-white ${inputFocusClasses} transition-all`}
                        >
                          <option value="SERVICE">Servicio</option>
                          <option value="PART">Repuesto</option>
                        </select>
                      </div>
                      <Input
                        label="Descripcion"
                        value={itemForm.description}
                        onChange={(e) => setItemForm((f) => ({ ...f, description: e.target.value }))}
                        placeholder="Descripcion del item"
                        error={itemFormErrors.description}
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Input
                        label="Cantidad"
                        type="number"
                        min="1"
                        step="1"
                        value={itemForm.quantity}
                        onChange={(e) => setItemForm((f) => ({ ...f, quantity: e.target.value }))}
                        error={itemFormErrors.quantity}
                      />
                      <Input
                        label="Precio unitario"
                        type="number"
                        min="0"
                        step="0.01"
                        value={itemForm.unitPrice}
                        onChange={(e) => setItemForm((f) => ({ ...f, unitPrice: e.target.value }))}
                        error={itemFormErrors.unitPrice}
                      />
                    </div>
                    {itemError && (
                      <div className="text-red-600 text-sm">{itemError}</div>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={itemSubmitting}
                        className="h-[46px] px-5 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                      >
                        {itemSubmitting ? 'Guardando...' : editingItemId ? 'Guardar cambios' : 'Agregar'}
                      </button>
                      <button
                        type="button"
                        onClick={closeItemForm}
                        className="h-[46px] px-5 text-sm text-text-secondary hover:text-text-primary transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {!hasItems ? (
                <div className="text-center py-8 text-text-secondary text-sm">
                  No hay items en esta cotizacion.{isDraft ? ' Agrega items para construir la cotizacion.' : ''}
                </div>
              ) : (
                <>
                  {/* Desktop items table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-surface-border bg-[#FAFBFC]">
                          <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Tipo</th>
                          <th className="text-left px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Descripcion</th>
                          <th className="text-right px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Cant.</th>
                          <th className="text-right px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">P. Unitario</th>
                          <th className="text-right px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Total</th>
                          {isDraft && <th className="text-right px-4 py-3 text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Acciones</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {detail.items.map((item) => (
                          <tr key={item.id} className="border-b border-surface-border last:border-b-0">
                            <td className="px-4 py-3">
                              <Badge variant={item.type === 'SERVICE' ? 'info' : 'warning'}>
                                {item.type === 'SERVICE' ? 'Servicio' : 'Repuesto'}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-text-primary">{item.description}</td>
                            <td className="px-4 py-3 text-right text-text-primary font-mono">{item.quantity}</td>
                            <td className="px-4 py-3 text-right text-text-primary font-mono">{formatCurrency(item.unitPrice)}</td>
                            <td className="px-4 py-3 text-right text-text-primary font-mono font-medium">{formatCurrency(item.total)}</td>
                            {isDraft && (
                              <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => openEditForm(item)}
                                    className="px-3 py-1.5 text-sm text-text-secondary hover:text-brand-navy transition-colors"
                                  >
                                    Editar
                                  </button>
                                  <button
                                    onClick={() => handleDeleteItem(item.id)}
                                    disabled={deletingItemId === item.id}
                                    className="px-3 py-1.5 text-sm text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                                  >
                                    {deletingItemId === item.id ? '...' : 'Eliminar'}
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile items */}
                  <div className="md:hidden divide-y divide-surface-border">
                    {detail.items.map((item) => (
                      <div key={item.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <Badge variant={item.type === 'SERVICE' ? 'info' : 'warning'}>
                              {item.type === 'SERVICE' ? 'Servicio' : 'Repuesto'}
                            </Badge>
                            <p className="text-sm text-text-primary mt-1">{item.description}</p>
                          </div>
                          <p className="text-sm font-mono font-medium text-text-primary whitespace-nowrap">
                            {formatCurrency(item.total)}
                          </p>
                        </div>
                        <div className="flex items-center justify-between text-xs text-text-secondary">
                          <span className="font-mono">{item.quantity} x {formatCurrency(item.unitPrice)}</span>
                          {isDraft && (
                            <div className="flex items-center gap-1">
                              <button onClick={() => openEditForm(item)} className="px-2 py-1 text-xs text-text-secondary hover:text-brand-navy transition-colors">
                                Editar
                              </button>
                              <button
                                onClick={() => handleDeleteItem(item.id)}
                                disabled={deletingItemId === item.id}
                                className="px-2 py-1 text-xs text-red-500 hover:text-red-700 transition-colors disabled:opacity-50"
                              >
                                {deletingItemId === item.id ? '...' : 'Eliminar'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>

            {/* Financial summary */}
            <Card>
              <h2 className="font-semibold text-text-primary mb-3">Resumen financiero</h2>
              <div className="space-y-2 max-w-xs ml-auto">
                <div className="flex justify-between text-sm">
                  <span className="text-text-secondary">Subtotal</span>
                  <span className="text-text-primary font-mono">{formatCurrency(detail.subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-text-secondary">IVA (19%)</span>
                  <span className="text-text-primary font-mono">{formatCurrency(detail.tax)}</span>
                </div>
                <div className="border-t border-surface-border pt-2 flex justify-between items-baseline">
                  <span className="text-text-primary font-bold text-[18px]">Total</span>
                  <span className="font-mono font-bold text-[18px] text-brand-orange">{formatCurrency(detail.total)}</span>
                </div>
              </div>
            </Card>

            {/* Supplier quote request */}
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-text-primary">Marketplace de proveedores</h2>
                  <p className="text-sm text-text-secondary mt-1">
                    Solicita precios de repuestos a los proveedores registrados.
                  </p>
                </div>
                <button
                  onClick={openSupplierModal}
                  className="h-[46px] px-5 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all"
                >
                  Solicitar a proveedores
                </button>
              </div>
            </Card>

            {/* Supplier modal */}
            {showSupplierModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div className="fixed inset-0 bg-black/40" onClick={() => !supplierLoading && setShowSupplierModal(false)} />
                <div className="relative bg-white rounded-card border border-surface-border shadow-lg w-full max-w-md p-6 space-y-4">
                  <h2 className="text-lg font-bold text-text-primary">Solicitar cotizacion a proveedores</h2>

                  {supplierSuccess ? (
                    <div className="text-center py-4">
                      <div className="text-green-600 font-medium">{supplierSuccess}</div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Repuesto / pieza</label>
                        <input
                          value={supplierPartName}
                          onChange={(e) => setSupplierPartName(e.target.value)}
                          placeholder="Ej: Bombillos delanteros Mazda CX30"
                          className={`w-full h-11 px-3 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 ${inputFocusClasses} transition-all`}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Cantidad</label>
                        <input
                          type="number"
                          min="1"
                          value={supplierQuantity}
                          onChange={(e) => setSupplierQuantity(e.target.value)}
                          className={`w-full h-11 px-3 rounded-btn border border-surface-border text-text-primary text-sm ${inputFocusClasses} transition-all`}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Proveedores</label>
                        {suppliers.length === 0 ? (
                          <p className="text-sm text-text-secondary">No hay proveedores registrados.</p>
                        ) : (
                          <div className="space-y-2 max-h-40 overflow-y-auto">
                            {suppliers.map((s) => (
                              <label key={s.id} className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={selectedSupplierIds.includes(s.id)}
                                  onChange={() => toggleSupplier(s.id)}
                                  className="rounded border-surface-border"
                                />
                                <span className="text-sm text-text-primary">{s.name}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>

                      {supplierError && <p className="text-red-600 text-sm">{supplierError}</p>}

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          onClick={() => setShowSupplierModal(false)}
                          disabled={supplierLoading}
                          className="h-[46px] px-5 border border-surface-border bg-white text-text-primary font-semibold text-sm rounded-btn hover:bg-surface-muted transition-colors disabled:opacity-50"
                        >
                          Cancelar
                        </button>
                        <button
                          onClick={handleSupplierRequest}
                          disabled={supplierLoading}
                          className="h-[46px] px-5 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                        >
                          {supplierLoading ? 'Enviando...' : 'Enviar solicitud'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Supplier requests & responses for THIS quotation */}
            {detail.supplierQuoteRequests && detail.supplierQuoteRequests.length > 0 && (
              <Card>
                <h2 className="font-semibold text-text-primary mb-3">Respuestas de proveedores</h2>
                <div className="space-y-4">
                  {detail.supplierQuoteRequests.map((req) => (
                    <div key={req.id} className="border border-surface-border rounded-btn p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                        <div>
                          <span className="text-sm font-bold text-text-primary">{req.partName}</span>
                          <span className="text-xs text-text-secondary ml-2 font-mono">x{req.quantity}</span>
                        </div>
                        <Badge variant={req.status === 'PENDING' ? 'warning' : req.status === 'FULLY_RESPONDED' ? 'success' : 'info'}>
                          {req.status === 'PENDING' ? 'Pendiente' : req.status === 'FULLY_RESPONDED' ? 'Respondida' : req.status === 'PARTIALLY_RESPONDED' ? 'Parcial' : req.status}
                        </Badge>
                      </div>
                      {req.responses && req.responses.length > 0 ? (
                        <div className="mt-2 space-y-2">
                          <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-[0.06em]">Ofertas recibidas</p>
                          {req.responses.map((r) => (
                            <div key={r.id} className="flex items-center justify-between bg-surface-muted/50 rounded-btn px-4 py-3 gap-3">
                              <span className="text-sm text-text-primary font-bold">{r.supplier.name}</span>
                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <span className="text-sm font-mono font-bold text-brand-orange">
                                    {formatCurrency(Number(r.price))}
                                  </span>
                                  {r.deliveryDays && (
                                    <span className="text-xs text-text-secondary ml-2 font-mono">({r.deliveryDays} dias)</span>
                                  )}
                                </div>
                                {isDraft && (
                                  <Button
                                    size="sm"
                                    loading={selectingResponse === r.id}
                                    onClick={() => handleSelectSupplierResponse(req, r)}
                                  >
                                    Agregar a cotizacion
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-text-secondary mt-1">Esperando respuestas de los proveedores...</p>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Actions */}
            {isDraft && (
              <Card>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-sm text-text-secondary">
                    {hasItems
                      ? 'Cuando la cotizacion este lista, enviala al cliente para su aprobacion.'
                      : 'Agrega al menos un item antes de enviar la cotizacion.'}
                  </p>
                  <button
                    onClick={handleSend}
                    disabled={sendLoading || !hasItems}
                    className="h-[46px] px-6 bg-brand-orange text-white font-semibold text-sm rounded-btn shadow-[0_1px_2px_rgba(255,107,53,0.4)] hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {sendLoading ? 'Enviando...' : 'Enviar al cliente'}
                  </button>
                </div>
              </Card>
            )}

            {detail.status === 'APPROVED' && (
              <Card>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <StatusBadge status="APPROVED" />
                    <p className="text-sm text-text-secondary mt-2">
                      El cliente aprobo esta cotizacion. Puedes proceder a generar la orden de trabajo.
                    </p>
                  </div>
                  <Button variant="secondary" disabled>
                    Orden de trabajo (proximamente)
                  </Button>
                </div>
              </Card>
            )}
          </div>
        );
      })()}
    </DashboardLayout>
  );
}
