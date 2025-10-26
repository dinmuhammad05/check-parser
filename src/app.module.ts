// app.module.ts (qo'shish kerak)
import { Module } from '@nestjs/common';
import { CheckScannerModule } from './check-scanner/check-scanner.module';

@Module({
  imports: [CheckScannerModule],
})
export class AppModule {}