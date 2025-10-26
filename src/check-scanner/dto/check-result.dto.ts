// dto/check-result.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class CheckResultDto {
  @ApiProperty({
    description: 'To\'lov summasi',
    example: 150000,
    nullable: true,
  })
  amount: number | null;

  @ApiProperty({
    description: 'Valyuta kodi',
    example: 'UZS',
    default: 'UZS',
  })
  currency: string;

  @ApiProperty({
    description: 'Qabul qiluvchi nomi',
    example: 'Aliyev Vali',
    nullable: true,
  })
  recipient: string | null;

  @ApiProperty({
    description: 'Jo\'natuvchi nomi',
    example: 'Karimov Aziz',
    nullable: true,
  })
  sender: string | null;

  @ApiProperty({
    description: 'Tranzaksiya sanasi',
    example: '23.10.2025',
    nullable: true,
  })
  date: string | null;

  @ApiProperty({
    description: 'Tranzaksiya ID',
    example: 'TRX123456789',
    nullable: true,
  })
  transactionId: string | null;

  @ApiProperty({
    description: 'Aniqlash ishonchliligi (0-100)',
    example: 85,
  })
  confidence: number;

  @ApiProperty({
    description: 'O\'qilgan to\'liq matn',
    example: 'Check #123...',
  })
  rawText: string;
}