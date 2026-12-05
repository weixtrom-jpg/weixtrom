import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DiagnosticRequestStatus, Prisma, Role, ServiceCategory } from '@prisma/client';
import { DiagnosticsService } from './diagnostics.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { createMockPrismaService } from '../test/prisma.mock';

describe('DiagnosticsService', () => {
  let service: DiagnosticsService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  let audit: Record<string, jest.Mock>;
  let notifications: Record<string, jest.Mock>;

  beforeEach(async () => {
    prisma = createMockPrismaService();
    audit = { log: jest.fn().mockResolvedValue(undefined) };
    notifications = {
      sendNewDiagnosticRequestEmail: jest.fn().mockResolvedValue(true),
      sendNotificationEmail: jest.fn().mockResolvedValue(true),
      createInAppNotification: jest.fn().mockResolvedValue({}),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiagnosticsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: NotificationService, useValue: notifications },
      ],
    }).compile();

    service = module.get<DiagnosticsService>(DiagnosticsService);
  });

  // ─── create ────────────

  describe('create', () => {
    const clientId = 'client-1';
    const dto = { vehicleId: 'v-1', description: 'El motor hace ruido al acelerar', serviceCategories: [ServiceCategory.ENGINE] };

    it('debe crear una solicitud de diagnóstico cuando el vehículo pertenece al cliente', async () => {
      prisma.vehicle.findUnique.mockResolvedValue({ id: 'v-1', ownerId: clientId });
      const created = {
        id: 'dr-1',
        ...dto,
        clientId,
        status: DiagnosticRequestStatus.PENDING,
        vehicle: { id: 'v-1' },
      };
      prisma.diagnosticRequest.create.mockResolvedValue(created);
      prisma.workshop.findMany.mockResolvedValue([]);

      const result = await service.create(clientId, dto);

      expect(result.id).toBe('dr-1');
      expect(result.status).toBe(DiagnosticRequestStatus.PENDING);
      expect(prisma.diagnosticRequest.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            vehicleId: 'v-1',
            clientId,
            status: DiagnosticRequestStatus.PENDING,
          }),
        }),
      );
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CREATE_DIAGNOSTIC_REQUEST' }),
      );
    });

    it('debe lanzar NotFoundException si el vehículo no existe', async () => {
      prisma.vehicle.findUnique.mockResolvedValue(null);

      await expect(service.create(clientId, dto)).rejects.toThrow(NotFoundException);
      expect(prisma.diagnosticRequest.create).not.toHaveBeenCalled();
    });

    it('debe lanzar ForbiddenException si el vehículo no pertenece al cliente', async () => {
      prisma.vehicle.findUnique.mockResolvedValue({ id: 'v-1', ownerId: 'otro-usuario' });

      await expect(service.create(clientId, dto)).rejects.toThrow(ForbiddenException);
      expect(prisma.diagnosticRequest.create).not.toHaveBeenCalled();
    });

    it('debe crear fotos (PHOTO) y video (VIDEO) anidados junto con serviceCategories', async () => {
      prisma.vehicle.findUnique.mockResolvedValue({ id: 'v-1', ownerId: clientId });
      const dtoWithMedia = {
        vehicleId: 'v-1',
        description: 'Ruido raro',
        serviceCategories: [ServiceCategory.ENGINE, ServiceCategory.BRAKES],
        photoUrls: ['/uploads/diagnostics/foto1.jpg'],
        videoUrl: '/uploads/diagnostics/video1.mp4',
      };
      prisma.diagnosticRequest.create.mockResolvedValue({
        id: 'dr-2',
        ...dtoWithMedia,
        clientId,
        status: DiagnosticRequestStatus.PENDING,
        vehicle: { id: 'v-1' },
        photos: [
          { url: dtoWithMedia.photoUrls[0], type: 'PHOTO' },
          { url: dtoWithMedia.videoUrl, type: 'VIDEO' },
        ],
      });
      prisma.workshop.findMany.mockResolvedValue([]);

      await service.create(clientId, dtoWithMedia);

      expect(prisma.diagnosticRequest.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            serviceCategories: dtoWithMedia.serviceCategories,
            photos: {
              create: [
                { url: dtoWithMedia.photoUrls[0], type: 'PHOTO' },
                { url: dtoWithMedia.videoUrl, type: 'VIDEO' },
              ],
            },
          }),
        }),
      );
    });
  });

  // ─── take ────────────

  describe('take', () => {
    const workshopAdminId = 'wa-1';
    const requestId = 'dr-1';

    it('debe permitir que un taller tome una solicitud PENDING', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId });
      prisma.diagnosticRequest.updateMany.mockResolvedValue({ count: 1 });
      const updated = {
        id: requestId,
        status: DiagnosticRequestStatus.TAKEN,
        workshopId: 'ws-1',
        vehicle: { id: 'v-1' },
        workshop: { id: 'ws-1' },
      };
      prisma.diagnosticRequest.findUnique.mockResolvedValue(updated);

      const result = await service.take(requestId, workshopAdminId);

      expect(result!.status).toBe(DiagnosticRequestStatus.TAKEN);
      expect(result!.workshopId).toBe('ws-1');
      expect(prisma.diagnosticRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: requestId,
            status: DiagnosticRequestStatus.PENDING,
            workshopId: null,
          }),
        }),
      );
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'TAKE_DIAGNOSTIC_REQUEST' }),
      );
    });

    it('debe lanzar ConflictException si la solicitud ya fue tomada (concurrencia)', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId });
      prisma.diagnosticRequest.updateMany.mockResolvedValue({ count: 0 });
      // Existe pero ya fue tomada
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.TAKEN,
        workshopId: 'ws-otro',
      });

      await expect(service.take(requestId, workshopAdminId)).rejects.toThrow(ConflictException);
    });

    it('debe lanzar NotFoundException si la solicitud no existe', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId });
      prisma.diagnosticRequest.updateMany.mockResolvedValue({ count: 0 });
      prisma.diagnosticRequest.findUnique.mockResolvedValue(null);

      await expect(service.take(requestId, workshopAdminId)).rejects.toThrow(NotFoundException);
    });

    it('debe lanzar NotFoundException si el admin no tiene taller', async () => {
      prisma.workshop.findUnique.mockResolvedValue(null);

      await expect(service.take(requestId, workshopAdminId)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── diagnose ────────────

  describe('diagnose', () => {
    const workshopAdminId = 'wa-1';
    const requestId = 'dr-1';
    const dto = { findings: 'Balatas desgastadas', recommendation: 'Cambiar balatas' };

    it('debe registrar el diagnóstico para una solicitud en estado TAKEN', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId });
      prisma.diagnosticRequest.findUnique
        .mockResolvedValueOnce({
          id: requestId,
          status: DiagnosticRequestStatus.TAKEN,
          workshopId: 'ws-1',
        })
        .mockResolvedValueOnce({
          id: requestId,
          status: DiagnosticRequestStatus.DIAGNOSED,
          workshopId: 'ws-1',
          diagnosis: { findings: dto.findings, recommendation: dto.recommendation },
          vehicle: { id: 'v-1' },
          photos: [],
        });

      const diagnosisRecord = { id: 'diag-1', ...dto, diagnosticRequestId: requestId };
      (prisma as any).$transaction.mockResolvedValue([diagnosisRecord, {}]);

      const result = await service.diagnose(requestId, workshopAdminId, dto);

      expect(result!.status).toBe(DiagnosticRequestStatus.DIAGNOSED);
      expect((prisma as any).$transaction).toHaveBeenCalled();
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'DIAGNOSE_REQUEST' }),
      );
    });

    it('debe persistir estimatedHours y services en el diagnóstico', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId });
      const dtoWithExtras = {
        ...dto,
        estimatedHours: 3.5,
        services: [{ name: 'Cambio de balatas' }],
      };
      prisma.diagnosticRequest.findUnique
        .mockResolvedValueOnce({
          id: requestId,
          status: DiagnosticRequestStatus.TAKEN,
          workshopId: 'ws-1',
        })
        .mockResolvedValueOnce({
          id: requestId,
          status: DiagnosticRequestStatus.DIAGNOSED,
          workshopId: 'ws-1',
          diagnosis: {
            findings: dto.findings,
            recommendation: dto.recommendation,
            estimatedHours: 3.5,
            services: [{ name: 'Cambio de balatas' }],
          },
          vehicle: { id: 'v-1' },
          photos: [],
        });

      (prisma as any).$transaction.mockResolvedValue([{ id: 'diag-1' }, {}]);

      const result = await service.diagnose(requestId, workshopAdminId, dtoWithExtras);

      expect(result!.diagnosis!.estimatedHours).toBe(3.5);
      expect(result!.diagnosis!.services).toEqual([{ name: 'Cambio de balatas' }]);
      // Verificar que se construyó el create de Prisma con estimatedHours y services anidados
      expect(prisma.diagnosis.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            estimatedHours: 3.5,
            services: { create: [{ name: 'Cambio de balatas' }] },
          }),
        }),
      );
    });

    it('debe lanzar BadRequestException si la solicitud no está en TAKEN', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.PENDING,
        workshopId: null,
      });

      await expect(service.diagnose(requestId, workshopAdminId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('debe lanzar ForbiddenException si la solicitud no pertenece al taller del admin', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.TAKEN,
        workshopId: 'ws-otro',
      });

      await expect(service.diagnose(requestId, workshopAdminId, dto)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('debe lanzar NotFoundException si la solicitud no existe', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId });
      prisma.diagnosticRequest.findUnique.mockResolvedValue(null);

      await expect(service.diagnose(requestId, workshopAdminId, dto)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── respond (cotización competitiva) ────────────

  describe('respond', () => {
    const workshopAdminId = 'wa-1';
    const requestId = 'dr-1';
    const dto = {
      proposedDate: '2026-12-10T10:00:00.000Z',
      proposedTime: '8:00 AM',
      comment: 'Podemos atenderlo',
      estimatedPrice: '150000.00',
    };

    it('debe crear la respuesta con estimatedPrice y notificar al cliente', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId, name: 'Taller A' });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.PENDING,
        clientId: 'client-1',
      });
      prisma.workshopResponse.findUnique.mockResolvedValue(null);
      prisma.workshopResponse.create.mockResolvedValue({
        id: 'wr-1',
        diagnosticRequestId: requestId,
        workshopId: 'ws-1',
        estimatedPrice: dto.estimatedPrice,
        workshop: { id: 'ws-1', name: 'Taller A' },
      });

      const result = await service.respond(requestId, workshopAdminId, dto);

      expect(result.estimatedPrice).toBe(dto.estimatedPrice);
      expect(prisma.workshopResponse.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ estimatedPrice: dto.estimatedPrice }),
        }),
      );
      expect(notifications.createInAppNotification).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'client-1', type: 'DIAGNOSTIC_RESPONSE' }),
      );
    });

    it('debe lanzar BadRequestException si estimatedPrice es 0 o negativo', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId, name: 'Taller A' });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.PENDING,
        clientId: 'client-1',
      });
      prisma.workshopResponse.findUnique.mockResolvedValue(null);

      await expect(
        service.respond(requestId, workshopAdminId, { ...dto, estimatedPrice: '0.00' }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.workshopResponse.create).not.toHaveBeenCalled();
    });

    it('debe lanzar ConflictException si el taller ya respondió (incluye rechazos previos)', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId, name: 'Taller A' });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.PENDING,
        clientId: 'client-1',
      });
      prisma.workshopResponse.findUnique.mockResolvedValue({ id: 'wr-existing' });

      await expect(service.respond(requestId, workshopAdminId, dto)).rejects.toThrow(ConflictException);
      expect(prisma.workshopResponse.create).not.toHaveBeenCalled();
    });

    it('debe lanzar BadRequestException si la solicitud no está PENDING', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId, name: 'Taller A' });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.TAKEN,
        clientId: 'client-1',
      });

      await expect(service.respond(requestId, workshopAdminId, dto)).rejects.toThrow(BadRequestException);
    });
  });

  // ─── decline ────────────

  describe('decline', () => {
    const workshopAdminId = 'wa-1';
    const requestId = 'dr-1';
    const dto = { reason: 'No tenemos disponibilidad esta semana' };

    it('debe crear la respuesta de rechazo y notificar a SUPER_ADMIN', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId, name: 'Taller A' });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.PENDING,
      });
      prisma.workshopResponse.create.mockResolvedValue({
        id: 'wr-1',
        diagnosticRequestId: requestId,
        workshopId: 'ws-1',
        declined: true,
        declineReason: dto.reason,
      });
      prisma.user.findMany.mockResolvedValue([{ id: 'sa-1' }, { id: 'sa-2' }]);

      const result = await service.decline(requestId, workshopAdminId, dto);

      expect(result.declined).toBe(true);
      expect(prisma.workshopResponse.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ declined: true, declineReason: dto.reason }),
        }),
      );
      // Esperar a que la notificación fire-and-forget se resuelva
      await new Promise((r) => setImmediate(r));
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { role: Role.SUPER_ADMIN } }),
      );
      expect(notifications.createInAppNotification).toHaveBeenCalledTimes(2);
    });

    it('debe lanzar BadRequestException si la solicitud no está PENDING', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId, name: 'Taller A' });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.TAKEN,
      });

      await expect(service.decline(requestId, workshopAdminId, dto)).rejects.toThrow(BadRequestException);
      expect(prisma.workshopResponse.create).not.toHaveBeenCalled();
    });

    it('debe lanzar ConflictException si el taller ya respondió (violación P2002)', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: workshopAdminId, name: 'Taller A' });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        status: DiagnosticRequestStatus.PENDING,
      });
      const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '6.0.0',
      });
      prisma.workshopResponse.create.mockRejectedValue(prismaError);

      await expect(service.decline(requestId, workshopAdminId, dto)).rejects.toThrow(ConflictException);
    });

    it('debe lanzar NotFoundException si el admin no tiene taller', async () => {
      prisma.workshop.findUnique.mockResolvedValue(null);

      await expect(service.decline(requestId, workshopAdminId, dto)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── selectWorkshop ────────────

  describe('selectWorkshop', () => {
    const clientId = 'client-1';
    const requestId = 'dr-1';
    const dto = { workshopResponseId: 'wr-1' };

    it('debe seleccionar el taller, marcar TAKEN y notificar a los NO seleccionados', async () => {
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        clientId,
        status: DiagnosticRequestStatus.PENDING,
      });
      prisma.workshopResponse.findUnique.mockResolvedValue({
        id: 'wr-1',
        diagnosticRequestId: requestId,
        workshopId: 'ws-1',
        declined: false,
      });
      const updatedRequest = {
        id: requestId,
        status: DiagnosticRequestStatus.TAKEN,
        workshopId: 'ws-1',
        vehicle: {},
        workshop: {},
        workshopResponses: [],
      };
      (prisma as any).$transaction.mockImplementation(async (fn: any) => {
        const tx = {
          workshopResponse: { update: jest.fn().mockResolvedValue({}) },
          diagnosticRequest: { update: jest.fn().mockResolvedValue(updatedRequest) },
        };
        return fn(tx);
      });
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: 'wa-ganador' });
      prisma.workshopResponse.findMany.mockResolvedValue([
        { id: 'wr-2', workshop: { adminId: 'wa-perdedor' } },
      ]);

      const result = await service.selectWorkshop(requestId, clientId, dto);

      expect(result.status).toBe(DiagnosticRequestStatus.TAKEN);
      // Esperar a que las notificaciones fire-and-forget se resuelvan
      await new Promise((r) => setImmediate(r));
      expect(prisma.workshopResponse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            diagnosticRequestId: requestId,
            declined: false,
            id: { not: 'wr-1' },
          }),
        }),
      );
      expect(notifications.createInAppNotification).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'wa-perdedor', type: 'WORKSHOP_NOT_SELECTED' }),
      );
      expect(notifications.createInAppNotification).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'wa-ganador', type: 'WORKSHOP_SELECTED' }),
      );
    });

    it('debe lanzar BadRequestException si la respuesta seleccionada está rechazada (declined)', async () => {
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        clientId,
        status: DiagnosticRequestStatus.PENDING,
      });
      prisma.workshopResponse.findUnique.mockResolvedValue({
        id: 'wr-1',
        diagnosticRequestId: requestId,
        workshopId: 'ws-1',
        declined: true,
      });

      await expect(service.selectWorkshop(requestId, clientId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('debe lanzar ConflictException si la solicitud ya no está PENDING (ya fue elegida)', async () => {
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: requestId,
        clientId,
        status: DiagnosticRequestStatus.TAKEN,
      });

      await expect(service.selectWorkshop(requestId, clientId, dto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // ─── findAll ────────────

  describe('findAll', () => {
    it('CLIENT: debe listar solo sus propias solicitudes', async () => {
      prisma.diagnosticRequest.findMany.mockResolvedValue([]);
      prisma.diagnosticRequest.count.mockResolvedValue(0);

      await service.findAll('client-1', Role.CLIENT, {});

      const findCall = prisma.diagnosticRequest.findMany.mock.calls[0][0];
      expect(findCall.where.clientId).toBe('client-1');
    });

    it('WORKSHOP_ADMIN: debe listar PENDING + las de su taller', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: 'wa-1' });
      prisma.diagnosticRequest.findMany.mockResolvedValue([]);
      prisma.diagnosticRequest.count.mockResolvedValue(0);

      await service.findAll('wa-1', Role.WORKSHOP_ADMIN, {});

      const findCall = prisma.diagnosticRequest.findMany.mock.calls[0][0];
      expect(findCall.where.OR).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ status: DiagnosticRequestStatus.PENDING }),
          expect.objectContaining({ workshopId: 'ws-1' }),
        ]),
      );
    });

    it('SUPER_ADMIN: debe listar todas sin filtro de userId', async () => {
      prisma.diagnosticRequest.findMany.mockResolvedValue([]);
      prisma.diagnosticRequest.count.mockResolvedValue(0);

      await service.findAll('admin-1', Role.SUPER_ADMIN, {});

      const findCall = prisma.diagnosticRequest.findMany.mock.calls[0][0];
      expect(findCall.where.clientId).toBeUndefined();
      expect(findCall.where.OR).toBeUndefined();
    });

    it('WORKSHOP_ADMIN sin taller: debe lanzar NotFoundException', async () => {
      prisma.workshop.findUnique.mockResolvedValue(null);

      await expect(
        service.findAll('wa-1', Role.WORKSHOP_ADMIN, {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe aplicar paginación correctamente', async () => {
      prisma.diagnosticRequest.findMany.mockResolvedValue([]);
      prisma.diagnosticRequest.count.mockResolvedValue(25);

      const result = await service.findAll('client-1', Role.CLIENT, { page: 2, limit: 5 });

      expect(result.page).toBe(2);
      expect(result.limit).toBe(5);
      expect(result.totalPages).toBe(5);
      const findCall = prisma.diagnosticRequest.findMany.mock.calls[0][0];
      expect(findCall.skip).toBe(5);
      expect(findCall.take).toBe(5);
    });

    it('WORKSHOP_ADMIN: no debe ver el precio/nombre de talleres competidores en el listado', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: 'wa-1' });
      prisma.diagnosticRequest.findMany.mockResolvedValue([
        {
          id: 'dr-1',
          status: DiagnosticRequestStatus.PENDING,
          workshopResponses: [
            { id: 'wr-1', workshopId: 'ws-1', estimatedPrice: 100000 },
            { id: 'wr-2', workshopId: 'ws-2', estimatedPrice: 999999 },
          ],
        },
      ]);
      prisma.diagnosticRequest.count.mockResolvedValue(1);

      const result = await service.findAll('wa-1', Role.WORKSHOP_ADMIN, {});

      expect(result.data[0].workshopResponses).toHaveLength(1);
      expect(result.data[0].workshopResponses[0].workshopId).toBe('ws-1');
    });
  });

  // ─── findOne ────────────

  describe('findOne', () => {
    it('debe devolver la solicitud si el cliente es dueño', async () => {
      const request = {
        id: 'dr-1',
        clientId: 'client-1',
        status: DiagnosticRequestStatus.PENDING,
        vehicle: {},
        photos: [],
        diagnosis: null,
      };
      prisma.diagnosticRequest.findUnique.mockResolvedValue(request);

      const result = await service.findOne('dr-1', 'client-1', Role.CLIENT);

      expect(result.id).toBe('dr-1');
    });

    it('debe lanzar ForbiddenException si un CLIENT intenta ver solicitud ajena', async () => {
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: 'dr-1',
        clientId: 'otro-cliente',
        status: DiagnosticRequestStatus.PENDING,
      });

      await expect(
        service.findOne('dr-1', 'client-1', Role.CLIENT),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar NotFoundException si la solicitud no existe', async () => {
      prisma.diagnosticRequest.findUnique.mockResolvedValue(null);

      await expect(
        service.findOne('dr-nonexistent', 'client-1', Role.CLIENT),
      ).rejects.toThrow(NotFoundException);
    });

    it('debe lanzar ForbiddenException si un TECHNICIAN intenta ver una solicitud', async () => {
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: 'dr-1',
        clientId: 'client-1',
        status: DiagnosticRequestStatus.PENDING,
        vehicle: {},
        photos: [],
        diagnosis: null,
      });

      await expect(
        service.findOne('dr-1', 'tech-1', Role.TECHNICIAN),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar ForbiddenException si un SUPPLIER_ADMIN intenta ver una solicitud', async () => {
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: 'dr-1',
        clientId: 'client-1',
        status: DiagnosticRequestStatus.PENDING,
        vehicle: {},
        photos: [],
        diagnosis: null,
      });

      await expect(
        service.findOne('dr-1', 'sup-1', Role.SUPPLIER_ADMIN),
      ).rejects.toThrow(ForbiddenException);
    });

    it('WORKSHOP_ADMIN con solicitud PENDING: solo debe ver su propia respuesta, nunca el precio/nombre de talleres competidores', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: 'wa-1' });
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: 'dr-1',
        clientId: 'client-1',
        status: DiagnosticRequestStatus.PENDING,
        workshopId: null,
        vehicle: {},
        photos: [],
        diagnosis: null,
        workshopResponses: [
          { id: 'wr-1', workshopId: 'ws-1', estimatedPrice: 100000, workshop: { id: 'ws-1', name: 'Taller A' } },
          { id: 'wr-2', workshopId: 'ws-2', estimatedPrice: 999999, workshop: { id: 'ws-2', name: 'Taller B' } },
        ],
      });

      const result = await service.findOne('dr-1', 'wa-1', Role.WORKSHOP_ADMIN);

      expect(result.workshopResponses).toHaveLength(1);
      expect(result.workshopResponses[0].workshopId).toBe('ws-1');
    });

    it('CLIENT debe ver TODAS las respuestas de los talleres (nombre y precio visibles)', async () => {
      prisma.diagnosticRequest.findUnique.mockResolvedValue({
        id: 'dr-1',
        clientId: 'client-1',
        status: DiagnosticRequestStatus.PENDING,
        vehicle: {},
        photos: [],
        diagnosis: null,
        workshopResponses: [
          { id: 'wr-1', workshopId: 'ws-1', estimatedPrice: 100000, workshop: { id: 'ws-1', name: 'Taller A' } },
          { id: 'wr-2', workshopId: 'ws-2', estimatedPrice: 999999, workshop: { id: 'ws-2', name: 'Taller B' } },
        ],
      });

      const result = await service.findOne('dr-1', 'client-1', Role.CLIENT);

      expect(result.workshopResponses).toHaveLength(2);
    });
  });

  // ─── findAll con filtro de status para WORKSHOP_ADMIN ────────────

  describe('findAll — WORKSHOP_ADMIN con filtro de status', () => {
    it('debe combinar filtro de rol + status PENDING correctamente', async () => {
      prisma.workshop.findUnique.mockResolvedValue({ id: 'ws-1', adminId: 'wa-1' });
      prisma.diagnosticRequest.findMany.mockResolvedValue([]);
      prisma.diagnosticRequest.count.mockResolvedValue(0);

      await service.findAll('wa-1', Role.WORKSHOP_ADMIN, {
        status: DiagnosticRequestStatus.PENDING,
      });

      const findCall = prisma.diagnosticRequest.findMany.mock.calls[0][0];
      expect(findCall.where.AND).toBeDefined();
    });
  });

  // ─── WX-045: Notificación a talleres ────────────

  describe('notifyVerifiedWorkshops', () => {
    it('debe notificar solo a talleres verificados, activos con admin activo', async () => {
      prisma.workshop.findMany.mockResolvedValue([
        { id: 'ws-1', name: 'Taller A', admin: { email: 'a@t.com', firstName: 'A', status: 'ACTIVE' } },
        { id: 'ws-2', name: 'Taller B', admin: { email: 'b@t.com', firstName: 'B', status: 'ACTIVE' } },
      ]);

      await service.notifyVerifiedWorkshops('Motor ruidoso');

      expect(prisma.workshop.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isVerified: true,
            isActive: true,
            admin: { status: 'ACTIVE' },
          }),
        }),
      );
      expect(notifications.sendNewDiagnosticRequestEmail).toHaveBeenCalledTimes(2);
    });

    it('no debe lanzar error si no hay talleres', async () => {
      prisma.workshop.findMany.mockResolvedValue([]);

      await expect(service.notifyVerifiedWorkshops('test')).resolves.not.toThrow();
      expect(notifications.sendNewDiagnosticRequestEmail).not.toHaveBeenCalled();
    });

    it('no debe bloquear si falla el envío de notificaciones', async () => {
      prisma.workshop.findMany.mockRejectedValue(new Error('DB error'));

      // No debe lanzar — el error se captura internamente
      await expect(service.notifyVerifiedWorkshops('test')).resolves.not.toThrow();
    });
  });

  // ─── WX-045: create envía notificación ────────────

  describe('create — notificación a talleres', () => {
    it('debe enviar notificaciones a talleres al crear solicitud', async () => {
      const clientId = 'client-1';
      const dto = { vehicleId: 'v-1', description: 'Motor ruidoso', serviceCategories: [ServiceCategory.ENGINE] };

      prisma.vehicle.findUnique.mockResolvedValue({ id: 'v-1', ownerId: clientId });
      prisma.diagnosticRequest.create.mockResolvedValue({
        id: 'dr-1',
        ...dto,
        clientId,
        status: DiagnosticRequestStatus.PENDING,
        vehicle: { id: 'v-1' },
      });
      prisma.workshop.findMany.mockResolvedValue([]);

      await service.create(clientId, dto);

      // Verifica que se intentó notificar (workshop.findMany se llamó para buscar talleres)
      expect(prisma.workshop.findMany).toHaveBeenCalled();
    });
  });

  // ─── WX-048: Reenvío de notificaciones ────────────

  describe('handleResendNotifications', () => {
    it('debe reenviar notificaciones para solicitudes PENDING >24h sin reenvío previo', async () => {
      const staleRequest = {
        id: 'dr-old',
        description: 'Problema viejo',
        status: DiagnosticRequestStatus.PENDING,
        lastResendAt: null,
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
      };

      prisma.diagnosticRequest.findMany.mockResolvedValue([staleRequest]);
      prisma.workshop.findMany.mockResolvedValue([
        { id: 'ws-1', name: 'Taller A', admin: { email: 'a@t.com', firstName: 'A', status: 'ACTIVE' } },
      ]);
      prisma.diagnosticRequest.update.mockResolvedValue({});

      await service.handleResendNotifications();

      expect(prisma.diagnosticRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'dr-old' },
          data: expect.objectContaining({
            resendCount: { increment: 1 },
          }),
        }),
      );
    });

    it('no debe hacer nada si no hay solicitudes pendientes', async () => {
      prisma.diagnosticRequest.findMany.mockResolvedValue([]);

      await service.handleResendNotifications();

      expect(prisma.diagnosticRequest.update).not.toHaveBeenCalled();
    });

    it('no debe reenviar solicitudes que ya tienen lastResendAt', async () => {
      prisma.diagnosticRequest.findMany.mockResolvedValue([]);

      await service.handleResendNotifications();

      // La query ya filtra lastResendAt: null, así que no debe procesar nada
      const call = prisma.diagnosticRequest.findMany.mock.calls[0][0];
      expect(call.where.lastResendAt).toBeNull();
    });
  });
});
