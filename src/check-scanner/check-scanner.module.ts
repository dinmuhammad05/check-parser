// check-scanner.module.ts
import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { CheckScannerController } from './check-scanner.controller';
import { CheckScannerService } from './check-scanner.service';

@Module({
  imports: [
    MulterModule.register({
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
    }),
  ],
  controllers: [CheckScannerController],
  providers: [CheckScannerService],
})
export class CheckScannerModule {}
