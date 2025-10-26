// main.ts (Swagger konfiguratsiyasi)
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const config = new DocumentBuilder()
    .setTitle('Check Scanner API')
    .setDescription('Check rasmlarini va PDF larni tahlil qilish uchun API')
    .setVersion('1.0')
    .addTag('Check Scanner')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  await app.listen(3000);
  console.log('Server http://localhost:3000 da ishga tushdi');
  console.log('Swagger: http://localhost:3000/api');
}
bootstrap();