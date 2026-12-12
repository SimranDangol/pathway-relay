import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaService } from './prisma.service.js';
import { ReferralsController } from './referrals.controller.js';
import { ReferralsService } from './referrals.service.js';

@Module({
  imports: [],
  controllers: [AppController, ReferralsController],
  providers: [AppService, PrismaService, ReferralsService],
})
export class AppModule {}
