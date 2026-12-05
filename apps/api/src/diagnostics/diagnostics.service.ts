import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma, DiagnosticRequestStatus, MediaType, Role, UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { CreateDiagnosticRequestDto } from './dto/create-diagnostic-request.dto';
import { DiagnoseDto } from './dto/diagnose.dto';
import { RespondDiagnosticDto } from './dto/respond-diagnostic.dto';
import { DeclineDiagnosticDto } from './dto/decline-diagnostic.dto';
import { SelectWorkshopDto } from './dto/select-workshop.dto';

@Injectable()
export class DiagnosticsService {
  private logger = new Logger(DiagnosticsService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private notifications: NotificationService,
  ) {}

  // ─── WX-044 / RF-014: Crear solicitud de diagnóstico ────────────

  async create(clientId: string, dto: CreateDiagnosticRequestDto) {
    // Validar que el vehículo existe y pertenece al cliente
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: dto.vehicleId },
    });

    if (!vehicle) {
      throw new NotFoundException('Vehículo no encontrado');
    }

    if (vehicle.ownerId !== clientId) {
      throw new ForbiddenException('No puedes solicitar diagnóstico para un vehículo que no te pertenece');
    }

    const photoCreates = (dto.photoUrls ?? []).map((url) => ({
      url,
      type: MediaType.PHOTO,
    }));
    const videoCreate = dto.videoUrl
      ? [{ url: dto.videoUrl, type: MediaType.VIDEO }]
      : [];
    const mediaCreates = [...photoCreates, ...videoCreate];

    const request = await this.prisma.diagnosticRequest.create({
      data: {
        vehicleId: dto.vehicleId,
        clientId,
        description: dto.description,
        serviceCategories: dto.serviceCategories,
        availabilityText: dto.availabilityText,
        preferredDate: dto.preferredDate ? new Date(dto.preferredDate) : undefined,
        status: DiagnosticRequestStatus.PENDING,
        ...(mediaCreates.length && {
          photos: { create: mediaCreates },
        }),
      },
      include: { vehicle: true, photos: true },
    });

    await this.audit.log({
      userId: clientId,
      action: 'CREATE_DIAGNOSTIC_REQUEST',
      entity: 'DiagnosticRequest',
      entityId: request.id,
      newValue: { vehicleId: dto.vehicleId, description: dto.description },
    });

    // WX-045: Notificar a talleres verificados y activos (fire-and-forget)
    this.notifyVerifiedWorkshops(dto.description).catch(() => {});

    return request;
  }

  // ─── HU-08 / HU-09: Listar solicitudes según rol ────────────

  async findAll(
    userId: string,
    role: Role,
    query: { page?: number; limit?: number; status?: DiagnosticRequestStatus },
  ) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 100) : 10;

    const where: Prisma.DiagnosticRequestWhereInput = {};

    // Filtro por rol
    if (role === Role.CLIENT) {
      where.clientId = userId;
    } else if (role === Role.WORKSHOP_ADMIN) {
      // Obtener el taller del admin
      const workshop = await this.prisma.workshop.findUnique({
        where: { adminId: userId },
      });

      if (!workshop) {
        throw new NotFoundException('No tienes un taller asociado');
      }

      // Ver las PENDING (disponibles) + las que su taller ya tomó
      where.OR = [
        { status: DiagnosticRequestStatus.PENDING },
        { workshopId: workshop.id },
      ];
    } else if (role !== Role.SUPER_ADMIN) {
      // Roles no contemplados no ven nada
      throw new ForbiddenException('No tienes permisos para listar solicitudes de diagnóstico');
    }
    // SUPER_ADMIN: sin filtro, ve todas

    // Filtro por status (se aplica sobre el filtro de rol)
    if (query.status) {
      if (where.OR) {
        // Para WORKSHOP_ADMIN con filtro de status, ajustar la lógica
        where.AND = [
          { OR: where.OR },
          { status: query.status },
        ];
        delete where.OR;
      } else {
        where.status = query.status;
      }
    }

    const [data, total] = await Promise.all([
      this.prisma.diagnosticRequest.findMany({
        where,
        include: {
          vehicle: true,
          diagnosis: true,
          workshopResponses: {
            include: {
              workshop: {
                select: { id: true, name: true, city: true, averageRating: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.diagnosticRequest.count({ where }),
    ]);

    let ownWorkshopId: string | null = null;
    if (role === Role.WORKSHOP_ADMIN) {
      const workshop = await this.prisma.workshop.findUnique({ where: { adminId: userId } });
      ownWorkshopId = workshop?.id ?? null;
    }

    return {
      data: data.map((r) => this.scopeWorkshopResponses(r, role, ownWorkshopId)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // Mientras la puja sigue abierta (PENDING), un taller nunca debe ver el
  // precio/nombre de talleres competidores — solo su propia respuesta.
  // El CLIENT y el SUPER_ADMIN siempre ven todas.
  private scopeWorkshopResponses<
    T extends { status: DiagnosticRequestStatus; workshopResponses: { workshopId: string }[] },
  >(request: T, role: Role, ownWorkshopId: string | null): T {
    if (role !== Role.WORKSHOP_ADMIN) return request;

    return {
      ...request,
      workshopResponses: request.workshopResponses.filter(
        (wr) => wr.workshopId === ownWorkshopId,
      ),
    };
  }

  // ─── Detalle de solicitud ────────────

  async findOne(id: string, userId: string, role: Role) {
    const request = await this.prisma.diagnosticRequest.findUnique({
      where: { id },
      include: {
        vehicle: true,
        photos: true,
        diagnosis: { include: { parts: true, services: true } },
        workshopResponses: {
          include: {
            workshop: {
              select: { id: true, name: true, city: true, averageRating: true },
            },
          },
          orderBy: { createdAt: 'asc' as const },
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Solicitud de diagnóstico no encontrada');
    }

    // Validar acceso por rol
    if (role === Role.CLIENT && request.clientId !== userId) {
      throw new ForbiddenException('No tienes acceso a esta solicitud');
    }

    let ownWorkshopId: string | null = null;
    if (role === Role.WORKSHOP_ADMIN) {
      const workshop = await this.prisma.workshop.findUnique({
        where: { adminId: userId },
      });
      ownWorkshopId = workshop?.id ?? null;

      // El taller puede ver solicitudes PENDING (potenciales) o las que ya tomó
      const isAssigned = workshop && request.workshopId === workshop.id;
      const isPending = request.status === DiagnosticRequestStatus.PENDING;

      if (!isPending && !isAssigned) {
        throw new ForbiddenException('No tienes acceso a esta solicitud');
      }
    } else if (role !== Role.CLIENT && role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('No tienes acceso a esta solicitud');
    }

    return this.scopeWorkshopResponses(request, role, ownWorkshopId);
  }

  // ─── WX-046 / RF-016: Taller toma solicitud ────────────

  async take(requestId: string, workshopAdminId: string) {
    // Buscar el taller del admin
    const workshop = await this.prisma.workshop.findUnique({
      where: { adminId: workshopAdminId },
    });

    if (!workshop) {
      throw new NotFoundException('No tienes un taller asociado');
    }

    // CRITICO: Control de concurrencia atómico.
    // updateMany con condición status=PENDING y workshopId=null.
    // Si otro taller ya la tomó, count será 0.
    const result = await this.prisma.diagnosticRequest.updateMany({
      where: {
        id: requestId,
        status: DiagnosticRequestStatus.PENDING,
        workshopId: null,
      },
      data: {
        workshopId: workshop.id,
        status: DiagnosticRequestStatus.TAKEN,
        takenAt: new Date(),
      },
    });

    if (result.count === 0) {
      // Verificar si existe para dar un mensaje apropiado
      const existing = await this.prisma.diagnosticRequest.findUnique({
        where: { id: requestId },
      });

      if (!existing) {
        throw new NotFoundException('Solicitud de diagnóstico no encontrada');
      }

      throw new ConflictException(
        'Esta solicitud ya fue tomada por otro taller o no está disponible',
      );
    }

    // Recuperar el registro actualizado para retornarlo
    const updated = await this.prisma.diagnosticRequest.findUnique({
      where: { id: requestId },
      include: { vehicle: true, workshop: true },
    });

    await this.audit.log({
      userId: workshopAdminId,
      action: 'TAKE_DIAGNOSTIC_REQUEST',
      entity: 'DiagnosticRequest',
      entityId: requestId,
      newValue: { workshopId: workshop.id, status: DiagnosticRequestStatus.TAKEN },
    });

    return updated;
  }

  // ─── WX-047 / RF-017: Registrar resultado del diagnóstico ────────────

  async diagnose(requestId: string, workshopAdminId: string, dto: DiagnoseDto) {
    // Buscar el taller del admin
    const workshop = await this.prisma.workshop.findUnique({
      where: { adminId: workshopAdminId },
    });

    if (!workshop) {
      throw new NotFoundException('No tienes un taller asociado');
    }

    // Validar que la solicitud existe, está en TAKEN y pertenece al taller del admin
    const request = await this.prisma.diagnosticRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Solicitud de diagnóstico no encontrada');
    }

    if (request.status !== DiagnosticRequestStatus.TAKEN) {
      throw new BadRequestException(
        `No se puede diagnosticar una solicitud en estado ${request.status}. Debe estar en TAKEN.`,
      );
    }

    if (request.workshopId !== workshop.id) {
      throw new ForbiddenException('Esta solicitud no pertenece a tu taller');
    }

    // Crear el diagnóstico y actualizar el estado en una transacción
    const [diagnosis] = await this.prisma.$transaction([
      this.prisma.diagnosis.create({
        data: {
          diagnosticRequestId: requestId,
          findings: dto.findings,
          recommendation: dto.recommendation,
          estimatedHours: dto.estimatedHours,
          ...(dto.parts?.length && {
            parts: {
              create: dto.parts.map((p) => ({
                name: p.name,
                quantity: p.quantity ?? 1,
              })),
            },
          }),
          ...(dto.services?.length && {
            services: {
              create: dto.services.map((s) => ({
                name: s.name,
              })),
            },
          }),
        },
      }),
      this.prisma.diagnosticRequest.update({
        where: { id: requestId },
        data: {
          status: DiagnosticRequestStatus.DIAGNOSED,
          diagnosedAt: new Date(),
        },
      }),
    ]);

    await this.audit.log({
      userId: workshopAdminId,
      action: 'DIAGNOSE_REQUEST',
      entity: 'DiagnosticRequest',
      entityId: requestId,
      newValue: {
        findings: dto.findings,
        recommendation: dto.recommendation,
        parts: dto.parts,
        estimatedHours: dto.estimatedHours,
        services: dto.services,
      },
    });

    return this.prisma.diagnosticRequest.findUnique({
      where: { id: requestId },
      include: {
        vehicle: true,
        diagnosis: { include: { parts: true, services: true } },
        photos: true,
      },
    });
  }

  // ─── Taller propone fecha para atender solicitud ────────────

  async respond(requestId: string, workshopAdminId: string, dto: RespondDiagnosticDto) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { adminId: workshopAdminId },
    });

    if (!workshop) {
      throw new NotFoundException('No tienes un taller asociado');
    }

    const request = await this.prisma.diagnosticRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Solicitud de diagnóstico no encontrada');
    }

    if (request.status !== DiagnosticRequestStatus.PENDING) {
      throw new BadRequestException('Solo se puede responder a solicitudes en estado PENDING');
    }

    const existing = await this.prisma.workshopResponse.findUnique({
      where: {
        diagnosticRequestId_workshopId: {
          diagnosticRequestId: requestId,
          workshopId: workshop.id,
        },
      },
    });

    if (existing) {
      throw new ConflictException('Tu taller ya respondió a esta solicitud');
    }

    if (Number(dto.estimatedPrice) <= 0) {
      throw new BadRequestException('El precio estimado debe ser mayor a 0');
    }

    const response = await this.prisma.workshopResponse.create({
      data: {
        diagnosticRequestId: requestId,
        workshopId: workshop.id,
        proposedDate: new Date(dto.proposedDate),
        proposedTime: dto.proposedTime,
        comment: dto.comment,
        estimatedPrice: dto.estimatedPrice,
      },
      include: {
        workshop: {
          select: { id: true, name: true, city: true, averageRating: true },
        },
      },
    });

    await this.audit.log({
      userId: workshopAdminId,
      action: 'RESPOND_DIAGNOSTIC_REQUEST',
      entity: 'WorkshopResponse',
      entityId: response.id,
      newValue: { workshopId: workshop.id, proposedDate: dto.proposedDate, estimatedPrice: dto.estimatedPrice },
    });

    this.notifications.createInAppNotification({
      userId: request.clientId,
      title: 'Un taller respondió a tu solicitud',
      body: `${workshop.name} ha propuesto atenderte. Revisa las propuestas.`,
      type: 'DIAGNOSTIC_RESPONSE',
      entityId: requestId,
    }).catch(() => {});

    return response;
  }

  // ─── Taller rechaza una solicitud ────────────

  async decline(requestId: string, workshopAdminId: string, dto: DeclineDiagnosticDto) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { adminId: workshopAdminId },
    });

    if (!workshop) {
      throw new NotFoundException('No tienes un taller asociado');
    }

    const request = await this.prisma.diagnosticRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Solicitud de diagnóstico no encontrada');
    }

    if (request.status !== DiagnosticRequestStatus.PENDING) {
      throw new BadRequestException('Solo se puede rechazar solicitudes en estado PENDING');
    }

    let response;
    try {
      response = await this.prisma.workshopResponse.create({
        data: {
          diagnosticRequestId: requestId,
          workshopId: workshop.id,
          declined: true,
          declineReason: dto.reason,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Tu taller ya respondió a esta solicitud');
      }
      throw error;
    }

    await this.audit.log({
      userId: workshopAdminId,
      action: 'DECLINE_DIAGNOSTIC_REQUEST',
      entity: 'WorkshopResponse',
      entityId: response.id,
      newValue: { workshopId: workshop.id, reason: dto.reason },
    });

    this.notifySuperAdminsOfDecline(workshop.name, dto.reason, requestId).catch(() => {});

    return response;
  }

  // ─── Notificar a SUPER_ADMIN cuando un taller rechaza una solicitud ────────────

  private async notifySuperAdminsOfDecline(workshopName: string, reason: string, requestId: string) {
    try {
      const superAdmins = await this.prisma.user.findMany({
        where: { role: Role.SUPER_ADMIN },
        select: { id: true },
      });

      const results = await Promise.allSettled(
        superAdmins.map((admin) =>
          this.notifications.createInAppNotification({
            userId: admin.id,
            title: 'Un taller rechazó una solicitud de diagnóstico',
            body: `${workshopName} rechazó atender la solicitud. Motivo: ${reason}`,
            type: 'DIAGNOSTIC_REQUEST_DECLINED',
            entityId: requestId,
          }),
        ),
      );

      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed > 0) {
        this.logger.warn(
          `DECLINE: ${failed}/${superAdmins.length} notificaciones a SUPER_ADMIN fallaron`,
        );
      }
    } catch (error) {
      this.logger.error('Error al notificar a SUPER_ADMIN sobre rechazo', error);
    }
  }

  // ─── Cliente elige un taller ────────────

  async selectWorkshop(requestId: string, clientId: string, dto: SelectWorkshopDto) {
    const request = await this.prisma.diagnosticRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Solicitud de diagnóstico no encontrada');
    }

    if (request.clientId !== clientId) {
      throw new ForbiddenException('No tienes acceso a esta solicitud');
    }

    if (request.status !== DiagnosticRequestStatus.PENDING) {
      throw new ConflictException('Esta solicitud ya fue tomada o no está disponible');
    }

    const workshopResponse = await this.prisma.workshopResponse.findUnique({
      where: { id: dto.workshopResponseId },
    });

    if (!workshopResponse || workshopResponse.diagnosticRequestId !== requestId) {
      throw new BadRequestException('La respuesta seleccionada no pertenece a esta solicitud');
    }

    if (workshopResponse.declined) {
      throw new BadRequestException('No puedes seleccionar un taller que rechazó la solicitud');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.workshopResponse.update({
        where: { id: dto.workshopResponseId },
        data: { isSelected: true },
      });

      return tx.diagnosticRequest.update({
        where: { id: requestId },
        data: {
          workshopId: workshopResponse.workshopId,
          status: DiagnosticRequestStatus.TAKEN,
          takenAt: new Date(),
        },
        include: {
          vehicle: true,
          workshop: true,
          workshopResponses: {
            include: {
              workshop: {
                select: { id: true, name: true, city: true, averageRating: true },
              },
            },
          },
        },
      });
    });

    await this.audit.log({
      userId: clientId,
      action: 'SELECT_WORKSHOP',
      entity: 'DiagnosticRequest',
      entityId: requestId,
      newValue: { workshopId: workshopResponse.workshopId, workshopResponseId: dto.workshopResponseId },
    });

    const selectedWorkshop = await this.prisma.workshop.findUnique({ where: { id: workshopResponse.workshopId } });
    if (selectedWorkshop?.adminId) {
      this.notifications.createInAppNotification({
        userId: selectedWorkshop.adminId,
        title: 'Un cliente te ha seleccionado',
        body: 'Has sido elegido para atender una solicitud de diagnóstico.',
        type: 'WORKSHOP_SELECTED',
        entityId: requestId,
      }).catch(() => {});
    }

    // Avisar a los demás talleres que respondieron (no rechazados) que no fueron seleccionados
    this.notifyNonSelectedWorkshops(requestId, dto.workshopResponseId).catch(() => {});

    return updated;
  }

  // ─── Notificar a los talleres no seleccionados tras elegir uno ────────────

  private async notifyNonSelectedWorkshops(requestId: string, selectedResponseId: string) {
    try {
      const otherResponses = await this.prisma.workshopResponse.findMany({
        where: {
          diagnosticRequestId: requestId,
          declined: false,
          id: { not: selectedResponseId },
        },
        include: { workshop: { select: { adminId: true } } },
      });

      const results = await Promise.allSettled(
        otherResponses.map((r) =>
          this.notifications.createInAppNotification({
            userId: r.workshop.adminId,
            title: 'Tu propuesta no fue seleccionada',
            body: 'Tu propuesta no fue seleccionada para esta solicitud.',
            type: 'WORKSHOP_NOT_SELECTED',
            entityId: requestId,
          }),
        ),
      );

      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed > 0) {
        this.logger.warn(
          `SELECT_WORKSHOP: ${failed}/${otherResponses.length} notificaciones a talleres no seleccionados fallaron`,
        );
      }
    } catch (error) {
      this.logger.error('Error al notificar talleres no seleccionados', error);
    }
  }

  // ─── Cliente confirma llegada al taller ────────────

  async confirmArrival(requestId: string, clientId: string) {
    const request = await this.prisma.diagnosticRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Solicitud de diagnóstico no encontrada');
    }

    if (request.clientId !== clientId) {
      throw new ForbiddenException('No tienes acceso a esta solicitud');
    }

    if (request.status !== DiagnosticRequestStatus.TAKEN) {
      throw new BadRequestException('Solo se puede confirmar llegada en solicitudes con estado TAKEN');
    }

    if (request.clientArrived) {
      throw new ConflictException('Ya se confirmó la llegada anteriormente');
    }

    const updated = await this.prisma.diagnosticRequest.update({
      where: { id: requestId },
      data: {
        clientArrived: true,
        arrivedAt: new Date(),
      },
      include: { vehicle: true, workshop: true },
    });

    await this.audit.log({
      userId: clientId,
      action: 'CONFIRM_ARRIVAL',
      entity: 'DiagnosticRequest',
      entityId: requestId,
      newValue: { clientArrived: true },
    });

    if (request.workshopId) {
      const workshop = await this.prisma.workshop.findUnique({
        where: { id: request.workshopId },
      });
      if (workshop?.adminId) {
        this.notifications.createInAppNotification({
          userId: workshop.adminId,
          title: 'El cliente ha llegado',
          body: 'El cliente confirmó su llegada al taller.',
          type: 'CLIENT_ARRIVED',
          entityId: requestId,
        }).catch(() => {});
      }
    }

    return updated;
  }

  // ─── WX-045: Notificar talleres verificados y activos ────────────

  async notifyVerifiedWorkshops(description: string) {
    try {
      const workshops = await this.prisma.workshop.findMany({
        where: {
          isVerified: true,
          isActive: true,
          admin: { status: UserStatus.ACTIVE },
        },
        include: { admin: { select: { email: true, firstName: true, status: true } } },
      });

      const results = await Promise.allSettled(
        workshops.map((ws) =>
          this.notifications.sendNewDiagnosticRequestEmail(
            ws.admin.email,
            ws.name,
            description,
          ),
        ),
      );

      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed > 0) {
        this.logger.warn(
          `WX-045: ${failed}/${workshops.length} notificaciones a talleres fallaron`,
        );
      }
    } catch (error) {
      // No bloquear la creación de la solicitud si falla la notificación
      this.logger.error('WX-045: Error al notificar talleres', error);
    }
  }

  // ─── WX-048: Reenvío de notificación tras 24h sin respuesta ────────────

  @Cron(CronExpression.EVERY_HOUR)
  async handleResendNotifications() {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Buscar solicitudes PENDING creadas hace >24h que no han sido reenviadas
    const staleRequests = await this.prisma.diagnosticRequest.findMany({
      where: {
        status: DiagnosticRequestStatus.PENDING,
        createdAt: { lt: twentyFourHoursAgo },
        lastResendAt: null,
      },
    });

    if (staleRequests.length === 0) return;

    this.logger.log(`WX-048: ${staleRequests.length} solicitudes pendientes >24h, reenviando notificaciones`);

    for (const request of staleRequests) {
      try {
        await this.notifyVerifiedWorkshops(request.description);

        await this.prisma.diagnosticRequest.update({
          where: { id: request.id },
          data: {
            resendCount: { increment: 1 },
            lastResendAt: new Date(),
          },
        });
      } catch (error) {
        this.logger.error(`WX-048: Error al reenviar notificación para solicitud ${request.id}`, error);
      }
    }
  }

  // ─── Editar solicitud (solo PENDING, solo el dueño) ────────────

  async update(requestId: string, clientId: string, dto: { description?: string }) {
    const request = await this.prisma.diagnosticRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new NotFoundException('Solicitud no encontrada');
    if (request.clientId !== clientId) throw new ForbiddenException('No tienes acceso a esta solicitud');
    if (request.status !== DiagnosticRequestStatus.PENDING) {
      throw new ConflictException('Solo se pueden editar solicitudes pendientes');
    }

    return this.prisma.diagnosticRequest.update({
      where: { id: requestId },
      data: { description: dto.description },
      include: { vehicle: true },
    });
  }

  // ─── Cancelar/eliminar solicitud (solo PENDING, solo el dueño) ────────────

  async cancel(requestId: string, clientId: string) {
    const request = await this.prisma.diagnosticRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new NotFoundException('Solicitud no encontrada');
    if (request.clientId !== clientId) throw new ForbiddenException('No tienes acceso a esta solicitud');
    if (request.status !== DiagnosticRequestStatus.PENDING) {
      throw new ConflictException('Solo se pueden cancelar solicitudes pendientes');
    }

    await this.prisma.diagnosticRequest.delete({ where: { id: requestId } });
    return { message: 'Solicitud eliminada' };
  }
}
