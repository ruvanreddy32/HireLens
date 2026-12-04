import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { JobsModule } from './jobs/jobs.module';
import { MlModule } from './ml/ml.module';
import { StorageModule } from './storage/storage.module';
import { ResumesModule } from './resumes/resumes.module';
import { BullModule } from '@nestjs/bullmq';
import 'dotenv/config';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        maxRetriesPerRequest: null,
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: true,
      }
    }),
    AuthModule,
    PrismaModule,
    StorageModule,
    JobsModule,
    MlModule,
    ResumesModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule { }
