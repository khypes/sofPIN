import {
  Injectable,
  ForbiddenException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { verifyTelegramInitData } from '../auth/telegram-init-data';
import { getAdminTelegramIds, isAdminTelegramId } from './admin-ids';

// Mavjud bo'lmagan foydalanuvchi uchun taqqoslash (timing hujumiga qarshi); hech kimning paroli emas
const DUMMY_ARGON_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29mcGluZHVtbXlzYWx0$K4iAq8Zk1m2x1xV5mQy0o8yVQ3cV0Y1c9wq2m2y0Q5E';
import { OrderStatus, TopUpStatus, TransactionType } from '@prisma/client';
import {
  getDynamicCatalog,
  getCatalogItem,
  updateCatalogItem,
  createCatalogItem,
  deleteCatalogItem,
  CatalogItem,
} from '../orders/catalog';

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  /** Parol bilan kirish yoqilganmi (standart: o'chiq). */
  isPasswordLoginEnabled(): boolean {
    return process.env.ADMIN_PASSWORD_LOGIN === 'true';
  }

  getAuthConfig() {
    return {
      passwordLogin: this.isPasswordLoginEnabled(),
      telegramLogin: true,
      // Faqat son (ID larning o'zi ko'rsatilmaydi): env o'qilganini tekshirish uchun
      adminIdsConfigured: getAdminTelegramIds().length,
    };
  }

  async login(email: string, password: string) {
    if (!this.isPasswordLoginEnabled()) {
      throw new ForbiddenException('Parol bilan kirish o\'chirilgan');
    }
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      email.length > 254 ||
      password.length > 128
    ) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const normalized = email.trim().toLowerCase();
    const MAX_ATTEMPTS = 5;
    const LOCK_MS = 15 * 60 * 1000;

    const admin = await this.prisma.adminUser.findUnique({
      where: { email: normalized },
    });

    // Foydalanuvchi bor-yo'qligi vaqt orqali bilinmasligi uchun doim hash tekshiriladi
    const hash = admin?.passwordHash ?? DUMMY_ARGON_HASH;

    if (admin?.lockedUntil && admin.lockedUntil > new Date()) {
      throw new HttpException(
        'Juda ko\'p urinish. 15 daqiqadan keyin qayta urinib ko\'ring',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    let ok = false;
    try {
      ok = await argon2.verify(hash, password);
    } catch {
      ok = false;
    }

    if (!admin || !admin.isActive || !ok) {
      if (admin) {
        const attempts = admin.failedLoginAttempts + 1;
        await this.prisma.adminUser.update({
          where: { id: admin.id },
          data:
            attempts >= MAX_ATTEMPTS
              ? {
                  failedLoginAttempts: 0,
                  lockedUntil: new Date(Date.now() + LOCK_MS),
                }
              : { failedLoginAttempts: attempts },
        });
      }
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    const payload = { sub: admin.id, email: admin.email, role: admin.role };
    return {
      access_token: this.jwtService.sign(payload, { expiresIn: '2h' }),
      admin: { id: admin.id, email: admin.email, role: admin.role },
    };
  }

  /**
   * Telegram Mini App orqali admin kirishi.
   * Faqat Telegram imzolagan initData qabul qilinadi (HMAC), tashqaridan yuborilgan
   * "telegramId" ga ishonilmaydi. Admin ID lar faqat env dan olinadi.
   */
  async loginWithTelegram(initData: string) {
    const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
    // Admin uchun qisqaroq muddat: initData 1 soatdan eski bo'lmasin
    const { user } = verifyTelegramInitData(initData, botToken, 3600);
    const telegramId = String(user.id);

    if (!isAdminTelegramId(telegramId)) {
      throw new ForbiddenException('Sizda admin huquqi yo\'q');
    }

    const payload = {
      sub: `tg-admin-${telegramId}`,
      email: `tg-${telegramId}@admin.local`,
      role: 'SUPERADMIN',
      telegramId,
    };

    return {
      access_token: this.jwtService.sign(payload, { expiresIn: '12h' }),
      admin: { id: payload.sub, role: 'SUPERADMIN', telegramId },
    };
  }

  async getDashboardStats() {
    const [
      totalUsers,
      totalOrders,
      totalRevenue,
      pendingTopUps,
      totalAccounts,
      recentOrders,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.order.count(),
      this.prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { type: 'TOPUP' },
      }),
      this.prisma.topUpRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.account.count(),
      this.prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { buyer: { select: { firstName: true, telegramId: true } } },
      }),
    ]);
    return {
      totalUsers,
      totalOrders,
      totalRevenue: totalRevenue._sum.amount || 0,
      pendingTopUps,
      totalAccounts,
      recentOrders,
    };
  }

  async getUsers(page = 1, limit = 20, search?: string) {
    const skip = (page - 1) * limit;
    const where = search
      ? {
          OR: [
            { firstName: { contains: search } },
            { telegramId: { contains: search } },
          ],
        }
      : {};
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          telegramId: true,
          firstName: true,
          username: true,
          balance: true,
          isBlocked: true,
          createdAt: true,
          _count: { select: { orders: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { users, total, page, totalPages: Math.ceil(total / limit) };
  }

  async blockUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');
    return this.prisma.user.update({
      where: { id: userId },
      data: { isBlocked: true },
    });
  }

  async unblockUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');
    return this.prisma.user.update({
      where: { id: userId },
      data: { isBlocked: false },
    });
  }

  // ------------------------------------
  // Paketlar Boshqaruvi (Package Manager)
  // ------------------------------------
  async getAllPackages(gameId?: string) {
    const catalog = getDynamicCatalog();
    const list = Object.entries(catalog).map(([id, item]) => ({
      id,
      ...item,
    }));
    if (gameId) {
      return list.filter((p) => p.gameId === gameId);
    }
    return list;
  }

  async updatePackage(id: string, updates: Partial<CatalogItem>) {
    return updateCatalogItem(id, updates);
  }

  async createPackage(id: string, data: CatalogItem) {
    return createCatalogItem(id, data);
  }

  async deletePackage(id: string) {
    return deleteCatalogItem(id);
  }

  async updateUserBalance(userId: string, amount: number, adminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    const newBalance = Number(user.balance) + Number(amount);
    if (newBalance < 0)
      throw new BadRequestException('Balance cannot be negative');
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: { balance: newBalance },
      });
      await tx.transaction.create({
        data: {
          userId,
          type:
            amount > 0 ? TransactionType.TOPUP : TransactionType.ESCROW_HOLD,
          amount: Math.abs(amount),
          balanceAfter: updated.balance,
        },
      });
    });
    return this.prisma.user.findUnique({ where: { id: userId } });
  }

  async getAccounts(page = 1, limit = 20, status?: string) {
    const skip = (page - 1) * limit;
    const where = status ? { status: status as any } : {};
    const [accounts, total] = await Promise.all([
      this.prisma.account.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.account.count({ where }),
    ]);
    return { accounts, total, page, totalPages: Math.ceil(total / limit) };
  }

  async addAccount(adminId: string, data: any) {
    // Encrypt credentials logically here (using AES-256-GCM)
    return this.prisma.account.create({
      data: { ...data, createdByAdminId: adminId },
    });
  }

  async updateAccount(id: string, data: any) {
    return this.prisma.account.update({ where: { id }, data });
  }

  async deleteAccount(id: string) {
    return this.prisma.account.delete({ where: { id } });
  }

  async getOrders(page = 1, limit = 20, status?: string) {
    const skip = (page - 1) * limit;
    const where = status ? { status: status as any } : {};
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          buyer: {
            select: { firstName: true, telegramId: true, username: true },
          },
          items: {
            include: { account: { select: { title: true, rank: true } } },
          },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    return { orders, total, page, totalPages: Math.ceil(total / limit) };
  }

  async sendCredentials(orderId: string) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.CREDENTIALS_SENT, escrowStep: 2 },
    });
  }

  async getTopUpRequests(page = 1, limit = 20, status?: string) {
    const skip = (page - 1) * limit;
    const where = status ? { status: status as any } : {};
    const [requests, total] = await Promise.all([
      this.prisma.topUpRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { firstName: true, telegramId: true, username: true },
          },
        },
      }),
      this.prisma.topUpRequest.count({ where }),
    ]);
    return { requests, total, page, totalPages: Math.ceil(total / limit) };
  }

  async approveTopUp(topUpId: string, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.topUpRequest.findUnique({
        where: { id: topUpId },
      });
      if (!request || request.status !== TopUpStatus.PENDING)
        throw new NotFoundException('Request not found or already processed');
      const user = await tx.user.update({
        where: { id: request.userId },
        data: { balance: { increment: request.amount } },
      });
      await tx.transaction.create({
        data: {
          userId: user.id,
          type: TransactionType.TOPUP,
          amount: request.amount,
          balanceAfter: user.balance,
        },
      });
      return tx.topUpRequest.update({
        where: { id: topUpId },
        data: {
          status: TopUpStatus.APPROVED,
          reviewedByAdminId: adminId,
          reviewedAt: new Date(),
        },
      });
    });
  }

  async rejectTopUp(topUpId: string, adminId: string) {
    const request = await this.prisma.topUpRequest.findUnique({
      where: { id: topUpId },
    });
    if (!request || request.status !== TopUpStatus.PENDING)
      throw new NotFoundException('Request not found or already processed');
    return this.prisma.topUpRequest.update({
      where: { id: topUpId },
      data: {
        status: TopUpStatus.REJECTED,
        reviewedByAdminId: adminId,
        reviewedAt: new Date(),
      },
    });
  }

  async resolveDispute(orderId: string) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.COMPLETED, escrowStep: 3 },
    });
  }

  async verifyTelegramUsername(username: string) {
    const clean = username.replace('@', '').trim();
    const isValid = /^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(clean);
    return {
      username: clean,
      valid: isValid,
      message: isValid
        ? "Username formati to'g'ri"
        : "Username formati noto'g'ri (kamida 4 belgi, faqat harf/raqam/_)",
    };
  }

  async verifyPubgId(pubgId: string) {
    const clean = pubgId.trim();
    const isValid = /^\d{8,12}$/.test(clean);
    return {
      pubgId: clean,
      valid: isValid,
      playerName: isValid ? `Player_${clean.slice(-4)}` : null,
      message: isValid
        ? "ID formati to'g'ri"
        : "PUBG ID 8-12 ta raqamdan iborat bo'lishi kerak",
    };
  }
}
