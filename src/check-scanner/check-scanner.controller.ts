import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';
import { CheckScannerService } from './check-scanner.service';
import { CheckResultDto } from './dto/check-result.dto';

@ApiTags('Check Scanner')
@Controller('check-scanner')
export class CheckScannerController {
  constructor(private readonly checkScannerService: CheckScannerService) {}

  @Post('scan')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ 
    summary: "Check (kvitansiya) rasmini yoki PDF ni skan qilish",
    description: "Rasm (jpg, jpeg, png) yoki PDF formatdagi check ni yuklang. Sistem avtomatik ravishda summa va qabul qiluvchi ma'lumotlarini aniqlaydi."
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Check fayli (rasm yoki PDF)',
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Check fayli (JPG, JPEG, PNG, PDF)',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Check muvaffaqiyatli tahlil qilindi',
    type: CheckResultDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Noto\'g\'ri fayl formati yoki fayl topilmadi',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Server xatosi',
  })
  async scanCheck(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<CheckResultDto> {
    if (!file) {
      throw new BadRequestException('Fayl yuklanmadi');
    }

    const allowedMimeTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'application/pdf',
    ];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        'Faqat JPG, JPEG, PNG va PDF formatlar qabul qilinadi',
      );
    }

    return await this.checkScannerService.processCheck(file);
  }
}