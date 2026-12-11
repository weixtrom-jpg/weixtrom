import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import {
  Role,
  WorkOrderStatus,
  InterventionStepStatus,
  InterventionStepType,
} from '@prisma/client';
import { WorkOrdersService } from './work-orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { createMockPrismaService } from '../test/prisma.mock';

describe('WorkOrdersService', () => {
  let service: WorkOrdersService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  let notifications: Record<string, jest.Mock>;

  const workshopAdminId = 'wa-1';
  const clientId = 'client-1';
  const technicianId = 'tech-1';
  const workshopId = 'ws-1';
  const workOrderId = 'wo-1';
  const stepId = 'step-1';

  const mockWorkshop = { id: workshopId, adminId: workshopAdminId, name: 'Taller Test' };

  const mockVehicle = { id: 'v-1', brand: 'Chevrolet', model: 'Onix', year: 2022, plate: 'ABC123' };
  const mockClient = { id: clientId, firstName: 'Carlos', lastName: 'Demo', email: 'cliente@demo.com', phone: '3001234567' };

  const mockOrderWorkshop = { id: workshopId, name: 'Taller Demo Bucaramanga', city: 'Bucaramanga' };

  const mockWorkOrder = {
    id: workOrderId,
    workshopId,
    status: WorkOrderStatus.CREATED,
    technicianId: null,
    quotation: {
      diagnosticRequest: { clientId, vehicle: mockVehicle, client: mockClient },
      items: [],
    },
    technician: null,
    workshop: mockOrderWorkshop,
    statusHistory: [],
    interventionSteps: [],
    survey: null,
  };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    notifications = {
      createInAppNotification: jest.fn().mockResolvedValue({}),
      sendNotificationEmail: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkOrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationService, useValue: notifications },
      ],
    }).compile();

    service = module.get<WorkOrdersService>(WorkOrdersService);
  });

  // ─── findAll ────────────

  describe('findAll', () => {
    const query = { page: 1, limit: 20 };

    it('CLIENT: filtra por quotation.diagnosticRequest.clientId', async () => {
      prisma.workOrder.findMany.mockResolvedValue([mockWorkOrder]);
      prisma.workOrder.count.mockResolvedValue(1);

      const result = await service.findAll(clientId, Role.CLIENT, query);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      const findCall = prisma.workOrder.findMany.mock.calls[0][0];
      expect(findCall.where.quotation).toEqual({
        diagnosticRequest: { clientId },
      });
    });

    it('aplana vehicle/client en cada item de la lista (orden.vehicle.brand no debe ser undefined)', async () => {
      prisma.workOrder.findMany.mockResolvedValue([mockWorkOrder]);
      prisma.workOrder.count.mockResolvedValue(1);

      const result = await service.findAll(clientId, Role.CLIENT, query);

      expect(result.data[0].vehicle).toEqual(mockVehicle);
      expect(result.data[0].client).toEqual(mockClient);
    });

    it('WORKSHOP_ADMIN: filtra por workshopId del admin', async () => {
      prisma.workshop.findUnique.mockResolvedValue(mockWorkshop);
      prisma.workOrder.findMany.mockResolvedValue([mockWorkOrder]);
      prisma.workOrder.count.mockResolvedValue(1);

      const result = await service.findAll(workshopAdminId, Role.WORKSHOP_ADMIN, query);

      expect(result.data).toHaveLength(1);
      const findCall = prisma.workOrder.findMany.mock.calls[0][0];
      expect(findCall.where.workshopId).toBe(workshopId);
    });

    it('TECHNICIAN: filtra por technicianId', async () => {
      prisma.workOrder.findMany.mockResolvedValue([]);
      prisma.workOrder.count.mockResolvedValue(0);

      const result = await service.findAll(technicianId, Role.TECHNICIAN, query);

      expect(result.data).toHaveLength(0);
      const findCall = prisma.workOrder.findMany.mock.calls[0][0];
      expect(findCall.where.technicianId).toBe(technicianId);
    });

    it('SUPER_ADMIN: sin filtro adicional', async () => {
      prisma.workOrder.findMany.mockResolvedValue([mockWorkOrder]);
      prisma.workOrder.count.mockResolvedValue(1);

      const result = await service.findAll('sa-1', Role.SUPER_ADMIN, query);

      expect(result.data).toHaveLength(1);
      const findCall = prisma.workOrder.findMany.mock.calls[0][0];
      // El where no debe tener filtros de rol
      expect(findCall.where.quotation).toBeUndefined();
      expect(findCall.where.workshopId).toBeUndefined();
      expect(findCall.where.technicianId).toBeUndefined();
    });

    it('paginacion funciona correctamente', async () => {
      prisma.workOrder.findMany.mockResolvedValue([]);
      prisma.workOrder.count.mockResolvedValue(50);

      const result = await service.findAll('sa-1', Role.SUPER_ADMIN, { page: 3, limit: 10 });

      expect(result.page).toBe(3);
      expect(result.limit).toBe(10);
      const findCall = prisma.workOrder.findMany.mock.calls[0][0];
      expect(findCall.skip).toBe(20); // (3-1) * 10
      expect(findCall.take).toBe(10);
    });
  });

  // ─── findOne ────────────

  describe('findOne', () => {
    it('retorna orden con includes completos cuando tiene acceso (SUPER_ADMIN)', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(mockWorkOrder);

      const result = await service.findOne(workOrderId, 'sa-1', Role.SUPER_ADMIN);

      expect(result.id).toBe(workOrderId);
      expect(prisma.workOrder.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: workOrderId } }),
      );
    });

    it('aplana vehicle/client desde quotation.diagnosticRequest (bug real: antes llegaba undefined)', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(mockWorkOrder);

      const result = await service.findOne(workOrderId, 'sa-1', Role.SUPER_ADMIN);

      expect(result.vehicle).toEqual(mockVehicle);
      expect(result.client).toEqual(mockClient);
    });

    it('incluye workshop (bug real: TechnicianDashboard/ClientServicesPage leen order.workshop.name sin que el include lo trajera)', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(mockWorkOrder);

      const result = await service.findOne(workOrderId, 'sa-1', Role.SUPER_ADMIN);

      expect(result.workshop).toEqual(mockOrderWorkshop);
      expect(prisma.workOrder.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            workshop: expect.objectContaining({ select: expect.objectContaining({ name: true }) }),
          }),
        }),
      );
    });

    it('no rompe si la orden no tiene quotation/diagnosticRequest (vehicle/client quedan undefined, no lanza)', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({ ...mockWorkOrder, quotation: null });

      const result = await service.findOne(workOrderId, 'sa-1', Role.SUPER_ADMIN);

      expect(result.vehicle).toBeUndefined();
      expect(result.client).toBeUndefined();
    });

    it('CLIENT sin acceso lanza ForbiddenException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...mockWorkOrder,
        quotation: { diagnosticRequest: { clientId: 'otro-cliente' } },
      });

      await expect(
        service.findOne(workOrderId, clientId, Role.CLIENT),
      ).rejects.toThrow(ForbiddenException);
    });

    it('TECHNICIAN no asignado lanza ForbiddenException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...mockWorkOrder,
        technicianId: 'otro-tech',
      });

      await expect(
        service.findOne(workOrderId, technicianId, Role.TECHNICIAN),
      ).rejects.toThrow(ForbiddenException);
    });

    it('orden no encontrada lanza NotFoundException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(null);

      await expect(
        service.findOne('bad-id', clientId, Role.CLIENT),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── assignTechnician ────────────

  describe('assignTechnician', () => {
    const dto = { technicianId };
    const mockTechnician = {
      id: technicianId,
      role: Role.TECHNICIAN,
      firstName: 'Juan',
      lastName: 'Perez',
    };

    it('happy path: asigna tecnico, cambia status a ASSIGNED, crea StatusChange, notifica', async () => {
      prisma.workshop.findUnique.mockResolvedValue(mockWorkshop);
      prisma.workOrder.findUnique.mockResolvedValue({
        id: workOrderId,
        workshopId,
        status: WorkOrderStatus.CREATED,
      });
      prisma.user.findUnique.mockResolvedValue(mockTechnician);

      const updatedOrder = {
        ...mockWorkOrder,
        technicianId,
        status: WorkOrderStatus.ASSIGNED,
      };
      (prisma as any).$transaction.mockImplementation(async (fn: any) => {
        const tx = {
          workOrder: { update: jest.fn().mockResolvedValue(updatedOrder) },
          workOrderStatusChange: { create: jest.fn().mockResolvedValue({}) },
        };
        return fn(tx);
      });

      const result = await service.assignTechnician(workOrderId, workshopAdminId, dto);

      expect(result.status).toBe(WorkOrderStatus.ASSIGNED);
      expect(result.technicianId).toBe(technicianId);
      expect(notifications.createInAppNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: technicianId,
          type: 'WORK_ORDER_ASSIGNED',
        }),
      );
    });

    it('tecnico con rol no TECHNICIAN lanza BadRequestException', async () => {
      prisma.workshop.findUnique.mockResolvedValue(mockWorkshop);
      prisma.workOrder.findUnique.mockResolvedValue({
        id: workOrderId,
        workshopId,
        status: WorkOrderStatus.CREATED,
      });
      prisma.user.findUnique.mockResolvedValue({
        id: technicianId,
        role: Role.CLIENT,
      });

      await expect(
        service.assignTechnician(workOrderId, workshopAdminId, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('orden de otro taller lanza ForbiddenException', async () => {
      prisma.workshop.findUnique.mockResolvedValue(mockWorkshop);
      prisma.workOrder.findUnique.mockResolvedValue({
        id: workOrderId,
        workshopId: 'otro-taller',
        status: WorkOrderStatus.CREATED,
      });

      await expect(
        service.assignTechnician(workOrderId, workshopAdminId, dto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('orden no existe lanza NotFoundException', async () => {
      prisma.workshop.findUnique.mockResolvedValue(mockWorkshop);
      prisma.workOrder.findUnique.mockResolvedValue(null);

      await expect(
        service.assignTechnician(workOrderId, workshopAdminId, dto),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── updateStatus ────────────

  describe('updateStatus', () => {
    const makeWo = (status: WorkOrderStatus, steps: any[] = []) => ({
      ...mockWorkOrder,
      technicianId,
      status,
      interventionSteps: steps,
      quotation: {
        diagnosticRequest: { clientId },
      },
    });

    const mockTransaction = (updatedOrder: any) => {
      (prisma as any).$transaction.mockImplementation(async (fn: any) => {
        const tx = {
          workOrder: { update: jest.fn().mockResolvedValue(updatedOrder) },
          workOrderStatusChange: { create: jest.fn().mockResolvedValue({}) },
          interventionStep: { upsert: jest.fn().mockResolvedValue({}) },
        };
        return fn(tx);
      });
    };

    it('ASSIGNED -> IN_PROGRESS: OK', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.ASSIGNED));
      const updated = { ...mockWorkOrder, status: WorkOrderStatus.IN_PROGRESS };
      mockTransaction(updated);

      const result = await service.updateStatus(
        workOrderId, technicianId, Role.TECHNICIAN,
        { status: WorkOrderStatus.IN_PROGRESS },
      );

      expect(result.status).toBe(WorkOrderStatus.IN_PROGRESS);
      expect(notifications.createInAppNotification).toHaveBeenCalled();
    });

    it('IN_PROGRESS -> PAUSED con notes: OK', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.IN_PROGRESS));
      const updated = { ...mockWorkOrder, status: WorkOrderStatus.PAUSED };
      mockTransaction(updated);

      const result = await service.updateStatus(
        workOrderId, technicianId, Role.TECHNICIAN,
        { status: WorkOrderStatus.PAUSED, notes: 'Esperando repuesto' },
      );

      expect(result.status).toBe(WorkOrderStatus.PAUSED);
    });

    it('IN_PROGRESS -> PAUSED sin notes lanza BadRequestException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.IN_PROGRESS));

      await expect(
        service.updateStatus(
          workOrderId, technicianId, Role.TECHNICIAN,
          { status: WorkOrderStatus.PAUSED },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('IN_PROGRESS -> PAUSED con notes vacios/espacios lanza BadRequestException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.IN_PROGRESS));

      await expect(
        service.updateStatus(
          workOrderId, technicianId, Role.TECHNICIAN,
          { status: WorkOrderStatus.PAUSED, notes: '   ' },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('PAUSED -> IN_PROGRESS: OK (se pausó desde IN_PROGRESS)', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.PAUSED));
      prisma.workOrderStatusChange.findFirst.mockResolvedValue({
        fromStatus: WorkOrderStatus.IN_PROGRESS,
        toStatus: WorkOrderStatus.PAUSED,
      });
      const updated = { ...mockWorkOrder, status: WorkOrderStatus.IN_PROGRESS };
      mockTransaction(updated);

      const result = await service.updateStatus(
        workOrderId, technicianId, Role.TECHNICIAN,
        { status: WorkOrderStatus.IN_PROGRESS },
      );

      expect(result.status).toBe(WorkOrderStatus.IN_PROGRESS);
    });

    it('IN_PROGRESS -> PARTS_RECEIVED: OK, reason fijo "Repuestos recibidos por taller"', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.IN_PROGRESS));
      const updated = { ...mockWorkOrder, status: WorkOrderStatus.PARTS_RECEIVED };
      let capturedReason: string | undefined;
      (prisma as any).$transaction.mockImplementation(async (fn: any) => {
        const tx = {
          workOrder: { update: jest.fn().mockResolvedValue(updated) },
          workOrderStatusChange: {
            create: jest.fn().mockImplementation((args: any) => {
              capturedReason = args.data.reason;
              return Promise.resolve({});
            }),
          },
          interventionStep: { upsert: jest.fn().mockResolvedValue({}) },
        };
        return fn(tx);
      });

      const result = await service.updateStatus(
        workOrderId, technicianId, Role.TECHNICIAN,
        { status: WorkOrderStatus.PARTS_RECEIVED, notes: 'nota irrelevante' },
      );

      expect(result.status).toBe(WorkOrderStatus.PARTS_RECEIVED);
      expect(capturedReason).toBe('Repuestos recibidos por taller');
    });

    it('PARTS_RECEIVED -> COMPLETED: OK, reason fijo "Finalizado por taller"', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.PARTS_RECEIVED));
      const updated = { ...mockWorkOrder, status: WorkOrderStatus.COMPLETED };
      let capturedReason: string | undefined;
      (prisma as any).$transaction.mockImplementation(async (fn: any) => {
        const tx = {
          workOrder: { update: jest.fn().mockResolvedValue(updated) },
          workOrderStatusChange: {
            create: jest.fn().mockImplementation((args: any) => {
              capturedReason = args.data.reason;
              return Promise.resolve({});
            }),
          },
          interventionStep: { upsert: jest.fn().mockResolvedValue({}) },
        };
        return fn(tx);
      });

      const result = await service.updateStatus(
        workOrderId, technicianId, Role.TECHNICIAN,
        { status: WorkOrderStatus.COMPLETED },
      );

      expect(result.status).toBe(WorkOrderStatus.COMPLETED);
      expect(capturedReason).toBe('Finalizado por taller');
    });

    it('IN_PROGRESS -> COMPLETED directo (saltando PARTS_RECEIVED) lanza BadRequestException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.IN_PROGRESS));

      await expect(
        service.updateStatus(
          workOrderId, technicianId, Role.TECHNICIAN,
          { status: WorkOrderStatus.COMPLETED },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('Pausar desde PARTS_RECEIVED y reanudar vuelve a PARTS_RECEIVED, no a IN_PROGRESS', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.PAUSED));
      prisma.workOrderStatusChange.findFirst.mockResolvedValue({
        fromStatus: WorkOrderStatus.PARTS_RECEIVED,
        toStatus: WorkOrderStatus.PAUSED,
      });
      const updated = { ...mockWorkOrder, status: WorkOrderStatus.PARTS_RECEIVED };
      let capturedToStatus: string | undefined;
      (prisma as any).$transaction.mockImplementation(async (fn: any) => {
        const tx = {
          workOrder: { update: jest.fn().mockImplementation((args: any) => {
            capturedToStatus = args.data.status;
            return Promise.resolve(updated);
          }) },
          workOrderStatusChange: { create: jest.fn().mockResolvedValue({}) },
          interventionStep: { upsert: jest.fn().mockResolvedValue({}) },
        };
        return fn(tx);
      });

      // El frontend de "reanudar" siempre pide IN_PROGRESS, sin importar desde donde se pauso.
      const result = await service.updateStatus(
        workOrderId, technicianId, Role.TECHNICIAN,
        { status: WorkOrderStatus.IN_PROGRESS },
      );

      expect(capturedToStatus).toBe(WorkOrderStatus.PARTS_RECEIVED);
      expect(result.status).toBe(WorkOrderStatus.PARTS_RECEIVED);
    });

    it('PARTS_RECEIVED -> COMPLETED con steps pendientes lanza BadRequestException', async () => {
      const steps = [
        { id: 'step-1', status: InterventionStepStatus.DONE },
        { id: 'step-2', status: InterventionStepStatus.PENDING },
      ];
      prisma.workOrder.findUnique.mockResolvedValue(
        makeWo(WorkOrderStatus.PARTS_RECEIVED, steps),
      );

      await expect(
        service.updateStatus(
          workOrderId, technicianId, Role.TECHNICIAN,
          { status: WorkOrderStatus.COMPLETED },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('CANCELLED por TECHNICIAN lanza ForbiddenException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.IN_PROGRESS));

      await expect(
        service.updateStatus(
          workOrderId, technicianId, Role.TECHNICIAN,
          { status: WorkOrderStatus.CANCELLED },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('transicion invalida (ASSIGNED -> COMPLETED) lanza BadRequestException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.ASSIGNED));

      await expect(
        service.updateStatus(
          workOrderId, technicianId, Role.TECHNICIAN,
          { status: WorkOrderStatus.COMPLETED },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('TECHNICIAN no asignado lanza ForbiddenException en updateStatus', async () => {
      const woOtherTech = { ...makeWo(WorkOrderStatus.IN_PROGRESS), technicianId: 'other-tech-id' };
      prisma.workOrder.findUnique.mockResolvedValue(woOtherTech);

      await expect(
        service.updateStatus(
          workOrderId, technicianId, Role.TECHNICIAN,
          { status: WorkOrderStatus.PAUSED, notes: 'motivo' },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('WORKSHOP_ADMIN de otro taller lanza ForbiddenException en updateStatus', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(makeWo(WorkOrderStatus.IN_PROGRESS));
      prisma.workshop.findUnique.mockResolvedValue({ id: 'other-workshop-id', adminId: workshopAdminId, name: 'Otro Taller' });

      await expect(
        service.updateStatus(
          workOrderId, workshopAdminId, Role.WORKSHOP_ADMIN,
          { status: WorkOrderStatus.PAUSED, notes: 'motivo' },
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ─── createInterventionStep ────────────

  describe('createInterventionStep', () => {
    const dto = { type: InterventionStepType.PARTS_DISPATCHED, notes: 'Repuesto enviado' };

    it('happy path: crea step con status PENDING', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...mockWorkOrder,
        technicianId,
        status: WorkOrderStatus.IN_PROGRESS,
        quotation: { diagnosticRequest: { clientId } },
      });
      prisma.interventionStep.findUnique.mockResolvedValue(null);
      const createdStep = {
        id: stepId,
        workOrderId,
        type: dto.type,
        status: InterventionStepStatus.PENDING,
        notes: dto.notes,
        photos: [],
      };
      prisma.interventionStep.create.mockResolvedValue(createdStep);

      const result = await service.createInterventionStep(workOrderId, technicianId, Role.TECHNICIAN, dto);

      expect(result.status).toBe(InterventionStepStatus.PENDING);
      expect(result.type).toBe(InterventionStepType.PARTS_DISPATCHED);
      expect(notifications.createInAppNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: clientId,
          type: 'INTERVENTION_STEP_CREATED',
        }),
      );
    });

    it('tipo duplicado lanza BadRequestException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...mockWorkOrder,
        technicianId,
        status: WorkOrderStatus.IN_PROGRESS,
        quotation: { diagnosticRequest: { clientId } },
      });
      prisma.interventionStep.findUnique.mockResolvedValue({
        id: 'existing-step',
        type: dto.type,
      });

      await expect(
        service.createInterventionStep(workOrderId, technicianId, Role.TECHNICIAN, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('orden no en IN_PROGRESS lanza BadRequestException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...mockWorkOrder,
        technicianId,
        status: WorkOrderStatus.ASSIGNED,
        quotation: { diagnosticRequest: { clientId } },
      });

      await expect(
        service.createInterventionStep(workOrderId, technicianId, Role.TECHNICIAN, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it.each([
      InterventionStepType.PARTS_RECEIVED,
      InterventionStepType.REPAIR_COMPLETED,
      InterventionStepType.INTERVENTION_STARTED,
    ])('intento manual de crear paso %s lanza BadRequestException', async (type) => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...mockWorkOrder,
        technicianId,
        status: WorkOrderStatus.IN_PROGRESS,
        quotation: { diagnosticRequest: { clientId } },
      });

      await expect(
        service.createInterventionStep(workOrderId, technicianId, Role.TECHNICIAN, {
          type,
          notes: 'intento manual',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.interventionStep.create).not.toHaveBeenCalled();
    });
  });

  // ─── updateInterventionStep ────────────

  describe('updateInterventionStep', () => {
    it('PENDING -> IN_PROGRESS: OK', async () => {
      prisma.interventionStep.findFirst.mockResolvedValue({
        id: stepId,
        workOrderId,
        status: InterventionStepStatus.PENDING,
        type: InterventionStepType.PARTS_DISPATCHED,
        notes: null,
      });
      const updatedStep = {
        id: stepId,
        status: InterventionStepStatus.IN_PROGRESS,
        photos: [],
      };
      prisma.interventionStep.update.mockResolvedValue(updatedStep);
      prisma.workOrder.findUnique.mockResolvedValue({
        id: workOrderId,
        technicianId,
        workshopId,
        quotation: { diagnosticRequest: { clientId } },
      });

      const result = await service.updateInterventionStep(
        workOrderId, stepId, technicianId, Role.TECHNICIAN,
        { status: InterventionStepStatus.IN_PROGRESS },
      );

      expect(result.status).toBe(InterventionStepStatus.IN_PROGRESS);
    });

    it('IN_PROGRESS -> DONE: OK, con completedAt y completedBy', async () => {
      prisma.interventionStep.findFirst.mockResolvedValue({
        id: stepId,
        workOrderId,
        status: InterventionStepStatus.IN_PROGRESS,
        type: InterventionStepType.REPAIR_COMPLETED,
        notes: null,
      });
      const updatedStep = {
        id: stepId,
        status: InterventionStepStatus.DONE,
        completedAt: new Date(),
        completedBy: technicianId,
        photos: [],
      };
      prisma.interventionStep.update.mockResolvedValue(updatedStep);
      prisma.workOrder.findUnique.mockResolvedValue({
        id: workOrderId,
        technicianId,
        workshopId,
        quotation: { diagnosticRequest: { clientId } },
      });

      const result = await service.updateInterventionStep(
        workOrderId, stepId, technicianId, Role.TECHNICIAN,
        { status: InterventionStepStatus.DONE },
      );

      expect(result.status).toBe(InterventionStepStatus.DONE);
      // Verificar que se pasa completedAt y completedBy en el update
      const updateCall = prisma.interventionStep.update.mock.calls[0][0];
      expect(updateCall.data.completedAt).toBeInstanceOf(Date);
      expect(updateCall.data.completedBy).toBe(technicianId);
    });

    it('transicion invalida (PENDING -> DONE) lanza BadRequestException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        id: workOrderId,
        technicianId,
        workshopId,
        quotation: { diagnosticRequest: { clientId } },
      });
      prisma.interventionStep.findFirst.mockResolvedValue({
        id: stepId,
        workOrderId,
        status: InterventionStepStatus.PENDING,
        type: InterventionStepType.PARTS_DISPATCHED,
        notes: null,
      });

      await expect(
        service.updateInterventionStep(
          workOrderId, stepId, technicianId, Role.TECHNICIAN,
          { status: InterventionStepStatus.DONE },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── createSurvey ────────────

  describe('createSurvey', () => {
    const dto = { rating: 5, comment: 'Excelente servicio' };

    const completedWo = {
      ...mockWorkOrder,
      status: WorkOrderStatus.COMPLETED,
      quotation: { diagnosticRequest: { clientId } },
      survey: null,
    };

    it('happy path: crea encuesta y recalcula averageRating del taller', async () => {
      prisma.workOrder.findUnique.mockResolvedValue(completedWo);

      const createdSurvey = {
        id: 'survey-1',
        workOrderId,
        clientId,
        rating: 5,
        comment: 'Excelente servicio',
      };
      (prisma as any).$transaction.mockImplementation(async (fn: any) => {
        const tx = {
          satisfactionSurvey: {
            create: jest.fn().mockResolvedValue(createdSurvey),
            aggregate: jest.fn().mockResolvedValue({ _avg: { rating: 4.5 } }),
          },
          workshop: { update: jest.fn().mockResolvedValue({}) },
        };
        return fn(tx);
      });

      const result = await service.createSurvey(workOrderId, clientId, dto);

      expect(result.rating).toBe(5);
      expect(result.clientId).toBe(clientId);
    });

    it('orden no completada lanza BadRequestException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...completedWo,
        status: WorkOrderStatus.IN_PROGRESS,
      });

      await expect(
        service.createSurvey(workOrderId, clientId, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('cliente no es dueno lanza ForbiddenException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...completedWo,
        quotation: { diagnosticRequest: { clientId: 'otro-cliente' } },
      });

      await expect(
        service.createSurvey(workOrderId, clientId, dto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('encuesta duplicada lanza ConflictException', async () => {
      prisma.workOrder.findUnique.mockResolvedValue({
        ...completedWo,
        survey: { id: 'existing-survey' },
      });

      await expect(
        service.createSurvey(workOrderId, clientId, dto),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── getWorkshopRating ────────────

  describe('getWorkshopRating', () => {
    it('retorna averageRating y totalReviews', async () => {
      prisma.workshop.findUnique.mockResolvedValue(mockWorkshop);
      prisma.satisfactionSurvey.aggregate.mockResolvedValue({
        _avg: { rating: 4.2 },
        _count: { rating: 15 },
      });

      const result = await service.getWorkshopRating(workshopId);

      expect(result.averageRating).toBe(4.2);
      expect(result.totalReviews).toBe(15);
    });
  });
});
