import {
  Injectable,
  ForbiddenException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BotService } from '../bot/bot.service';
import { SettingsService } from '../settings/settings.service';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { verifyTelegramInitData } from '../auth/telegram-init-data';
import { getAdminTelegramIds, isAdminTelegramId } from './admin-ids';

// Mavjud bo'lmagan foydalanuvchi uchun taqqoslash (timing hujumiga qarshi); hech kimning paroli emas
const DUMMY_ARGON_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c29mcGluZHVtbXlzYWx0$K4iAq8Zk1m2x1xV5mQy0o8yVQ3cV0Y1c9wq2m2y0Q5E';
import { OrderStatus, ProductType, TopUpStatus, TransactionType } from '@prisma/client';
import {
  getDynamicCatalog,
  getCatalogItem,
  updateCatalogItem,
  createCatalogItem,
  deleteCatalogItem,
  refreshCatalog,
  getCatalogGames,
  setGameMeta,
  CatalogItem,
} from '../orders/catalog';

@Injectable()
export class AdminService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private settings: SettingsService,
    private bot: BotService,
  ) {}

  onModuleInit() {
    this.bot.topUpHandler = {
      approve: (id, adminId) => this.approveTopUp(id, adminId),
      reject: (id, adminId, reason) => this.rejectTopUp(id, adminId, reason),
    };
  }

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
    await refreshCatalog();
    const TZ_MS = 5 * 60 * 60 * 1000; // Toshkent (UTC+5)
    const dayKey = (d: Date) => new Date(d.getTime() + TZ_MS).toISOString().slice(0, 10);
    const lost: OrderStatus[] = [
      OrderStatus.REFUNDED,
      OrderStatus.CANCELLED,
      OrderStatus.REJECTED,
    ];
    const since = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    since.setUTCHours(0, 0, 0, 0);

    const [
      totalUsers,
      totalOrders,
      pendingOrders,
      completedOrders,
      salesAgg,
      topupAgg,
      pendingTopUps,
      weekOrders,
      recentOrders,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.order.count(),
      this.prisma.order.count({ where: { status: OrderStatus.ADMIN_REVIEW } }),
      this.prisma.order.count({ where: { status: OrderStatus.COMPLETED } }),
      this.prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: { status: OrderStatus.COMPLETED },
      }),
      this.prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { type: 'TOPUP' },
      }),
      this.prisma.topUpRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.order.findMany({
        where: { createdAt: { gte: since }, status: { notIn: lost } },
        select: { createdAt: true, totalAmount: true },
      }),
      this.prisma.order.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          buyer: { select: { firstName: true, telegramId: true, username: true } },
          items: true,
        },
      }),
    ]);

    // Oxirgi 7 kun
    const series: { date: string; orders: number; revenue: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      series.push({
        date: dayKey(new Date(Date.now() - i * 24 * 60 * 60 * 1000)),
        orders: 0,
        revenue: 0,
      });
    }
    for (const o of weekOrders) {
      const row = series.find((r) => r.date === dayKey(o.createdAt));
      if (row) {
        row.orders += 1;
        row.revenue += Number(o.totalAmount);
      }
    }
    const today = series[series.length - 1];

    return {
      totalUsers,
      totalOrders,
      pendingOrders,
      completedOrders,
      totalRevenue: Number(salesAgg._sum.totalAmount || 0), // bajarilgan buyurtmalar summasi
      totalTopups: Number(topupAgg._sum.amount || 0),
      pendingTopUps,
      todayOrders: today.orders,
      todayRevenue: today.revenue,
      series,
      recentOrders: recentOrders.map((o) => this.toAdminOrder(o)),
    };
  }

  /** Admin ro'yxati uchun buyurtmani tushunarli ko'rinishga keltiradi */
  private toAdminOrder(o: any) {
    const item = o.items?.[0];
    const cat = item ? getCatalogItem(item.productId) : undefined;
    const target = String(item?.targetId || '');
    const [playerId, serverId] = target.split('|');
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      totalAmount: Number(o.totalAmount),
      createdAt: o.createdAt,
      buyer: o.buyer,
      gameTitle: cat?.gameTitle || item?.account?.title || 'Buyurtma',
      packageName: cat?.name || item?.account?.rank || item?.productId || '',
      playerId: playerId || null,
      serverId: serverId || null,
      provider: o.provider,
      providerStatus: o.providerStatus,
    };
  }

  async getUsers(page = 1, limit = 20, search?: string) {
    page = Math.max(1, Number.isFinite(page) ? page : 1);
    limit = Math.min(100, Math.max(1, Number.isFinite(limit) ? limit : 20));
    const skip = (page - 1) * limit;
    const q = (search || '').trim().slice(0, 64);
    const where: any = q
      ? {
          OR: [
            { firstName: { contains: q, mode: 'insensitive' } },
            { username: { contains: q.replace('@', ''), mode: 'insensitive' } },
            { telegramId: { contains: q } },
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
    return { users, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) };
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
    await refreshCatalog();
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

  /** Admin yuborgan paket maydonlarini tekshiradi (faqat ruxsat etilganlar o'tadi) */
  private sanitizePackage(input: any, creating: boolean): Partial<CatalogItem> {
    const out: any = {};
    const b = input || {};
    if (b.name !== undefined) {
      const n = String(b.name).trim();
      if (n.length < 1 || n.length > 80) throw new BadRequestException('Paket nomi 1–80 belgi bo\'lsin');
      out.name = n;
    }
    if (b.price !== undefined) {
      const pr = Number(b.price);
      if (!Number.isFinite(pr) || pr < 0 || pr > 1_000_000_000)
        throw new BadRequestException('Narx noto\'g\'ri');
      out.price = Math.round(pr);
    }
    if (b.inStock !== undefined) out.inStock = Boolean(b.inStock);
    if (b.imageUrl !== undefined) {
      const u = b.imageUrl ? String(b.imageUrl).trim() : '';
      if (u && !/^\/api\/media\/[a-f0-9]{24}$/.test(u) && !/^https:\/\/[^\s]{4,500}$/.test(u))
        throw new BadRequestException('Rasm manzili noto\'g\'ri (yuklang yoki https:// havola bering)');
      out.imageUrl = u || undefined;
    }
    if (b.badge !== undefined) {
      if (b.badge && !['popular', 'best_value'].includes(b.badge))
        throw new BadRequestException('Badge noto\'g\'ri');
      out.badge = b.badge || undefined;
    }
    if (creating) {
      if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(b.gameId || '')))
        throw new BadRequestException('gameId noto\'g\'ri');
      out.gameId = String(b.gameId);
      out.gameTitle = String(b.gameTitle || b.gameId).trim().slice(0, 60);
      out.productType = Object.values(ProductType).includes(b.productType)
        ? b.productType
        : ProductType.UC;
      if (out.name === undefined || out.price === undefined)
        throw new BadRequestException('Nom va narx majburiy');
      if (out.inStock === undefined) out.inStock = true;
    }
    return out;
  }

  async updatePackage(id: string, updates: any) {
    await refreshCatalog(true);
    if (!getCatalogItem(id)) throw new NotFoundException('Paket topilmadi');
    return updateCatalogItem(id, this.sanitizePackage(updates, false));
  }

  async createPackage(id: string, data: any) {
    if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(String(id || '')))
      throw new BadRequestException('Paket ID si noto\'g\'ri (kichik lotin harf, raqam, tire)');
    await refreshCatalog(true);
    if (getCatalogItem(id)) throw new BadRequestException('Bunday ID li paket allaqachon bor');
    return createCatalogItem(id, this.sanitizePackage(data, true) as CatalogItem);
  }

  async deletePackage(id: string) {
    return deleteCatalogItem(id);
  }

  // ------------------------------------
  // Kataloglar (o'yinlar): muqova rasmi, o'chirish, tiklash
  // ------------------------------------
  async getCatalogs() {
    await refreshCatalog();
    return getCatalogGames();
  }

  private assertKnownGame(gameId: string) {
    if (!getCatalogGames().some((g) => g.gameId === gameId))
      throw new NotFoundException('Katalog topilmadi');
  }

  async setCatalogCover(gameId: string, coverUrl: string | null) {
    await refreshCatalog(true);
    this.assertKnownGame(gameId);
    if (coverUrl && !/^\/api\/media\/[a-f0-9]{24}$/.test(coverUrl) && !/^https:\/\/[^\s]{4,500}$/.test(coverUrl))
      throw new BadRequestException('Rasm manzili noto\'g\'ri');
    await setGameMeta(gameId, { coverUrl: coverUrl || undefined });
    return { ok: true };
  }

  async deleteCatalog(gameId: string) {
    await refreshCatalog(true);
    this.assertKnownGame(gameId);
    await setGameMeta(gameId, { deleted: true });
    return { ok: true };
  }

  async restoreCatalog(gameId: string) {
    await refreshCatalog(true);
    this.assertKnownGame(gameId);
    await setGameMeta(gameId, { deleted: false });
    return { ok: true };
  }

  // ------------------------------------
  // Sozlamalar: to'lov kartasi
  // ------------------------------------
  async getCard() {
    return (await this.settings.getTopupCard()) || null;
  }

  async setCard(body: { cardNumber: string; cardHolder: string; bankName?: string }, adminId: string) {
    return this.settings.setTopupCard(body || ({} as any), adminId);
  }

  async uploadImage(dataUrl: string) {
    return this.settings.saveImage(dataUrl);
  }

  async updateUserBalance(userId: string, amount: number, adminId: string) {
    const delta = Number(amount);
    if (!Number.isFinite(delta) || !Number.isInteger(delta) || delta === 0)
      throw new BadRequestException('Summa noto\'g\'ri');
    if (Math.abs(delta) > 100_000_000)
      throw new BadRequestException('Summa juda katta');

    await this.prisma.$transaction(async (tx) => {
      // Atomik: manfiy bo'lsa balans yetarli bo'lgandagina ayiriladi
      const res = await tx.user.updateMany({
        where: delta < 0 ? { id: userId, balance: { gte: -delta } } : { id: userId },
        data: { balance: { increment: delta } },
      });
      if (res.count !== 1) {
        const exists = await tx.user.findUnique({ where: { id: userId } });
        if (!exists) throw new NotFoundException('Foydalanuvchi topilmadi');
        throw new BadRequestException('Balans yetarli emas');
      }
      const updated = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      await tx.transaction.create({
        data: {
          userId,
          type: TransactionType.ADMIN_ADJUST,
          amount: Math.abs(delta),
          balanceAfter: updated.balance,
          providerTransactionId: `adj-${userId}-${Date.now()}`,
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

  async getOrders(page = 1, limit = 20, status?: string, search?: string) {
    await refreshCatalog();
    page = Math.max(1, Number.isFinite(page) ? page : 1);
    limit = Math.min(100, Math.max(1, Number.isFinite(limit) ? limit : 20));
    const skip = (page - 1) * limit;
    const where: any = {};
    if (status) where.status = status as any;
    const q = (search || '').trim().slice(0, 64);
    if (q) {
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { buyer: { username: { contains: q.replace('@', ''), mode: 'insensitive' } } },
        { buyer: { firstName: { contains: q, mode: 'insensitive' } } },
        { buyer: { telegramId: { contains: q } } },
        { items: { some: { targetId: { contains: q } } } },
      ];
    }
    const [orders, total, grouped] = await Promise.all([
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
      this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const counts: Record<string, number> = {};
    for (const g of grouped) counts[g.status] = g._count._all;
    return {
      orders: orders.map((o) => this.toAdminOrder(o)),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      counts,
    };
  }

  async sendCredentials(orderId: string) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.CREDENTIALS_SENT, escrowStep: 2 },
    });
  }


  private money(n: number | string) {
    return Number(n).toLocaleString('ru-RU').replace(/\u00a0/g, ' ');
  }

  private esc(v: unknown) {
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /** Buyurtma holati haqida foydalanuvchiga chiroyli xabar (xato bo'lsa jim o'tadi) */
  private async notifyOrder(orderId: string, kind: 'delivered' | 'refunded', newBalance?: number) {
    try {
      const o = await this.prisma.order.findUnique({
        where: { id: orderId },
        include: { buyer: true, items: { include: { account: true } } },
      });
      if (!o?.buyer?.telegramId) return;
      const item: any = o.items?.[0];
      const cat = item ? getCatalogItem(item.productId) : undefined;
      const game = cat?.gameTitle || item?.account?.title || 'Buyurtma';
      const pack = cat?.name || item?.account?.rank || item?.productId || '';
      const target = String(item?.targetId || '').split('|').filter(Boolean).join(' · ');
      const lines = [
        `<b>${this.esc(game)}</b>${pack ? ` — ${this.esc(pack)}` : ''}`,
        target ? `ID: <code>${this.esc(target)}</code>` : '',
        `Buyurtma: <code>#${this.esc(o.orderNumber)}</code>`,
        `Summa: <b>${this.money(Number(o.totalAmount))} so'm</b>`,
      ].filter(Boolean);
      const text =
        kind === 'delivered'
          ? `✅ <b>Buyurtmangiz yetkazildi!</b>\n\n${lines.join('\n')}\n\nXaridingiz uchun rahmat. Yana kutib qolamiz! ⚡️`
          : `↩️ <b>Buyurtma bekor qilindi</b>\n\n${lines.join('\n')}\n\n` +
            `Pul balansingizga qaytarildi${newBalance !== undefined ? `\nHozirgi balans: <b>${this.money(newBalance)} so'm</b>` : ''}.`;
      await this.bot.notifyUser(String(o.buyer.telegramId), text, {
        text: kind === 'delivered' ? 'Buyurtmalarim' : 'Do\'konga qaytish',
        path: kind === 'delivered' ? '/orders' : '/',
      });
    } catch {
      /* xabar yuborilmasa ham admin amali bajarilgan bo'lib qoladi */
    }
  }

  /** Qo'lda bajarilgan buyurtmani "yetkazildi" deb belgilaydi (faqat kutilayotgan holatdan) */
  async fulfillOrder(orderId: string) {
    const res = await this.prisma.order.updateMany({
      where: {
        id: orderId,
        status: {
          in: [
            OrderStatus.ADMIN_REVIEW,
            OrderStatus.ESCROW_HELD,
            OrderStatus.CREDENTIALS_SENT,
            OrderStatus.DISPUTED,
          ],
        },
      },
      data: {
        status: OrderStatus.COMPLETED,
        escrowStep: 3,
        confirmedAt: new Date(),
        providerStatus: 'delivered_manual',
      },
    });
    if (res.count !== 1)
      throw new BadRequestException('Buyurtma allaqachon yakunlangan yoki topilmadi');
    await this.notifyOrder(orderId, 'delivered');
    return { ok: true };
  }

  /** Buyurtmani bekor qilib, pulni foydalanuvchi balansiga qaytaradi (bir martalik, atomik) */
  async refundOrder(orderId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) throw new NotFoundException('Buyurtma topilmadi');
      const res = await tx.order.updateMany({
        where: {
          id: orderId,
          status: {
            in: [
              OrderStatus.ADMIN_REVIEW,
              OrderStatus.ESCROW_HELD,
              OrderStatus.CREDENTIALS_SENT,
              OrderStatus.DISPUTED,
            ],
          },
        },
        data: { status: OrderStatus.REFUNDED, escrowStep: 0, providerStatus: 'refunded_manual' },
      });
      if (res.count !== 1)
        throw new BadRequestException('Bu buyurtmani qaytarib bo\'lmaydi (allaqachon yakunlangan yoki qaytarilgan)');

      const user = await tx.user.update({
        where: { id: order.buyerId },
        data: { balance: { increment: order.totalAmount } },
      });
      await tx.transaction.create({
        data: {
          userId: user.id,
          type: TransactionType.REFUND,
          amount: order.totalAmount,
          balanceAfter: user.balance,
          orderId: order.id,
          status: 'COMPLETED',
          providerTransactionId: 'refund-' + order.id,
        },
      });
      return { ok: true, newBalance: Number(user.balance) };
    });
    await this.notifyOrder(orderId, 'refunded', result.newBalance);
    return result;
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

  async getTopUpReceipt(topUpId: string) {
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(topUpId)) throw new NotFoundException('Chek topilmadi');
    const r = await this.settings.getReceipt(topUpId);
    if (!r) throw new NotFoundException('Chek topilmadi');
    return { dataUrl: `data:${r.mime};base64,${r.b64}` };
  }

  async approveTopUp(topUpId: string, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.topUpRequest.findUnique({
        where: { id: topUpId },
      });
      if (!request) throw new NotFoundException('So\'rov topilmadi');
      // Faqat PENDING holatidan o'tadi: ikki marta bosilsa ikkinchisi count=0 bo'ladi
      const claimed = await tx.topUpRequest.updateMany({
        where: { id: topUpId, status: TopUpStatus.PENDING },
        data: {
          status: TopUpStatus.APPROVED,
          reviewedByAdminId: adminId,
          reviewedAt: new Date(),
        },
      });
      if (claimed.count !== 1)
        throw new BadRequestException('So\'rov allaqachon ko\'rib chiqilgan');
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
      return { ok: true, telegramId: undefined as string | undefined, _uid: request.userId, _amount: Number(request.amount), _balance: Number(user.balance) };
    }).then(async (r) => {
      const u = await this.prisma.user.findUnique({ where: { id: r._uid } });
      if (u?.telegramId) {
        await this.bot.notifyUser(
          String(u.telegramId),
          `💳 <b>Balans to'ldirildi!</b>\n\n` +
            `Qo'shildi: <b>+${this.money(r._amount)} so'm</b>\n` +
            `Hozirgi balans: <b>${this.money(r._balance)} so'm</b>\n\n` +
            `Endi xarid qilishingiz mumkin ⚡️`,
          { text: 'Xarid qilish', path: '/' },
        );
      }
      return { ok: true };
    });
  }

  async rejectTopUp(topUpId: string, adminId: string, reason?: string) {
    const claimed = await this.prisma.topUpRequest.updateMany({
      where: { id: topUpId, status: TopUpStatus.PENDING },
      data: {
        status: TopUpStatus.REJECTED,
        reviewedByAdminId: adminId,
        reviewedAt: new Date(),
        rejectionReason: String(reason || '').trim().slice(0, 200) || null,
      },
    });
    if (claimed.count !== 1)
      throw new BadRequestException('So\'rov allaqachon ko\'rib chiqilgan yoki topilmadi');
    const req = await this.prisma.topUpRequest.findUnique({
      where: { id: topUpId },
      include: { user: true },
    });
    if (req?.user?.telegramId) {
      await this.bot.notifyUser(
        String(req.user.telegramId),
        `❌ <b>To'lov rad etildi</b>\n\n` +
          `Summa: <b>${this.money(Number(req.amount))} so'm</b>\n` +
          (req.rejectionReason ? `Sabab: ${this.esc(req.rejectionReason)}\n` : '') +
          `\nMuammo bo'lsa, qo'llab-quvvatlashga yozing.`,
        { text: 'Balansni to\'ldirish', path: '/balance' },
      );
    }
    return { ok: true };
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
