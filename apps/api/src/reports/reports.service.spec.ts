import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Role, WorkOrderStatus, UserStatus } from '@prisma/client';
import { ReportsService } from './reports.service';
import { PrismaService } from '../prisma/prisma.service';
import { createMockPrismaService } from '../test/prisma.mock';

describe('ReportsService', () => {
  let service: ReportsService;
  let prisma: ReturnType<typeof createMockPrismaService>;

  const superAdminId = 'super-1';
  const workshopAdminId = 'wa-1';
  const workshopId = 'ws-1';
  const workshopName = 'Taller Demo Bucaramanga';
  const otherWorkshopId = 'ws-2';
  const supplierAdminId = 'sa-1';
  const supplierId = 'sup-1';
  const supplierName = 'Repuestos Demo SAS';

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [ReportsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  function defaultMocks() {
    prisma.user.count.mockResolvedValue(0);
    (prisma.workOrder as any).groupBy.mockResolvedValue([]);
    (prisma.invoice as any).aggregate.mockResolvedValue({ _sum: { total: null } });
  }

  // ─── getSummary — SUPER_ADMIN ────────────

  describe('getSummary — SUPER_ADMIN', () => {
    it('camino feliz: cuenta global sin filtro de taller', async () => {
      prisma.user.count.mockResolvedValue(42);
      (prisma.workOrder as any).groupBy.mockResolvedValue([
        { status: WorkOrderStatus.COMPLETED, _count: 5 },
        { status: WorkOrderStatus.IN_PROGRESS, _count: 2 },
      ]);
      (prisma.invoice as any).aggregate.mockResolvedValue({ _sum: { total: 1500000 } });

      const result = await service.getSummary(superAdminId, Role.SUPER_ADMIN, {});

      expect(result.activeUsers).toBe(42);
      expect(result.workOrdersByStatus[WorkOrderStatus.COMPLETED]).toBe(5);
      expect(result.workOrdersByStatus[WorkOrderStatus.IN_PROGRESS]).toBe(2);
      expect(result.workOrdersByStatus[WorkOrderStatus.CANCELLED]).toBe(0);
      expect(result.billedRevenue).toBe(1500000);
      expect(result.scope.workshopId).toBeNull();
      expect(result.limitations).toEqual([]);

      const woWhere = (prisma.workOrder as any).groupBy.mock.calls[0][0].where;
      expect(woWhere.workshopId).toBeUndefined();
      const userWhere = prisma.user.count.mock.calls[0][0].where;
      expect(userWhere.technicianWorkshopId).toBeUndefined();
    });

    it('sin datos en el rango: devuelve ceros, nunca error', async () => {
      defaultMocks();

      const result = await service.getSummary(superAdminId, Role.SUPER_ADMIN, {
        from: '2026-01-01',
        to: '2026-01-31',
      });

      expect(result.activeUsers).toBe(0);
      expect(result.billedRevenue).toBe(0);
      expect(Object.values(result.workOrdersByStatus).every((v) => v === 0)).toBe(true);
    });
  });

  // ─── getSummary — WORKSHOP_ADMIN ────────────

  describe('getSummary — WORKSHOP_ADMIN', () => {
    beforeEach(() => {
      prisma.workshop.findUnique.mockResolvedValue({
        id: workshopId,
        adminId: workshopAdminId,
        name: workshopName,
      });
    });

    it('camino feliz: solo cuenta su propio taller', async () => {
      prisma.user.count.mockResolvedValue(3);
      (prisma.workOrder as any).groupBy.mockResolvedValue([
        { status: WorkOrderStatus.ASSIGNED, _count: 1 },
      ]);
      (prisma.invoice as any).aggregate.mockResolvedValue({ _sum: { total: 200000 } });

      const result = await service.getSummary(workshopAdminId, Role.WORKSHOP_ADMIN, {});

      expect(result.scope.workshopId).toBe(workshopId);
      expect(result.scope.workshopName).toBe(workshopName);
      expect(result.activeUsers).toBe(3);
      expect(result.workOrdersByStatus[WorkOrderStatus.ASSIGNED]).toBe(1);
      expect(result.billedRevenue).toBe(200000);
      expect(result.limitations).toEqual([]);

      const woWhere = (prisma.workOrder as any).groupBy.mock.calls[0][0].where;
      expect(woWhere.workshopId).toBe(workshopId);
      const invoiceWhere = (prisma.invoice as any).aggregate.mock.calls[0][0].where;
      expect(invoiceWhere.workshopId).toBe(workshopId);
      const userWhere = prisma.user.count.mock.calls[0][0].where;
      expect(userWhere.technicianWorkshopId).toBe(workshopId);
    });

    it('negativo — escalamiento de scope: workshopId del query string se ignora', async () => {
      defaultMocks();

      const result = await service.getSummary(workshopAdminId, Role.WORKSHOP_ADMIN, {
        workshopId: otherWorkshopId,
      } as any);

      expect(result.scope.workshopId).toBe(workshopId);
      const woWhere = (prisma.workOrder as any).groupBy.mock.calls[0][0].where;
      expect(woWhere.workshopId).toBe(workshopId);
      expect(woWhere.workshopId).not.toBe(otherWorkshopId);
    });

    it('sin taller asociado: lanza ForbiddenException, nunca 500', async () => {
      prisma.workshop.findUnique.mockResolvedValue(null);

      await expect(
        service.getSummary(workshopAdminId, Role.WORKSHOP_ADMIN, {}),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── getSummary — SUPPLIER_ADMIN ────────────

  describe('getSummary — SUPPLIER_ADMIN', () => {
    beforeEach(() => {
      prisma.supplier.findUnique.mockResolvedValue({
        id: supplierId,
        adminId: supplierAdminId,
        name: supplierName,
      });
    });

    it('nunca mezcla datos de talleres: workOrders y revenue siempre en cero, con limitations explicito', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: supplierAdminId, status: UserStatus.ACTIVE });

      const result = await service.getSummary(supplierAdminId, Role.SUPPLIER_ADMIN, {});

      expect(result.scope.supplierId).toBe(supplierId);
      expect(result.scope.supplierName).toBe(supplierName);
      expect(result.activeUsers).toBe(1);
      expect(result.billedRevenue).toBe(0);
      expect(Object.values(result.workOrdersByStatus).every((v) => v === 0)).toBe(true);
      // No debe tocar workOrder/invoice del taller en absoluto
      expect((prisma.workOrder as any).groupBy).not.toHaveBeenCalled();
      expect((prisma.invoice as any).aggregate).not.toHaveBeenCalled();
      // Hallazgo de review: el cero debe venir acompañado de un motivo explicito,
      // para que el frontend (WX-096) no lo confunda con "sin actividad real".
      expect(result.limitations).toHaveLength(1);
      expect(result.limitations[0]).toMatch(/no están disponibles para proveedores/);
    });

    it('intenta ?supplierId=otro → se ignora', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: supplierAdminId, status: UserStatus.ACTIVE });

      const result = await service.getSummary(supplierAdminId, Role.SUPPLIER_ADMIN, {
        supplierId: 'otro-proveedor',
      } as any);

      expect(result.scope.supplierId).toBe(supplierId);
    });
  });

  // ─── getSummary — roles sin permiso ────────────

  describe('getSummary — rol sin permiso', () => {
    it('CLIENT → ForbiddenException', async () => {
      await expect(service.getSummary('u-1', Role.CLIENT, {})).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('TECHNICIAN → ForbiddenException', async () => {
      await expect(service.getSummary('u-1', Role.TECHNICIAN, {})).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ─── getSummary — validación de fechas ────────────

  describe('getSummary — rango de fechas inválido', () => {
    it('from posterior a to → BadRequestException', async () => {
      await expect(
        service.getSummary(superAdminId, Role.SUPER_ADMIN, {
          from: '2026-02-01',
          to: '2026-01-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── exportSummary / toExportDocument — nunca diverge del JSON ────────────

  describe('exportSummary', () => {
    it('el ExportDocument contiene exactamente las mismas cifras que getSummary', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: workshopId, adminId: workshopAdminId });
      prisma.user.count.mockResolvedValue(7);
      (prisma.workOrder as any).groupBy.mockResolvedValue([
        { status: WorkOrderStatus.COMPLETED, _count: 4 },
      ]);
      (prisma.invoice as any).aggregate.mockResolvedValue({ _sum: { total: 999000 } });

      const summary = await service.getSummary(workshopAdminId, Role.WORKSHOP_ADMIN, {});
      const doc = await service.exportSummary(workshopAdminId, Role.WORKSHOP_ADMIN, {});

      const indicadores = doc.sections.find((s) => s.heading === 'Indicadores generales');
      expect(indicadores?.table.rows).toEqual([
        ['Usuarios activos', summary.activeUsers],
        ['Ingresos facturados (pagados)', summary.billedRevenue],
      ]);

      const ordenes = doc.sections.find((s) => s.heading === 'Órdenes de trabajo por estado');
      const completedRow = ordenes?.table.rows.find((r) => r[0] === WorkOrderStatus.COMPLETED);
      expect(completedRow?.[1]).toBe(summary.workOrdersByStatus[WorkOrderStatus.COMPLETED]);
    });

    it('el subtitulo muestra el NOMBRE del taller, no el id crudo (hallazgo de review)', async () => {
      prisma.workshop.findUnique.mockResolvedValue({
        id: workshopId,
        adminId: workshopAdminId,
        name: workshopName,
      });
      defaultMocks();

      const doc = await service.exportSummary(workshopAdminId, Role.WORKSHOP_ADMIN, {});

      expect(doc.subtitle).toContain(workshopName);
      expect(doc.subtitle).not.toContain(workshopId);
    });

    it('el subtitulo muestra el NOMBRE del proveedor, no el id crudo', async () => {
      prisma.supplier.findUnique.mockResolvedValue({
        id: supplierId,
        adminId: supplierAdminId,
        name: supplierName,
      });
      prisma.user.findUnique.mockResolvedValue({ id: supplierAdminId, status: UserStatus.ACTIVE });

      const doc = await service.exportSummary(supplierAdminId, Role.SUPPLIER_ADMIN, {});

      expect(doc.subtitle).toContain(supplierName);
      expect(doc.subtitle).not.toContain(supplierId);

      const limitSection = doc.sections.find((s) => s.heading === 'Limitaciones de este reporte');
      expect(limitSection).toBeDefined();
      expect(limitSection?.table.rows).toHaveLength(1);
    });

    it('SUPER_ADMIN / WORKSHOP_ADMIN con limitations vacio: el export NO agrega la seccion de limitaciones', async () => {
      prisma.workshop.findUnique.mockResolvedValue({
        id: workshopId,
        adminId: workshopAdminId,
        name: workshopName,
      });
      defaultMocks();

      const doc = await service.exportSummary(workshopAdminId, Role.WORKSHOP_ADMIN, {});

      const limitSection = doc.sections.find((s) => s.heading === 'Limitaciones de este reporte');
      expect(limitSection).toBeUndefined();
    });
  });
});
