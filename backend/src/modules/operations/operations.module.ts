import { Module } from '@nestjs/common';
import { OperationsController } from './operations.controller';
import { OperationsService } from './operations.service';
import { ReportsService } from './reports.service';
import { OperationsUploadsController, PublicUploadsController } from './uploads.controller';

@Module({
  controllers: [OperationsController, OperationsUploadsController, PublicUploadsController],
  providers: [OperationsService, ReportsService],
})
export class OperationsModule {}
