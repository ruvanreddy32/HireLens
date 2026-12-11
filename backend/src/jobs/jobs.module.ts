import { Module } from '@nestjs/common';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { BullModule } from '@nestjs/bullmq';
import { MlModule } from 'src/ml/ml.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'resume-processing',
    }),
    MlModule,
  ],
  controllers: [JobsController],
  providers: [JobsService],
})
export class JobsModule {}
