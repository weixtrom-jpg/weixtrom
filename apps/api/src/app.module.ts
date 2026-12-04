import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AuditModule } from './audit/audit.module';
import { NotificationsModule } from './notifications/notifications.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { UploadsModule } from './uploads/uploads.module';
import { LegalObligationsModule } from './legal-obligations/legal-obligations.module';
import { DiagnosticsModule } from './diagnostics/diagnostics.module';
import { AdminModule } from './admin/admin.module';
import { SupplierQuotesModule } from './supplier-quotes/supplier-quotes.module';
import { WorkOrdersModule } from './work-orders/work-orders.module';
import { ProductsModule } from './products/products.module';
import { QuotationsModule } from './quotations/quotations.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    // S1: Rate limiting global — 300 req/min por IP (relajado para demo)
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 300 }]),
    PrismaModule,
    AuditModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    VehiclesModule,
    UploadsModule,
    LegalObligationsModule,
    DiagnosticsModule,
    AdminModule,
    ProductsModule,
    QuotationsModule,
    SupplierQuotesModule,
    WorkOrdersModule,
    ReportsModule,
  ],
  controllers: [HealthController],
  providers: [
    // S1: Aplicar ThrottlerGuard globalmente
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
