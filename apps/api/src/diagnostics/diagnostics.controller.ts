import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { DiagnosticsService } from './diagnostics.service';
import {
  CreateDiagnosticRequestDto,
  DiagnoseDto,
  ListDiagnosticsQueryDto,
  RespondDiagnosticDto,
  DeclineDiagnosticDto,
  SelectWorkshopDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Diagnostics')
@Controller('diagnostics')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class DiagnosticsController {
  constructor(private diagnostics: DiagnosticsService) {}

  @Post()
  @Roles(Role.CLIENT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Crear solicitud de diagnóstico' })
  create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateDiagnosticRequestDto,
  ) {
    return this.diagnostics.create(userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar solicitudes de diagnóstico según rol' })
  findAll(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Query() query: ListDiagnosticsQueryDto,
  ) {
    return this.diagnostics.findAll(userId, role, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una solicitud de diagnóstico' })
  findOne(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Param('id') id: string,
  ) {
    return this.diagnostics.findOne(id, userId, role);
  }

  @Post(':id/respond')
  @Roles(Role.WORKSHOP_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Taller propone fecha para atender solicitud' })
  respond(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: RespondDiagnosticDto,
  ) {
    return this.diagnostics.respond(id, userId, dto);
  }

  @Post(':id/decline')
  @Roles(Role.WORKSHOP_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Taller rechaza una solicitud de diagnóstico' })
  decline(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: DeclineDiagnosticDto,
  ) {
    return this.diagnostics.decline(id, userId, dto);
  }

  @Post(':id/select-workshop')
  @Roles(Role.CLIENT)
  @ApiOperation({ summary: 'Cliente elige un taller de los que respondieron' })
  selectWorkshop(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: SelectWorkshopDto,
  ) {
    return this.diagnostics.selectWorkshop(id, userId, dto);
  }

  @Patch(':id/arrive')
  @Roles(Role.CLIENT)
  @ApiOperation({ summary: 'Cliente confirma llegada al taller' })
  confirmArrival(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    return this.diagnostics.confirmArrival(id, userId);
  }

  @Patch(':id/take')
  @Roles(Role.WORKSHOP_ADMIN)
  @ApiOperation({ summary: '[Deprecated] Taller toma una solicitud directamente' })
  take(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    return this.diagnostics.take(id, userId);
  }

  @Patch(':id/diagnose')
  @Roles(Role.WORKSHOP_ADMIN)
  @ApiOperation({ summary: 'Registrar resultado del diagnóstico' })
  diagnose(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: DiagnoseDto,
  ) {
    return this.diagnostics.diagnose(id, userId, dto);
  }

  @Patch(':id')
  @Roles(Role.CLIENT)
  @ApiOperation({ summary: 'Editar solicitud de diagnóstico (solo PENDING)' })
  update(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() body: { description?: string },
  ) {
    return this.diagnostics.update(id, userId, body);
  }

  @Delete(':id')
  @Roles(Role.CLIENT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Eliminar solicitud de diagnóstico (solo PENDING)' })
  remove(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    return this.diagnostics.cancel(id, userId);
  }
}
