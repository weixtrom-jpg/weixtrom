import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { WorkOrdersService } from './work-orders.service';
import {
  ListWorkOrdersQueryDto,
  AssignTechnicianDto,
  UpdateStatusDto,
  CreateInterventionStepDto,
  UpdateInterventionStepDto,
  UploadStepPhotoDto,
  CreateSurveyDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Work Orders')
@Controller('work-orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class WorkOrdersController {
  constructor(private workOrders: WorkOrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar ordenes de trabajo segun rol' })
  findAll(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Query() query: ListWorkOrdersQueryDto,
  ) {
    return this.workOrders.findAll(userId, role, query);
  }

  @Get('workshops/:workshopId/rating')
  @ApiOperation({ summary: 'Rating promedio de un taller' })
  getWorkshopRating(@Param('workshopId') workshopId: string) {
    return this.workOrders.getWorkshopRating(workshopId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de orden de trabajo' })
  findOne(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Param('id') id: string,
  ) {
    return this.workOrders.findOne(id, userId, role);
  }

  @Patch(':id/assign')
  @Roles(Role.WORKSHOP_ADMIN)
  @ApiOperation({ summary: 'Asignar tecnico a orden de trabajo' })
  assignTechnician(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: AssignTechnicianDto,
  ) {
    return this.workOrders.assignTechnician(id, userId, dto);
  }

  @Patch(':id/status')
  @Roles(Role.WORKSHOP_ADMIN, Role.TECHNICIAN)
  @ApiOperation({ summary: 'Cambiar estado de orden de trabajo' })
  updateStatus(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Param('id') id: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.workOrders.updateStatus(id, userId, role, dto);
  }

  @Post(':id/steps')
  @Roles(Role.WORKSHOP_ADMIN, Role.TECHNICIAN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Crear paso de intervencion' })
  createStep(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Param('id') id: string,
    @Body() dto: CreateInterventionStepDto,
  ) {
    return this.workOrders.createInterventionStep(id, userId, role, dto);
  }

  @Patch(':id/steps/:stepId')
  @Roles(Role.WORKSHOP_ADMIN, Role.TECHNICIAN)
  @ApiOperation({ summary: 'Actualizar paso de intervencion' })
  updateStep(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Param('id') id: string,
    @Param('stepId') stepId: string,
    @Body() dto: UpdateInterventionStepDto,
  ) {
    return this.workOrders.updateInterventionStep(id, stepId, userId, role, dto);
  }

  @Post(':id/steps/:stepId/photos')
  @Roles(Role.WORKSHOP_ADMIN, Role.TECHNICIAN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Subir foto a paso de intervencion' })
  uploadStepPhoto(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Param('id') id: string,
    @Param('stepId') stepId: string,
    @Body() dto: UploadStepPhotoDto,
  ) {
    return this.workOrders.uploadStepPhoto(id, stepId, userId, role, dto.url, dto.caption);
  }

  @Post(':id/survey')
  @Roles(Role.CLIENT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Calificar servicio de orden completada' })
  createSurvey(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: CreateSurveyDto,
  ) {
    return this.workOrders.createSurvey(id, userId, dto);
  }

}
