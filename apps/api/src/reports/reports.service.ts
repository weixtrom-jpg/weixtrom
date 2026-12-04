import { Injectable, ForbiddenException, BadRequestException } from '@nestjs/common';
import { Role, UserStatus, WorkOrderStatus, InvoiceStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReportQueryDto } from './dto/report-query.dto';
import { ExportDocument } from './export/export-document';

export interface ReportScope {
  role: Role;
  workshopId: string | null;
  workshopName: string | null;
  supplierId: string | null;
  supplierName: string | null;
}

export interface ReportSummary {
  scope: ReportScope;
  range: { from: string | null; to: string | null };
  activeUsers: number;
  workOrdersByStatus: Record<WorkOrderStatus, number>;
  billedRevenue: number;
  // WX-092/093/094 (hallazgo de review 🟠): para SUPPLIER_ADMIN,
  // workOrdersByStatus/billedRevenue son ceros "forzados" porque el schema
  // no vincula Supplier con WorkOrder/Invoice — no porque no haya actividad.
  // Este array distingue ese caso de un cero real, para que el frontend
  // (WX-096) no lo malinterprete. Vacío para SUPER_ADMIN/WORKSHOP_ADMIN.
  limitations: string[];
}

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  // ─── Helpers de acceso (mismo patrón que WorkOrdersService) ────────────

  private async getWorkshopForAdmin(adminId: string) {
    const workshop = await this.prisma.workshop.findUnique({ where: { adminId } });
    if (!workshop) {
      throw new ForbiddenException('No tienes un taller asociado');
    }
    return workshop;
  }

  private async getSupplierForAdmin(adminId: string) {
    const supplier = await this.prisma.supplier.findUnique({ where: { adminId } });
    if (!supplier) {
      throw new ForbiddenException('No tienes un proveedor asociado');
    }
    return supplier;
  }

  // ─── Validación de rango de fechas ────────────

  private parseDateRange(from?: string, to?: string): { gte?: Date; lte?: Date } {
    const fromDate = from ? new Date(from) : undefined;
    const toDate = to ? new Date(to) : undefined;

    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestException(
        'La fecha "from" no puede ser posterior a la fecha "to"',
      );
    }

    return { gte: fromDate, lte: toDate };
  }

  private toNumber(value: unknown): number {
    if (value === null || value === undefined) return 0;
    if (typeof value === 'number') return value;
    if (typeof (value as { toNumber?: () => number }).toNumber === 'function') {
      return (value as { toNumber: () => number }).toNumber();
    }
    return Number(value) || 0;
  }

  private emptyWorkOrdersByStatus(): Record<WorkOrderStatus, number> {
    return Object.values(WorkOrderStatus).reduce(
      (acc, status) => ({ ...acc, [status]: 0 }),
      {} as Record<WorkOrderStatus, number>,
    );
  }

  // ─── getSummary: reporte gerencial con scope por rol ────────────
  //
  // WX-092/093/094: el workshopId/supplierId SIEMPRE se deriva del usuario
  // autenticado (userId + role). query.workshopId / query.supplierId (si el
  // cliente los manda) se ignoran por completo — nunca se leen aquí.

  async getSummary(
    userId: string,
    role: Role,
    query: ReportQueryDto,
  ): Promise<ReportSummary> {
    const dateRange = this.parseDateRange(query.from, query.to);

    switch (role) {
      case Role.SUPER_ADMIN:
        return this.buildWorkshopScopedSummary(role, dateRange, null, null);

      case Role.WORKSHOP_ADMIN: {
        const workshop = await this.getWorkshopForAdmin(userId);
        return this.buildWorkshopScopedSummary(role, dateRange, workshop.id, workshop.name);
      }

      case Role.SUPPLIER_ADMIN: {
        const supplier = await this.getSupplierForAdmin(userId);
        return this.buildSupplierScopedSummary(
          role,
          dateRange,
          supplier.id,
          supplier.name,
          userId,
        );
      }

      default:
        throw new ForbiddenException('No tienes permisos para ver reportes');
    }
  }

  // ─── Scope SUPER_ADMIN (sin filtro) / WORKSHOP_ADMIN (su taller) ────────────
  // WorkOrder e Invoice solo se relacionan con Workshop en el schema actual,
  // por eso ambos roles comparten la misma consulta (SUPER_ADMIN con
  // workshopId = null, WORKSHOP_ADMIN con su propio workshopId).

  private async buildWorkshopScopedSummary(
    role: Role,
    dateRange: { gte?: Date; lte?: Date },
    workshopId: string | null,
    workshopName: string | null,
  ): Promise<ReportSummary> {
    const workOrderWhere: Prisma.WorkOrderWhereInput = {
      createdAt: dateRange,
    };
    if (workshopId) workOrderWhere.workshopId = workshopId;

    const invoiceWhere: Prisma.InvoiceWhereInput = {
      status: InvoiceStatus.PAID,
      issuedAt: dateRange,
    };
    if (workshopId) invoiceWhere.workshopId = workshopId;

    const userWhere: Prisma.UserWhereInput = { status: UserStatus.ACTIVE };
    // Para un taller, "usuarios activos" = técnicos activos de ESE taller.
    // Para SUPER_ADMIN (workshopId null) = todos los usuarios activos de la plataforma.
    if (workshopId) userWhere.technicianWorkshopId = workshopId;

    const [activeUsers, statusGroups, revenueAgg] = await Promise.all([
      this.prisma.user.count({ where: userWhere }),
      this.prisma.workOrder.groupBy({
        by: ['status'],
        where: workOrderWhere,
        _count: true,
      }),
      this.prisma.invoice.aggregate({
        where: invoiceWhere,
        _sum: { total: true },
      }),
    ]);

    const workOrdersByStatus = this.emptyWorkOrdersByStatus();
    for (const group of statusGroups as Array<{ status: WorkOrderStatus; _count: number }>) {
      workOrdersByStatus[group.status] = group._count;
    }

    return {
      scope: { role, workshopId, workshopName, supplierId: null, supplierName: null },
      range: {
        from: dateRange.gte ? dateRange.gte.toISOString() : null,
        to: dateRange.lte ? dateRange.lte.toISOString() : null,
      },
      activeUsers,
      workOrdersByStatus,
      billedRevenue: this.toNumber(revenueAgg._sum.total),
      limitations: [],
    };
  }

  // ─── Scope SUPPLIER_ADMIN ────────────
  //
  // IMPORTANTE (decisión documentada en el reporte de entrega): en el
  // schema actual, WorkOrder e Invoice solo se relacionan con Workshop, no
  // con Supplier (Sprint 7 — facturación — ni existe todavía). No hay
  // ninguna columna que permita filtrar órdenes/facturas "del proveedor"
  // sin inventar una relación que no existe. Para no fabricar datos ni
  // filtrar sobre un criterio ficticio, el SUPPLIER_ADMIN ve:
  //   - activeUsers: 1 si su propia cuenta de admin está ACTIVE, si no 0
  //     (es el único "usuario" que pertenece hoy a un Supplier).
  //   - workOrdersByStatus / billedRevenue: siempre en cero (nunca mezclado
  //     con datos de talleres ni de otros proveedores).
  // Esto cumple "nunca error 500 ni fuga de datos" y "sin datos → 200 con
  // ceros" de los criterios de aceptación.
  static readonly SUPPLIER_SCOPE_LIMITATION =
    'workOrdersByStatus y billedRevenue no están disponibles para proveedores ' +
    'en el esquema actual (Supplier no tiene relación con WorkOrder/Invoice) — ' +
    'no significa que el proveedor no tenga actividad, es una limitación del dato.';

  private async buildSupplierScopedSummary(
    role: Role,
    dateRange: { gte?: Date; lte?: Date },
    supplierId: string,
    supplierName: string,
    adminUserId: string,
  ): Promise<ReportSummary> {
    const admin = await this.prisma.user.findUnique({ where: { id: adminUserId } });
    const activeUsers = admin?.status === UserStatus.ACTIVE ? 1 : 0;

    return {
      scope: { role, workshopId: null, workshopName: null, supplierId, supplierName },
      range: {
        from: dateRange.gte ? dateRange.gte.toISOString() : null,
        to: dateRange.lte ? dateRange.lte.toISOString() : null,
      },
      activeUsers,
      workOrdersByStatus: this.emptyWorkOrdersByStatus(),
      billedRevenue: 0,
      limitations: [ReportsService.SUPPLIER_SCOPE_LIMITATION],
    };
  }

  // ─── Export: reutiliza getSummary, nunca duplica la query ────────────

  async exportSummary(
    userId: string,
    role: Role,
    query: ReportQueryDto,
  ): Promise<ExportDocument> {
    const summary = await this.getSummary(userId, role, query);
    return this.toExportDocument(summary);
  }

  toExportDocument(summary: ReportSummary): ExportDocument {
    const rangeLabel = `${summary.range.from ?? 'inicio'} — ${summary.range.to ?? 'hoy'}`;
    const scopeLabel = summary.scope.workshopId
      ? `Taller: ${summary.scope.workshopName ?? summary.scope.workshopId}`
      : summary.scope.supplierId
        ? `Proveedor: ${summary.scope.supplierName ?? summary.scope.supplierId}`
        : 'Alcance: global (SuperAdmin)';

    const sections = [
      {
        heading: 'Indicadores generales',
        table: {
          columns: ['Indicador', 'Valor'],
          rows: [
            ['Usuarios activos', summary.activeUsers],
            ['Ingresos facturados (pagados)', summary.billedRevenue],
          ],
        },
      },
      {
        heading: 'Órdenes de trabajo por estado',
        table: {
          columns: ['Estado', 'Cantidad'],
          rows: Object.entries(summary.workOrdersByStatus).map(([status, count]) => [
            status,
            count,
          ]),
        },
      },
    ];

    if (summary.limitations.length > 0) {
      sections.push({
        heading: 'Limitaciones de este reporte',
        table: {
          columns: ['Detalle'],
          rows: summary.limitations.map((l) => [l]),
        },
      });
    }

    return {
      title: 'Reporte gerencial — Resumen WEIXTROM',
      subtitle: `${scopeLabel} · Rango: ${rangeLabel}`,
      generatedAt: new Date(),
      sections,
    };
  }
}
