import { Injectable, Logger, OnModuleInit, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { bindCatalogStore, refreshCatalog } from '../orders/catalog';

export interface TopupCard {
  cardNumber: string;
  cardHolder: string;
  bankName?: string;
  updatedAt?: string;
  updatedBy?: string;
}

const MAX_IMAGE_BYTES = 350 * 1024;
const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp'];

@Injectable()
export class SettingsService implements OnModuleInit {
  private readonly log = new Logger('Settings');
  private cardCache: { value: TopupCard | null; at: number } | null = null;

  constructor(private prisma: PrismaService) {}

  /**
   * AppSetting jadvali bo'lmasa o'zi yaratadi (prisma db push qilish shart emas).
   * Qat'iy yozilgan DDL, tashqi kirish yo'q; IF NOT EXISTS tufayli xavfsiz va takrorlansa zarar qilmaydi.
   */
  private async ensureTable() {
    try {
      await this.prisma.$executeRawUnsafe(
        'CREATE TABLE IF NOT EXISTS "AppSetting" ("key" TEXT NOT NULL, "value" JSONB NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key"))',
      );
    } catch (e: any) {
      this.log.warn(`AppSetting jadvalini yaratib bo'lmadi: ${e?.message || e}`);
    }
  }

  async onModuleInit() {
    await this.ensureTable();
    // Katalog o'zgarishlari endi bazada saqlanadi
    bindCatalogStore({
      load: async () => {
        const row = await this.prisma.appSetting.findUnique({ where: { key: 'catalog' } });
        return (row?.value as any) ?? null;
      },
      save: async (value) => {
        await this.prisma.appSetting.upsert({
          where: { key: 'catalog' },
          create: { key: 'catalog', value },
          update: { value },
        });
      },
    });
    try {
      await refreshCatalog(true);
    } catch (e) {
      this.log.warn('Catalog preload failed (jadval hali yaratilmagan bo\'lishi mumkin: prisma db push)');
    }
  }

  // ───── Karta ─────
  /** Admin kiritgan karta; bo'lmasa .env (TOPUP_CARD_*) */
  async getTopupCard(): Promise<TopupCard | null> {
    if (this.cardCache && Date.now() - this.cardCache.at < 10_000) return this.cardCache.value;
    let value: TopupCard | null = null;
    try {
      const row = await this.prisma.appSetting.findUnique({ where: { key: 'topup_card' } });
      value = (row?.value as any) ?? null;
    } catch {
      value = null;
    }
    if (!value && process.env.TOPUP_CARD_NUMBER) {
      value = {
        cardNumber: process.env.TOPUP_CARD_NUMBER,
        cardHolder: process.env.TOPUP_CARD_HOLDER || '',
      };
    }
    this.cardCache = { value, at: Date.now() };
    return value;
  }

  async setTopupCard(input: { cardNumber: string; cardHolder: string; bankName?: string }, adminId: string) {
    const digits = String(input.cardNumber || '').replace(/\D/g, '');
    if (digits.length !== 16) throw new BadRequestException('Karta raqami 16 ta raqamdan iborat bo\'lishi kerak');
    const holder = String(input.cardHolder || '').trim().replace(/\s+/g, ' ');
    if (holder.length < 2 || holder.length > 40) throw new BadRequestException('Karta egasining ismi 2–40 belgi bo\'lsin');
    const bank = String(input.bankName || '').trim().slice(0, 30);
    const value: TopupCard = {
      cardNumber: digits.replace(/(.{4})/g, '$1 ').trim(),
      cardHolder: holder,
      bankName: bank || undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: adminId,
    };
    await this.prisma.appSetting.upsert({
      where: { key: 'topup_card' },
      create: { key: 'topup_card', value: value as any },
      update: { value: value as any },
    });
    this.cardCache = { value, at: Date.now() };
    this.log.log(`Top-up card changed by ${adminId}`);
    return value;
  }

  // ───── Rasmlar (media) ─────
  async saveImage(dataUrl: string): Promise<{ url: string; id: string }> {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
    if (!m || !ALLOWED_MIME.includes(m[1])) throw new BadRequestException('Faqat PNG, JPG yoki WEBP rasm yuklash mumkin');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES)
      throw new BadRequestException(`Rasm hajmi ${Math.round(MAX_IMAGE_BYTES / 1024)} KB dan oshmasin`);
    // Fayl sarlavhasi (magic bytes) mime bilan mos kelishi kerak
    const head = buf.subarray(0, 12);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpg = head[0] === 0xff && head[1] === 0xd8;
    const isWebp = head.subarray(0, 4).toString() === 'RIFF' && head.subarray(8, 12).toString() === 'WEBP';
    if (!(isPng || isJpg || isWebp)) throw new BadRequestException('Rasm fayli buzilgan yoki noto\'g\'ri');

    const id = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 24);
    await this.prisma.appSetting.upsert({
      where: { key: `media:${id}` },
      create: { key: `media:${id}`, value: { mime: m[1], b64: m[2] } },
      update: { value: { mime: m[1], b64: m[2] } },
    });
    return { id, url: `/api/media/${id}` };
  }

  async getImage(id: string): Promise<{ mime: string; data: Buffer } | null> {
    if (!/^[a-f0-9]{24}$/.test(id)) return null;
    const row = await this.prisma.appSetting.findUnique({ where: { key: `media:${id}` } });
    const v: any = row?.value;
    if (!v?.b64) return null;
    return { mime: v.mime, data: Buffer.from(v.b64, 'base64') };
  }

  // ───── Cheklar (faqat admin ko'radi; ochiq /api/media orqali EMAS) ─────
  private parseImage(dataUrl: string, maxBytes: number) {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
    if (!m) throw new BadRequestException('Faqat PNG, JPG yoki WEBP rasm yuboring');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length < 1024) throw new BadRequestException('Rasm juda kichik yoki buzilgan');
    if (buf.length > maxBytes) throw new BadRequestException(`Rasm hajmi ${Math.round(maxBytes / 1024)} KB dan oshmasin`);
    const head = buf.subarray(0, 12);
    const ok =
      (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) ||
      (head[0] === 0xff && head[1] === 0xd8) ||
      (head.subarray(0, 4).toString() === 'RIFF' && head.subarray(8, 12).toString() === 'WEBP');
    if (!ok) throw new BadRequestException("Rasm fayli buzilgan yoki noto'g'ri");
    return { mime: m[1], b64: m[2], buf };
  }

  async saveReceipt(topUpId: string, dataUrl: string) {
    const img = this.parseImage(dataUrl, 600 * 1024);
    await this.prisma.appSetting.upsert({
      where: { key: `receipt:${topUpId}` },
      create: { key: `receipt:${topUpId}`, value: { mime: img.mime, b64: img.b64 } },
      update: { value: { mime: img.mime, b64: img.b64 } },
    });
    return img;
  }

  async getReceipt(topUpId: string): Promise<{ mime: string; b64: string } | null> {
    const row = await this.prisma.appSetting.findUnique({ where: { key: `receipt:${topUpId}` } });
    const v: any = row?.value;
    return v?.b64 ? { mime: v.mime, b64: v.b64 } : null;
  }
}
