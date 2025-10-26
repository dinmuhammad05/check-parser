// check-scanner.service.ts
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { CheckResultDto } from './dto/check-result.dto';
import Tesseract from 'tesseract.js';
import sharp from 'sharp';
import pdfParse from 'pdf-parse';

// Natija va ishonch darajasini qaytarish uchun yordamchi interface
interface ParseResult<T> {
  value: T;
  confidence: number;
}

@Injectable()
export class CheckScannerService {
  async processCheck(file: Express.Multer.File): Promise<CheckResultDto> {
    try {
      let extractedText: string;

      if (file.mimetype === 'application/pdf') {
        extractedText = await this.extractTextFromPDF(file.buffer);
      } else {
        extractedText = await this.extractTextFromImage(file.buffer);
      }

      // Matndagi keraksiz simvollarni tozalash (masalan, Tesseract xatolari)
      const cleanText = extractedText.replace(/[^\S\r\n]+/g, ' ');

      return this.parseCheckData(cleanText);
    } catch (error) {
      throw new InternalServerErrorException(
        `Check ni tahlil qilishda xatolik: ${error.message}`,
      );
    }
  }

  private async extractTextFromImage(buffer: Buffer): Promise<string> {
    const processedImage = await sharp(buffer)
      .resize({ width: 2000 })
      .grayscale()
      .threshold(128)
      .normalize()
      .sharpen()
      .toBuffer();

    const {
      data: { text },
    } = await Tesseract.recognize(processedImage, 'uzb+rus+eng', {
      logger: () => {},
    });

    return text;
  }

  private async extractTextFromPDF(buffer: Buffer): Promise<string> {
    const data = await pdfParse(buffer);
    return data.text;
  }

  // ### ASOSIY PARSING FUNKSIYASI (REFACTORED) ###
  private parseCheckData(text: string): CheckResultDto {
    const result: CheckResultDto = {
      amount: null,
      currency: 'UZS', // Default
      recipient: null,
      sender: null,
      date: null,
      transactionId: null,
      confidence: 0,
      rawText: text,
    };

    // Har bir bo'lakni alohida funksiyada izlaymiz
    const amountResult = this.parseAmountAndCurrency(text);
    if (amountResult) {
      result.amount = amountResult.value.amount;
      result.currency = amountResult.value.currency;
      result.confidence += amountResult.confidence;
    }

    const recipientResult = this.parseRecipient(text);
    if (recipientResult) {
      result.recipient = recipientResult.value;
      result.confidence += recipientResult.confidence;
    }

    const senderResult = this.parseSender(text);
    if (senderResult) {
      result.sender = senderResult.value;
      result.confidence += senderResult.confidence;
    }

    const dateResult = this.parseDate(text);
    if (dateResult) {
      result.date = dateResult.value;
      result.confidence += dateResult.confidence;
    }

    const txIdResult = this.parseTransactionId(text);
    if (txIdResult) {
      result.transactionId = txIdResult.value;
      result.confidence += txIdResult.confidence;
    }

    return result;
  }

  // --- YORDAMCHI PARSER FUNKSIYALARI ---

  /**
   * Valyutani aniqlash va normallashtirish
   */
  private normalizeCurrency(currency?: string): string {
    if (!currency) return 'UZS';
    const normalized = currency.toLowerCase();

    if (normalized.includes('usd') || normalized.includes('$')) return 'USD';
    if (
      normalized.includes('rub') ||
      normalized.includes('₽') ||
      normalized.includes('руб')
    )
      return 'RUB';
    if (normalized.includes('eur') || normalized.includes('€')) return 'EUR';

    // Boshqa barcha holatlar UZS (so'm, sum, с., i, uzs)
    return 'UZS';
  }

  /**
   * Summa va valyutani izlash (YANGILANGAN VA KUCHAYTIRILGAN)
   */
  private parseAmountAndCurrency(
    text: string,
  ): ParseResult<{ amount: number; currency: string }> | null {
    // Summani tozalash uchun yordamchi funksiya
    const cleanAmount = (str: string) =>
      parseFloat(str.replace(/\s/g, '').replace(',', '.'));

    // Regex qoidalari (eng aniqdan noaniqgacha)
    const patterns = [
      // 1. Kuchli kalit so'zlar bilan (Jami, Итого, Сумма, Total)
      // Masalan: "Итого: 10 000,00 UZS"
      {
        regex:
          /(?:итого|jami|summa|total|сумма|amount)[\s:]*([0-9\s,.]+)([\s]?(UZS|USD|RUB|EUR|SUM|SO'M|₽|€|\$)?)/i,
        confidence: 40,
      },
      // 2. Faqat raqamlar va valyuta (kalit so'zsiz)
      // Masalan: "10 000,00 UZS" yoki "50.00 $"
      {
        regex:
          /([0-9]{1,3}(?:[\s,]\d{3})*(?:[.,]\d{2})?)[\s]?(UZS|USD|RUB|EUR|SUM|SO'M|₽|€|\$)/i,
        confidence: 30,
      },
      // 3. O'zbekcha "so'm" yoki "sum" so'zlari bilan
      // Masalan: "10 000 so'm"
      {
        regex: /([0-9\s,.]+)[\s]?(so'm|sum|с\.|i)/i,
        confidence: 25,
      },
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern.regex);

      if (match && match[1]) {
        const amount = cleanAmount(match[1]);
        if (amount > 0) {
          return {
            value: {
              amount: amount,
              currency: this.normalizeCurrency(match[2]),
            },
            confidence: pattern.confidence,
          };
        }
      }
    }
    return null;
  }

  /**
   * Qabul qiluvchini izlash
   */
  private parseRecipient(text: string): ParseResult<string> | null {
    const patterns = [
      // 1. ENG ANIQ QOIDA: To'g'ridan-to'g'ri ism-familiyani topish
      // "Qabul qiluvchi : С. UMIDJON" (faqat harflar, nuqta va probellarni oladi)
      // "\b" - "Qabul qiluvchi" so'zini "Qabul qiluvchining" bilan adashtirmaslik uchun
      {
        regex:
          /(?:\bQabul qiluvchi\b|Получатель|Recipient|Кому)[\s:]*([A-ZА-Яa-zа-я\s\.]+)/i,
        confidence: 25,
      },

      // 2. Ism/familiyali o'tkazma
      // "Перевод на счёт: DILMUROD K."
      {
        regex:
          /(?:перевод на счёт|transfer to|o'tkazma)[\s:]*([A-ZА-Яa-zа-я\s\.]+)/i,
        confidence: 20,
      },

      // 3. Telefon raqamiga o'tkazma
      {
        regex:
          /(?:на номер|raqamiga)[\s:]*(\+?998[\s]?\d{2}[\s]?\d{3}[\s]?\d{2}[\s]?\d{2})/i,
        confidence: 25,
      },

      // 4. YUQORIDAGILAR TOPILMASA: Karta raqamini olish
      // "Qabul qiluvchining kartasi: 986060...3061"
      {
        regex: /(?:Qabul qiluvchining kartasi|карта получателя)[\s:]*([^\n]+)/i,
        confidence: 10, // Ishonch past, chunki bu ism emas
      },
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern.regex);
      if (match && match[1]) {
        const value = match[1].trim();

        // Qisqa va mantiqsiz qiymatlarni o'tkazib yuborish
        if (value.length > 3) {
          return {
            value: value,
            confidence: pattern.confidence,
          };
        }
      }
    }
    return null;
  }

  /**
   * Jo'natuvchini izlash
   */
  private parseSender(text: string): ParseResult<string> | null {
    const patterns = [
      /(?:отправитель|sender|yuboruvchi|от кого)[\s:]*([A-ZА-Яa-zа-я\s\.]+?)(?:\n|телефон|счёт|$)/i,
      /(?:с карты|kartadan)[\s:]*(\*?\d{4})/i, // "с карты **** 1234"
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1] && match[1].trim().length > 3) {
        return {
          value: match[1].trim(),
          confidence: 20,
        };
      }
    }
    return null;
  }

  /**
   * Sanani izlash
   */
  private parseDate(text: string): ParseResult<string> | null {
    const patterns = [
      // "20.10.2025, 16:03:15" yoki "23.10.2025 09:16"
      /(\d{2}\.\d{2}\.\d{4})[\s,]+(\d{2}:\d{2}(?::\d{2})?)/,
      // "20/10/2025"
      /(\d{2}[./-]\d{2}[./-]\d{4})/,
      // "2025-10-20" (ISO format)
      /(\d{4}[./-]\d{2}[./-]\d{2})/,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        const date = match[1] + (match[2] ? ` ${match[2]}` : '');
        return {
          value: date,
          confidence: 15,
        };
      }
    }
    return null;
  }

  /**
   * Tranzaksiya ID sini izlash
   */
  private parseTransactionId(text: string): ParseResult<string> | null {
    const patterns = [
      // "Номер транзакции: 268521381"
      /(?:номер транзакции|transaction id|id операции|tranzaksiya|квитанция)[\s#:No]*([0-9A-Za-z-]+)/i,
      // "ID: A123B456"
      /(?:id|№|no)[\s#:]*([A-Z0-9-]{6,})/i, // Kamida 6 belgidan iborat ID
      // Hech qanday kalit so'zsiz 9-14 xonali raqam (telefon raqam emas)
      /(?<!\+)\b(\d{9,14})\b/i,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return {
          value: match[1].trim(),
          confidence: 10,
        };
      }
    }
    return null;
  }
}
