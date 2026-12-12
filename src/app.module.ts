import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    // Reads .env into process.env. Available app-wide via ConfigService.
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,

  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
