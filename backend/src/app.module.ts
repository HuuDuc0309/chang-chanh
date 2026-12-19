import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import {
  AiController,
  AuthController,
  AuthGuard,
  DaysController,
  DiaryController,
  FilesController,
  GoalsController,
  HabitsController,
  MailController,
  PomodoroController,
  QuotesController,
  SettingsController,
  SubjectsController,
  TasksController,
} from './controllers';
import { MODELS } from './schemas';
import { AiService, DaysService, FilesService, MailService, QuotesService, SettingsService } from './services';
import { VoucherController, VoucherService } from './vouchers';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URL || 'mongodb://localhost:27017/cam'),
    MongooseModule.forFeature(MODELS.map(([name, schema]) => ({ name, schema: schema as any }))),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'doi-khoa-bi-mat-nay',
      signOptions: { expiresIn: '30d' },
    }),
    ScheduleModule.forRoot(),
  ],
  controllers: [
    AuthController,
    TasksController,
    HabitsController,
    GoalsController,
    SubjectsController,
    PomodoroController,
    DiaryController,
    FilesController,
    DaysController,
    QuotesController,
    SettingsController,
    AiController,
    MailController,
    VoucherController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    SettingsService,
    QuotesService,
    DaysService,
    FilesService,
    AiService,
    MailService,
    VoucherService,
  ],
})
export class AppModule {}
