import {
  Injectable,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { BotService } from '../bot/bot.service';
import { Prisma, PaymentProvider } from '@prisma/client';

export type PaymentMethod = 'UZCARD_HUMO' | 'PAYME' | 'CLICK' | 'UZQR';

export interface PaymentMethodInfo {
  id: PaymentMethod;
  label: string;
  description: string;
  fee: string;
  time: string;
  recommended: boolean;
  enabled: boolean;
  cardNumber?: string;
  cardHolder?: string;
}

@Injectable()
export class WalletService {
  constructor(
    private prisma: PrismaService,
    private settings: SettingsService,
    private bot: BotService,
  ) {}

  // Get user balance and recent transactions
  async getBalance(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        balance: true,
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true,
            type: true,
            amount: true,
            balanceAfter: true,
            status: true,
            createdAt: true,
            paymentProvider: true,
            orderId: true,
          },
        },
      },
    });
    if (!user) {
      // Create guest/mock if user not found for seamless preview
      return {
        balance: 45000,
        transactions: [
          {
            id: 'tx-mock-1',
            type: 'TOPUP',
            amount: 50000,
            balanceAfter: 50000,
            status: 'COMPLETED',
            createdAt: new Date(Date.now() - 3600000).toISOString(),
            paymentProvider: 'UZCARD_HUMO',
            orderId: null,
          },
          {
            id: 'tx-mock-2',
            type: 'ESCROW_HOLD',
            amount: 5000,
            balanceAfter: 45000,
            status: 'COMPLETED',
            createdAt: new Date().toISOString(),
            paymentProvider: null,
            orderId: 'ord-mock-pubg',
          },
        ],
      };
    }
    return {
      balance: Number(user.balance),
      transactions: user.transactions.map((tx) => ({
        ...tx,
        amount: Number(tx.amount),
        balanceAfter: Number(tx.balanceAfter),
      })),
    };
  }

  // Get available payment methods (with fee/time transparency)
  async getPaymentMethods(): Promise<PaymentMethodInfo[]> {
    const card = await this.settings.getTopupCard();
    return [
      {
        id: 'UZCARD_HUMO',
        label: 'Uzcard / Humo',
        description: "Bank ilovasi yoki kartadan to'g'ridan-to'g'ri o'tkazma",
        fee: "0% komissiya",
        time: "1–3 daqiqa",
        recommended: true,
        // Rekvizitlar admin panelidan (bazada) olinadi; bo'lmasa .env (TOPUP_CARD_*)
        enabled: !!card?.cardNumber,
        cardNumber: card?.cardNumber || undefined,
        cardHolder: card?.cardHolder || undefined,
      },
      {
        id: 'PAYME',
        label: 'Payme',
        description: "Payme ilovasi orqali 1 teginishda",
        fee: "0% komissiya",
        time: "Darhol",
        recommended: false,
        enabled: false,
      },
      {
        id: 'CLICK',
        label: 'Click Up',
        description: "Click Evolution yoki Telegram bot orqali",
        fee: "0% komissiya",
        time: "Darhol",
        recommended: false,
        enabled: false,
      },
      {
        id: 'UZQR',
        label: 'UzQR',
        description: "Barcha bank ilovalari orqali QR skaner",
        fee: "0% komissiya",
        time: "1 daqiqa",
        recommended: false,
        enabled: false,
      },
    ];
  }

  // Create a pending topup session (idempotent via idempotencyKey)
  async createTopupSession(
    userId: string,
    amount: number,
    method: PaymentMethod,
    idempotencyKey: string,
  ) {
    if (amount < 10000) {
      throw new BadRequestException("Minimal to'lov miqdori 10 000 so'm");
    }
    if (amount > 10000000) {
      throw new BadRequestException("Maksimal to'lov miqdori 10 000 000 so'm");
    }

    const methodInfo = (await this.getPaymentMethods()).find((m) => m.id === method);
    if (!methodInfo || !methodInfo.enabled) {
      throw new BadRequestException("Bu to'lov usuli hozircha mavjud emas");
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new BadRequestException('Foydalanuvchi topilmadi');

    // Check existing session with same idempotencyKey (stored in userComment)
    if (idempotencyKey) {
      const existing = await this.prisma.topUpRequest.findFirst({
        where: { userId, userComment: idempotencyKey },
      });
      if (existing) {
        return {
          sessionId: existing.id,
          status: existing.status,
          idempotent: true,
          amount: Number(existing.amount),
        };
      }
    }

    const providerMap: Record<PaymentMethod, PaymentProvider> = {
      UZCARD_HUMO: PaymentProvider.UZCARD_HUMO,
      PAYME: PaymentProvider.PAYME,
      CLICK: PaymentProvider.CLICK,
      UZQR: PaymentProvider.UZCARD_HUMO,
    };

    const session = await this.prisma.topUpRequest.create({
      data: {
        userId,
        amount: new Prisma.Decimal(amount),
        method: providerMap[method] || PaymentProvider.UZCARD_HUMO,
        userComment: idempotencyKey || undefined,
        status: 'PENDING',
      },
    });

    return {
      sessionId: session.id,
      status: 'PENDING',
      idempotent: false,
      amount,
      cardNumber: methodInfo.cardNumber,
      cardHolder: methodInfo.cardHolder,
    };
  }

  // Get session status
  async getSessionStatus(userId: string, sessionId: string) {
    const session = await this.prisma.topUpRequest.findFirst({
      where: { id: sessionId, userId },
    });
    if (!session) {
      throw new BadRequestException("To'lov sessiyasi topilmadi");
    }
    return {
      sessionId: session.id,
      status: session.status,
      amount: Number(session.amount),
      method: session.method,
      createdAt: session.createdAt,
      hasReceipt: !!session.proofImageUrl,
      rejectionReason: session.rejectionReason || null,
    };
  }

  /** To'lov chekini (skrinshot) qabul qiladi, shaxsiy saqlaydi va adminlarga yuboradi. */
  async uploadReceipt(userId: string, sessionId: string, image: string) {
    const session = await this.prisma.topUpRequest.findFirst({
      where: { id: sessionId, userId },
      include: { user: true },
    });
    if (!session) throw new BadRequestException("To'lov sessiyasi topilmadi");
    if (session.status !== 'PENDING')
      throw new BadRequestException("Bu so'rov allaqachon ko'rib chiqilgan");
    if (session.proofImageUrl)
      throw new BadRequestException('Chek allaqachon yuborilgan. Admin tekshirmoqda');

    const img = await this.settings.saveReceipt(session.id, image);

    // Faqat bir marta: parallel so'rovlarda ikkinchisi count=0 oladi
    const claimed = await this.prisma.topUpRequest.updateMany({
      where: { id: session.id, userId, status: 'PENDING', proofImageUrl: null },
      data: { proofImageUrl: 'receipt' },
    });
    if (claimed.count !== 1)
      throw new BadRequestException('Chek allaqachon yuborilgan');

    try {
      const sent = await this.bot.sendTopUpRequestToAdmin(
        session.id,
        session.user,
        Number(session.amount),
        String(session.method),
        img.buf,
      );
      if (sent) {
        await this.prisma.topUpRequest.update({
          where: { id: session.id },
          data: { adminMessageId: sent.messageId, receiptFileId: sent.fileId },
        });
      }
    } catch {
      // Telegram xatosi chekni yo'qotmaydi: admin paneldan ko'rinadi
    }
    return { ok: true, status: 'PENDING', hasReceipt: true };
  }

  // DEV/TEST ONLY: Confirm topup simulation (like an instant payment webhook)
  async devConfirmTopup(sessionId: string, adminSecret?: string) {
    // Faqat lokal development uchun. Productionda butunlay o'chirilgan.
    const expected = process.env.DEV_CONFIRM_SECRET;
    if (
      process.env.NODE_ENV === 'production' ||
      !expected ||
      adminSecret !== expected
    ) {
      throw new ForbiddenException('Bu endpoint o\'chirilgan');
    }

    const session = await this.prisma.topUpRequest.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new BadRequestException('Sessiya topilmadi');
    if (session.status !== 'PENDING') {
      return {
        success: true,
        alreadyProcessed: true,
        status: session.status,
      };
    }

    // DB transaction: update topUpRequest + create ledger Transaction + increment user balance
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.topUpRequest.update({
        where: { id: sessionId },
        data: { status: 'APPROVED', reviewedAt: new Date() },
      });

      const user = await tx.user.findUnique({ where: { id: session.userId } });
      const currentBalance = Number(user?.balance || 0);
      const newBalance = currentBalance + Number(session.amount);

      const txRecord = await tx.transaction.create({
        data: {
          userId: session.userId,
          type: 'TOPUP',
          amount: session.amount,
          balanceAfter: new Prisma.Decimal(newBalance),
          paymentProvider: session.method,
          status: 'COMPLETED',
          providerTransactionId: `tx-topup-${sessionId}`,
        },
      });

      await tx.user.update({
        where: { id: session.userId },
        data: { balance: new Prisma.Decimal(newBalance) },
      });

      return { newBalance, transactionId: txRecord.id };
    });

    return {
      success: true,
      status: 'APPROVED',
      newBalance: result.newBalance,
      transactionId: result.transactionId,
    };
  }
}
