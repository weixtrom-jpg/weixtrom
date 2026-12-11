import {
  Injectable,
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
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { ListWorkOrdersQueryDto } from './dto/list-work-orders-query.dto';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { CreateInterventionStepDto } from './dto/create-intervention-step.dto';
import { UpdateInterventionStepDto } from './dto/update-intervention-step.dto';
import { CreateSurveyDto } from './dto/create-survey.dto';

@Injectable()
export class WorkOrdersService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationService,
  ) {}

  // ─── Includes reutilizables ────────────

  private static readonly CLIENT_SELECT = {
    id: true,
    firstName: true,
    lastName: true,
    email: true,
    phone: true,
  };

  private readonly listInclude = {
    quotation: {
      include: {
        items: true,
        diagnosticRequest: {
          include: { vehicle: true, client: { select: WorkOrdersService.CLIENT_SELECT } },
        },
      },
    },
    technician: { select: { id: true, firstName: true, lastName: true } },
    workshop: { select: { id: true, name: true, city: true } },
    statusHistory: { orderBy: { createdAt: 'desc' as const } },
    interventionSteps: { orderBy: { createdAt: 'asc' as const } },
  };

  private readonly detailInclude = {
    quotation: {
      include: {
        items: true,
        diagnosticRequest: {
          include: { vehicle: true, client: { select: WorkOrdersService.CLIENT_SELECT } },
        },
      },
    },
    technician: { select: { id: true, firstName: true, lastName: true, email: true } },
    workshop: { select: { id: true, name: true, city: true } },
    statusHistory: { orderBy: { createdAt: 'desc' as const } },
    interventionSteps: {
      orderBy: { createdAt: 'asc' as const },
      include: { photos: true },
    },
    survey: true,
  };

  // El front-end espera order.vehicle/order.client "aplanados" directamente en la
  // orden, pero en el schema solo existen anidados via quotation.diagnosticRequest
  // (una WorkOrder no tiene columna propia de vehicle/client). Sin este mapeo,
  // order.vehicle llega siempre undefined y rompe el render con un acceso directo
  // tipo order.vehicle.brand.
  private mapOrder(wo: any): any {
    const diagnosticRequest = wo?.quotation?.diagnosticRequest;
    return {
      ...wo,
      vehicle: diagnosticRequest?.vehicle,
      client: diagnosticRequest?.client,
    };
  }

  // ─── Helpers de acceso ────────────

  private async getWorkshopForAdmin(adminId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { adminId },
    });
    if (!workshop) {
      throw new NotFoundException('No tienes un taller asociado');
    }
    return workshop;
  }

  private async getWorkOrderOrFail(id: string, include?: any) {
    const wo = await this.prisma.workOrder.findUnique({
      where: { id },
      include: include || this.detailInclude,
    });
    if (!wo) {
      throw new NotFoundException('Orden de trabajo no encontrada');
    }
    return wo;
  }

  private async assertAccessToWorkOrder(
    workOrderId: string,
    userId: string,
    role: Role,
  ) {
    const wo = await this.prisma.workOrder.findUnique({
      where: { id: workOrderId },
      include: {
        quotation: {
          include: { diagnosticRequest: { select: { clientId: true } } },
        },
      },
    });
    if (!wo) throw new NotFoundException('Orden de trabajo no encontrada');

    switch (role) {
      case Role.CLIENT: {
        if (wo.quotation?.diagnosticRequest?.clientId !== userId) {
          throw new ForbiddenException('No tienes acceso a esta orden');
        }
        break;
      }
      case Role.WORKSHOP_ADMIN: {
        const workshop = await this.getWorkshopForAdmin(userId);
        if (wo.workshopId !== workshop.id) {
          throw new ForbiddenException('Esta orden no pertenece a tu taller');
        }
        break;
      }
      case Role.TECHNICIAN:
        if (wo.technicianId !== userId) {
          throw new ForbiddenException('No estas asignado a esta orden');
        }
        break;
      case Role.SUPER_ADMIN:
        break;
      default:
        throw new ForbiddenException('Rol no autorizado');
    }

    return wo;
  }

  private async getClientIdFromWorkOrder(workOrderId: string): Promise<string> {
    const wo = await this.prisma.workOrder.findUnique({
      where: { id: workOrderId },
      include: {
        quotation: {
          include: { diagnosticRequest: { select: { clientId: true } } },
        },
      },
    });
    if (!wo) throw new NotFoundException('Orden de trabajo no encontrada');
    return wo.quotation.diagnosticRequest.clientId;
  }

  private buildWhereByRole(
    userId: string,
    role: Role,
    workshopId?: string,
    status?: WorkOrderStatus,
  ) {
    const where: any = {};

    if (status) where.status = status;

    switch (role) {
      case Role.CLIENT:
        where.quotation = {
          diagnosticRequest: { clientId: userId },
        };
        break;
      case Role.WORKSHOP_ADMIN:
        if (!workshopId) throw new ForbiddenException('No tienes un taller asociado');
        where.workshopId = workshopId;
        break;
      case Role.TECHNICIAN:
        where.technicianId = userId;
        break;
      case Role.SUPER_ADMIN:
        // sin filtro adicional
        break;
      default:
        throw new ForbiddenException('Rol no autorizado');
    }

    return where;
  }

  // ─── findAll ────────────

  async findAll(
    userId: string,
    role: Role,
    query: ListWorkOrdersQueryDto,
  ) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 100) : 20;
    const skip = (page - 1) * limit;

    let workshopId: string | undefined;
    if (role === Role.WORKSHOP_ADMIN) {
      const workshop = await this.getWorkshopForAdmin(userId);
      workshopId = workshop.id;
    }

    const where = this.buildWhereByRole(userId, role, workshopId, query.status);

    const [data, total] = await Promise.all([
      this.prisma.workOrder.findMany({
        where,
        include: this.listInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.workOrder.count({ where }),
    ]);

    return { data: data.map((wo) => this.mapOrder(wo)), total, page, limit };
  }

  // ─── findOne ────────────

  async findOne(id: string, userId: string, role: Role) {
    await this.assertAccessToWorkOrder(id, userId, role);
    const wo = await this.getWorkOrderOrFail(id);
    return this.mapOrder(wo);
  }

  // ─── assignTechnician ────────────

  async assignTechnician(
    workOrderId: string,
    workshopAdminId: string,
    dto: AssignTechnicianDto,
  ) {
    const workshop = await this.getWorkshopForAdmin(workshopAdminId);

    const wo = await this.prisma.workOrder.findUnique({
      where: { id: workOrderId },
    });
    if (!wo) throw new NotFoundException('Orden de trabajo no encontrada');
    if (wo.workshopId !== workshop.id) {
      throw new ForbiddenException('Esta orden no pertenece a tu taller');
    }

    // Verificar que el tecnico existe y tiene rol TECHNICIAN
    const technician = await this.prisma.user.findUnique({
      where: { id: dto.technicianId },
    });
    if (!technician || technician.role !== Role.TECHNICIAN) {
      throw new BadRequestException('El usuario no es un tecnico valido');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const order = await tx.workOrder.update({
        where: { id: workOrderId },
        data: {
          technicianId: dto.technicianId,
          status: WorkOrderStatus.ASSIGNED,
        },
        include: this.detailInclude,
      });

      await tx.workOrderStatusChange.create({
        data: {
          workOrderId,
          fromStatus: wo.status,
          toStatus: WorkOrderStatus.ASSIGNED,
          changedBy: workshopAdminId,
          reason: `Tecnico asignado: ${technician.firstName} ${technician.lastName}`,
        },
      });

      return order;
    });

    // Notificar al tecnico
    await this.notifications.createInAppNotification({
      userId: dto.technicianId,
      title: 'Nueva orden asignada',
      body: `Se te ha asignado la orden de trabajo #${workOrderId.slice(-6)}`,
      type: 'WORK_ORDER_ASSIGNED',
      entityId: workOrderId,
    });

    return this.mapOrder(updated);
  }

  // ─── updateStatus ────────────

  // Repuestos recibidos y finalización ahora son pasos obligatorios y secuenciales:
  // IN_PROGRESS -> PARTS_RECEIVED -> COMPLETED. PAUSED puede volver a cualquiera de los
  // dos estados activos, dependiendo de desde dónde se pausó (ver resolveResumeStatus).
  private static readonly VALID_TRANSITIONS: Record<string, WorkOrderStatus[]> = {
    [WorkOrderStatus.ASSIGNED]: [WorkOrderStatus.IN_PROGRESS],
    [WorkOrderStatus.IN_PROGRESS]: [WorkOrderStatus.PAUSED, WorkOrderStatus.PARTS_RECEIVED],
    [WorkOrderStatus.PARTS_RECEIVED]: [WorkOrderStatus.PAUSED, WorkOrderStatus.COMPLETED],
    [WorkOrderStatus.PAUSED]: [WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.PARTS_RECEIVED],
  };

  // Al reanudar (salir de PAUSED), el destino real depende de desde dónde se pausó,
  // sin importar qué status pidió literalmente el cliente (el botón "reanudar" del
  // frontend siempre pide IN_PROGRESS, pero ahora hay dos estados activos posibles).
  private async resolveResumeStatus(
    workOrderId: string,
    requestedStatus: WorkOrderStatus,
  ): Promise<WorkOrderStatus> {
    const lastPause = await this.prisma.workOrderStatusChange.findFirst({
      where: { workOrderId, toStatus: WorkOrderStatus.PAUSED },
      orderBy: { createdAt: 'desc' },
    });

    if (
      lastPause?.fromStatus === WorkOrderStatus.IN_PROGRESS ||
      lastPause?.fromStatus === WorkOrderStatus.PARTS_RECEIVED
    ) {
      return lastPause.fromStatus;
    }

    return requestedStatus;
  }

  async updateStatus(
    workOrderId: string,
    userId: string,
    role: Role,
    dto: UpdateStatusDto,
  ) {
    // Validar ownership antes de cualquier cambio de estado
    await this.assertAccessToWorkOrder(workOrderId, userId, role);

    const wo = await this.getWorkOrderOrFail(workOrderId, {
      interventionSteps: true,
      quotation: {
        include: { diagnosticRequest: { select: { clientId: true } } },
      },
    });

    let targetStatus = dto.status;

    // Cancelar: solo WORKSHOP_ADMIN
    if (dto.status === WorkOrderStatus.CANCELLED) {
      if (role !== Role.WORKSHOP_ADMIN) {
        throw new ForbiddenException('Solo el administrador del taller puede cancelar');
      }
    } else if (dto.status === WorkOrderStatus.ASSIGNED) {
      throw new BadRequestException(
        'Para asignar tecnico use el endpoint PATCH /:id/assign',
      );
    } else if (dto.status === WorkOrderStatus.CREATED) {
      throw new BadRequestException('No se puede volver al estado CREATED');
    } else {
      if (wo.status === WorkOrderStatus.PAUSED) {
        targetStatus = await this.resolveResumeStatus(workOrderId, dto.status);
      }

      // Validar transiciones permitidas
      const allowed =
        WorkOrdersService.VALID_TRANSITIONS[wo.status] || [];
      if (!allowed.includes(targetStatus)) {
        throw new BadRequestException(
          `Transicion no valida: ${wo.status} → ${targetStatus}`,
        );
      }
    }

    // WX-069: motivo obligatorio al pausar
    if (targetStatus === WorkOrderStatus.PAUSED && !dto.notes?.trim()) {
      throw new BadRequestException(
        'Debe indicar un motivo para pausar la orden de trabajo',
      );
    }

    // Al completar, verificar que todos los pasos esten DONE
    if (targetStatus === WorkOrderStatus.COMPLETED) {
      const steps = (wo as any).interventionSteps || [];
      const pending = steps.filter(
        (s: any) => s.status !== InterventionStepStatus.DONE,
      );
      if (pending.length > 0) {
        throw new BadRequestException(
          `No se puede completar: ${pending.length} paso(s) de intervencion pendientes`,
        );
      }
    }

    // Transiciones "de primera vez" (no reanudación) que fijan un reason exacto
    // y dejan registrado un paso de intervencion automático, igual que ya se hace
    // con el texto fijo de asignación de técnico.
    const isFirstTimeToParts =
      wo.status === WorkOrderStatus.IN_PROGRESS && targetStatus === WorkOrderStatus.PARTS_RECEIVED;
    const isFirstTimeToCompleted =
      wo.status === WorkOrderStatus.PARTS_RECEIVED && targetStatus === WorkOrderStatus.COMPLETED;
    const isFirstTimeToInProgress =
      wo.status === WorkOrderStatus.ASSIGNED && targetStatus === WorkOrderStatus.IN_PROGRESS;

    let reason = dto.notes;
    if (isFirstTimeToParts) {
      reason = 'Repuestos recibidos por taller';
    } else if (isFirstTimeToCompleted) {
      reason = 'Finalizado por taller';
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const order = await tx.workOrder.update({
        where: { id: workOrderId },
        data: { status: targetStatus },
        include: this.detailInclude,
      });

      await tx.workOrderStatusChange.create({
        data: {
          workOrderId,
          fromStatus: wo.status,
          toStatus: targetStatus,
          changedBy: userId,
          reason,
        },
      });

      if (isFirstTimeToInProgress) {
        await tx.interventionStep.upsert({
          where: { workOrderId_type: { workOrderId, type: InterventionStepType.INTERVENTION_STARTED } },
          create: {
            workOrderId,
            type: InterventionStepType.INTERVENTION_STARTED,
            status: InterventionStepStatus.DONE,
            completedAt: new Date(),
            completedBy: userId,
          },
          update: {
            status: InterventionStepStatus.DONE,
            completedAt: new Date(),
            completedBy: userId,
          },
        });
      }

      if (isFirstTimeToParts) {
        await tx.interventionStep.upsert({
          where: { workOrderId_type: { workOrderId, type: InterventionStepType.PARTS_RECEIVED } },
          create: {
            workOrderId,
            type: InterventionStepType.PARTS_RECEIVED,
            status: InterventionStepStatus.DONE,
            completedAt: new Date(),
            completedBy: userId,
          },
          update: {
            status: InterventionStepStatus.DONE,
            completedAt: new Date(),
            completedBy: userId,
          },
        });
      }

      if (isFirstTimeToCompleted) {
        await tx.interventionStep.upsert({
          where: { workOrderId_type: { workOrderId, type: InterventionStepType.REPAIR_COMPLETED } },
          create: {
            workOrderId,
            type: InterventionStepType.REPAIR_COMPLETED,
            status: InterventionStepStatus.DONE,
            completedAt: new Date(),
            completedBy: userId,
          },
          update: {
            status: InterventionStepStatus.DONE,
            completedAt: new Date(),
            completedBy: userId,
          },
        });
      }

      return order;
    });

    // Notificar al cliente
    const clientId = (wo as any).quotation?.diagnosticRequest?.clientId;
    if (clientId) {
      await this.notifications.createInAppNotification({
        userId: clientId,
        title: 'Orden de trabajo actualizada',
        body: `Tu orden #${workOrderId.slice(-6)} cambio a estado: ${targetStatus}`,
        type: 'WORK_ORDER_STATUS_CHANGE',
        entityId: workOrderId,
      });
    }

    return this.mapOrder(updated);
  }

  // ─── createInterventionStep ────────────

  // Estos 3 tipos de paso ahora se crean únicamente como efecto automático del cambio
  // de estado vía PATCH /:id/status (ver updateStatus). No se pueden crear a mano aquí.
  private static readonly AUTO_MANAGED_STEP_TYPES: InterventionStepType[] = [
    InterventionStepType.INTERVENTION_STARTED,
    InterventionStepType.PARTS_RECEIVED,
    InterventionStepType.REPAIR_COMPLETED,
  ];

  async createInterventionStep(
    workOrderId: string,
    userId: string,
    role: Role,
    dto: CreateInterventionStepDto,
  ) {
    const wo = await this.assertAccessToWorkOrder(workOrderId, userId, role);

    if (WorkOrdersService.AUTO_MANAGED_STEP_TYPES.includes(dto.type)) {
      throw new BadRequestException(
        `El paso de tipo ${dto.type} se crea automáticamente al cambiar el estado de la orden, no se puede crear manualmente`,
      );
    }

    const stepEligibleStatuses: WorkOrderStatus[] = [WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.PARTS_RECEIVED];
    if (!stepEligibleStatuses.includes(wo.status)) {
      throw new BadRequestException(
        'Solo se pueden agregar pasos cuando la orden esta EN PROGRESO o con repuestos recibidos',
      );
    }

    // Verificar unicidad [workOrderId, type]
    const existing = await this.prisma.interventionStep.findUnique({
      where: {
        workOrderId_type: { workOrderId, type: dto.type },
      },
    });
    if (existing) {
      throw new BadRequestException(
        `Ya existe un paso de tipo ${dto.type} para esta orden`,
      );
    }

    const step = await this.prisma.interventionStep.create({
      data: {
        workOrderId,
        type: dto.type,
        status: InterventionStepStatus.PENDING,
        notes: dto.notes,
      },
      include: { photos: true },
    });

    // Notificar al cliente
    const clientId = wo.quotation?.diagnosticRequest?.clientId;
    if (clientId) {
      await this.notifications.createInAppNotification({
        userId: clientId,
        title: 'Nuevo paso de intervencion',
        body: `Se agrego el paso "${dto.type}" a tu orden #${workOrderId.slice(-6)}`,
        type: 'INTERVENTION_STEP_CREATED',
        entityId: workOrderId,
      });
    }

    return step;
  }

  // ─── updateInterventionStep ────────────

  async updateInterventionStep(
    workOrderId: string,
    stepId: string,
    userId: string,
    role: Role,
    dto: UpdateInterventionStepDto,
  ) {
    await this.assertAccessToWorkOrder(workOrderId, userId, role);

    const step = await this.prisma.interventionStep.findFirst({
      where: { id: stepId, workOrderId },
    });
    if (!step) {
      throw new NotFoundException('Paso de intervencion no encontrado');
    }

    // Validar transiciones: PENDING→IN_PROGRESS, IN_PROGRESS→DONE
    const stepTransitions: Record<string, InterventionStepStatus[]> = {
      [InterventionStepStatus.PENDING]: [InterventionStepStatus.IN_PROGRESS],
      [InterventionStepStatus.IN_PROGRESS]: [InterventionStepStatus.DONE],
    };

    const allowed = stepTransitions[step.status] || [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Transicion no valida para paso: ${step.status} → ${dto.status}`,
      );
    }

    const data: any = {
      status: dto.status,
      notes: dto.notes ?? step.notes,
    };

    if (dto.status === InterventionStepStatus.DONE) {
      data.completedAt = new Date();
      data.completedBy = userId;
    }

    const updated = await this.prisma.interventionStep.update({
      where: { id: stepId },
      data,
      include: { photos: true },
    });

    // Notificar al cliente
    const clientId = await this.getClientIdFromWorkOrder(workOrderId);
    if (clientId) {
      await this.notifications.createInAppNotification({
        userId: clientId,
        title: 'Paso de intervencion actualizado',
        body: `El paso "${step.type}" cambio a: ${dto.status}`,
        type: 'INTERVENTION_STEP_UPDATED',
        entityId: workOrderId,
      });
    }

    return updated;
  }

  // ─── uploadStepPhoto ────────────

  async uploadStepPhoto(
    workOrderId: string,
    stepId: string,
    userId: string,
    role: Role,
    url: string,
    caption?: string,
  ) {
    await this.assertAccessToWorkOrder(workOrderId, userId, role);

    const step = await this.prisma.interventionStep.findFirst({
      where: { id: stepId, workOrderId },
    });
    if (!step) {
      throw new NotFoundException('Paso de intervencion no encontrado');
    }

    const photo = await this.prisma.interventionPhoto.create({
      data: {
        interventionStepId: stepId,
        url,
        caption,
        uploadedBy: userId,
      },
    });

    return photo;
  }

  // ─── createSurvey ────────────

  async createSurvey(
    workOrderId: string,
    clientId: string,
    dto: CreateSurveyDto,
  ) {
    const wo = await this.prisma.workOrder.findUnique({
      where: { id: workOrderId },
      include: {
        quotation: {
          include: { diagnosticRequest: { select: { clientId: true } } },
        },
        survey: true,
      },
    });

    if (!wo) {
      throw new NotFoundException('Orden de trabajo no encontrada');
    }

    // Validar que el cliente es dueño de la orden
    if (wo.quotation?.diagnosticRequest?.clientId !== clientId) {
      throw new ForbiddenException('No tienes acceso a esta orden de trabajo');
    }

    // Solo ordenes completadas
    if (wo.status !== WorkOrderStatus.COMPLETED) {
      throw new BadRequestException(
        'Solo se puede calificar una orden de trabajo completada',
      );
    }

    // No duplicar encuesta
    if (wo.survey) {
      throw new ConflictException(
        'Ya existe una encuesta de satisfaccion para esta orden',
      );
    }

    const survey = await this.prisma.$transaction(async (tx) => {
      const created = await tx.satisfactionSurvey.create({
        data: {
          workOrderId,
          clientId,
          rating: dto.rating,
          comment: dto.comment,
        },
      });

      // Recalcular averageRating del taller
      const aggregate = await tx.satisfactionSurvey.aggregate({
        where: {
          workOrder: { workshopId: wo.workshopId },
        },
        _avg: { rating: true },
      });

      await tx.workshop.update({
        where: { id: wo.workshopId },
        data: { averageRating: aggregate._avg.rating },
      });

      return created;
    });

    return survey;
  }

  // ─── getWorkshopRating ────────────

  async getWorkshopRating(workshopId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { id: workshopId },
    });
    if (!workshop) {
      throw new NotFoundException('Taller no encontrado');
    }

    const aggregate = await this.prisma.satisfactionSurvey.aggregate({
      where: {
        workOrder: { workshopId },
      },
      _avg: { rating: true },
      _count: { rating: true },
    });

    return {
      averageRating: aggregate._avg.rating ?? null,
      totalReviews: aggregate._count.rating,
    };
  }
}
