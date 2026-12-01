import { validateTarget } from './targets';
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import {
  CATALOG,
  CatalogItem,
  STARS_MAX,
  STARS_MIN,
  STARS_UNIT_PRICE,
  getPromoPercent,
  getCatalogItem,
  refreshCatalog,
} from './catalog';
import { PrismaService } from '../prisma/prisma.service';
import {
  OrderStatus,
  AccountStatus,
  TransactionType,
  ProductType,
} from '@prisma/client';
import { CoinDropService } from '../coindrop/coindrop.service';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private coinDropService: CoinDropService,
  ) {}

  async createOrder(buyerId: string, accountId: string) {
    return this.prisma.$transaction(async (tx) => {
      const account = await tx.account.findUnique({ where: { id: accountId } });
      if (!account) throw new NotFoundException('Account not found');
      if (account.status !== AccountStatus.AVAILABLE) {
        throw new BadRequestException('Account is not available for purchase');
      }

      const user = await tx.user.findUnique({ where: { id: buyerId } });
      if (!user) throw new NotFoundException('User not found');

      if (Number(user.balance) < Number(account.price)) {
        throw new BadRequestException('Insufficient balance');
      }

      // 1. Deduct balance
      const updatedUser = await tx.user.update({
        where: { id: buyerId },
        data: { balance: { decrement: account.price } },
      });

      // 2. Create Order
      const orderNumber = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId,
          totalAmount: account.price,
          status: OrderStatus.ESCROW_HELD,
          escrowStep: 1,
          items: {
            create: {
              productType: ProductType.ACCOUNT,
              productId: account.id,
              accountId: account.id,
              price: account.price,
              quantity: 1,
            },
          },
        },
      });

      // 3. Create Transaction
      await tx.transaction.create({
        data: {
          userId: buyerId,
          type: TransactionType.ESCROW_HOLD,
          amount: account.price,
          balanceAfter: updatedUser.balance,
          orderId: order.id,
        },
      });

      // 4. Update Account Status
      await tx.account.update({
        where: { id: accountId },
        data: { status: AccountStatus.RESERVED },
      });

      return order;
    });
  }

  async confirmOrder(buyerId: string, orderId: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order || order.buyerId !== buyerId) {
        throw new NotFoundException('Order not found');
      }

      if (order.status !== OrderStatus.CREDENTIALS_SENT) {
        throw new BadRequestException(
          'Order cannot be confirmed at this stage',
        );
      }

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.COMPLETED,
          escrowStep: 3,
          confirmedAt: new Date(),
        },
      });

      const accountItem = order.items.find((i) => i.productType === 'ACCOUNT');
      if (accountItem && accountItem.accountId) {
        await tx.account.update({
          where: { id: accountItem.accountId },
          data: { status: AccountStatus.SOLD },
        });
      }

      return updatedOrder;
    });
  }

  async findAll(userId: string) {
    return this.prisma.order.findMany({
      where: { buyerId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        items: {
          include: {
            account: {
              select: { title: true, rank: true, images: true },
            },
          },
        },
      },
    });
  }

  async findOne(userId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            account: {
              select: { title: true, rank: true, images: true },
            },
          },
        },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.buyerId !== userId) throw new ForbiddenException('Access denied');
    return order;
  }

  async disputeOrder(buyerId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order || order.buyerId !== buyerId)
      throw new NotFoundException('Order not found');
    if (
      order.status === OrderStatus.COMPLETED ||
      order.status === OrderStatus.CANCELLED
    ) {
      throw new BadRequestException('Cannot dispute this order');
    }
    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.DISPUTED },
    });
  }

  // CoinDrop integration methods
  async createCoinDropOrder(
    buyerId: string,
    gameKey: string,
    productId: string | null,
    amount: number | null,
    playerId: string,
    serverId?: string,
  ) {
    // Idempotency check - check if order already exists for this user with same details
    const existingOrder = await this.prisma.order.findFirst({
      where: {
        buyerId,
        provider: 'coindrop',
        status: { in: [OrderStatus.PENDING_PAYMENT, OrderStatus.ESCROW_HELD] },
        items: {
          some: {
            targetId: playerId,
            ...(productId && { productId }),
          },
        },
        createdAt: {
          gte: new Date(Date.now() - 5 * 60 * 1000), // Last 5 minutes
        },
      },
    });

    if (existingOrder) {
      throw new BadRequestException(
        'Similar order already exists. Please wait or check your order history.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: buyerId } });
      if (!user) throw new NotFoundException('User not found');

      // Get product details from CoinDrop
      const products = await this.coinDropService.getProducts(gameKey);
      let product;
      if (productId) {
        product = products.find((p) => p.id === productId);
      } else if (amount) {
        product = products.find((p) => p.amount === amount);
      }

      if (!product) {
        throw new NotFoundException('Product not found');
      }

      // Calculate price with margin (10% margin by default)
      const margin = 0.1; // 10% margin
      const priceUzs = product.retail_uzs * (1 + margin);

      // Check balance
      if (Number(user.balance) < priceUzs) {
        throw new BadRequestException('Insufficient balance');
      }

      // Deduct balance
      const updatedUser = await tx.user.update({
        where: { id: buyerId },
        data: { balance: { decrement: priceUzs } },
      });

      // Create order with external reference
      const orderNumber = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const externalRef = `fastuc-${orderNumber}`;

      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId,
          totalAmount: priceUzs,
          status: OrderStatus.PENDING_PAYMENT,
          externalRef,
          provider: 'coindrop',
          items: {
            create: {
              productType: ProductType.UC, // Default to UC, will be dynamic based on game
              productId: productId || product.id,
              targetId: playerId,
              quantity: 1,
              price: priceUzs,
            },
          },
        },
      });

      // Create transaction
      await tx.transaction.create({
        data: {
          userId: buyerId,
          type: TransactionType.ESCROW_HOLD,
          amount: priceUzs,
          balanceAfter: updatedUser.balance,
          orderId: order.id,
        },
      });

      // Create order in CoinDrop
      try {
        const coinDropOrder = await this.coinDropService.createOrder({
          game_key: gameKey,
          product_id: productId || undefined,
          amount: amount || undefined,
          player_id: playerId,
          server_id: serverId,
          external_ref: externalRef,
          notification_url: `${process.env.PUBLIC_API_URL || process.env.BACKEND_URL || 'http://localhost:3000'}/api/webhooks/coindrop`,
        });

        // Update order with CoinDrop order ID and status
        await tx.order.update({
          where: { id: order.id },
          data: {
            providerOrderId: coinDropOrder.id,
            providerStatus: coinDropOrder.status,
            status: OrderStatus.ESCROW_HELD, // Move to escrow once sent to provider
          },
        });
      } catch (error) {
        // If CoinDrop fails, refund and mark order as failed
        await tx.user.update({
          where: { id: buyerId },
          data: { balance: { increment: priceUzs } },
        });
        await tx.order.update({
          where: { id: order.id },
          data: { status: OrderStatus.REJECTED },
        });
        throw error;
      }

      return order;
    });
  }

  async updateOrderFromWebhook(
    externalRef: string,
    status: 'delivered' | 'failed' | 'cancelled',
  ) {
    const order = await this.prisma.order.findUnique({
      where: { externalRef },
      include: { items: true },
    });

    if (!order) {
      console.error(`Order not found for externalRef: ${externalRef}`);
      return null;
    }

    const updateData: Record<string, unknown> = {
      providerStatus: status,
    };

    if (status === 'delivered') {
      updateData.status = OrderStatus.COMPLETED;
      updateData.confirmedAt = new Date();
    } else if (status === 'failed' || status === 'cancelled') {
      updateData.status = OrderStatus.REFUNDED;

      const user = await this.prisma.user.findUnique({
        where: { id: order.buyerId },
      });
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: order.buyerId },
          data: { balance: { increment: order.totalAmount } },
        }),
        this.prisma.transaction.create({
          data: {
            userId: order.buyerId,
            type: TransactionType.REFUND,
            amount: order.totalAmount,
            balanceAfter:
              Number(user?.balance || 0) + Number(order.totalAmount),
            orderId: order.id,
          },
        }),
      ]);
    }

    return this.prisma.order.update({
      where: { externalRef },
      data: updateData as any,
    });
  }

  // FastPAY Mini App: paket xaridi (hamyon balansidan).
  // Narx SERVERDA katalogdan olinadi. Provayder integratsiyasi yo'q bo'lgani uchun
  // buyurtma "ADMIN_REVIEW" (qo'lda bajarilishi kutilmoqda) holatida yaratiladi,
  // HECH QACHON "yetkazildi" deb belgilanmaydi.
  async checkoutFastPay(
    userId: string,
    dto: {
      packageId: string;
      quantity?: number;
      playerId: string;
      serverId?: string;
      promoCode?: string;
      idempotencyKey?: string;
    },
  ) {
    let playerId = String(dto.playerId || '').trim();
    if (!playerId || playerId.length > 128) {
      throw new BadRequestException("Player ID noto'g'ri");
    }

    let item: CatalogItem | undefined;
    let unitPrice: number;
    let packageName: string;
    let storedProductId = dto.packageId;
    if (dto.packageId === 'tg-stars-custom') {
      const qty = Math.floor(Number(dto.quantity));
      if (!(qty >= STARS_MIN && qty <= STARS_MAX)) {
        throw new BadRequestException(
          `Stars miqdori ${STARS_MIN}–${STARS_MAX} oralig'ida bo'lishi kerak`,
        );
      }
      item = {
        gameId: 'telegram',
        gameTitle: 'Telegram',
        name: `${qty} Stars`,
        price: qty * STARS_UNIT_PRICE,
        productType: ProductType.STARS,
        inStock: true,
      };
      unitPrice = item.price;
      packageName = item.name;
      storedProductId = `tg-stars-custom:${qty}`;
    } else {
      await refreshCatalog();
      item = getCatalogItem(dto.packageId);
      if (!item) throw new BadRequestException('Paket topilmadi');
      if (!item.inStock || item.price <= 0) {
        throw new BadRequestException('Bu paket hozircha mavjud emas');
      }
      unitPrice = item.price;
      packageName = item.name;
    }

    // Har bir katalog o'z formatini talab qiladi (PUBG raqam, Telegram @username, CS2 Trade URL...)
    const target = validateTarget(item.gameId, playerId, dto.serverId);
    playerId = target.playerId;
    dto.serverId = target.serverId;

    const percent = getPromoPercent(dto.promoCode);
    const finalAmount = percent
      ? Math.round(unitPrice * (100 - percent) / 100)
      : unitPrice;

    // Idempotentlik: bir xil kalit bilan qayta yuborilsa, mavjud buyurtma qaytadi
    const externalRef = dto.idempotencyKey
      ? `${userId}:${dto.idempotencyKey}`
      : undefined;
    if (externalRef) {
      const existing = await this.prisma.order.findUnique({
        where: { externalRef },
      });
      if (existing && existing.buyerId === userId) {
        return this.toOrderView(existing, packageName, item.gameTitle, playerId);
      }
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');

    return this.prisma.$transaction(async (tx) => {
      // Atomik yechish: balans yetarli bo'lmasa 0 ta qator yangilanadi
      const dec = await tx.user.updateMany({
        where: { id: userId, balance: { gte: finalAmount } },
        data: { balance: { decrement: finalAmount } },
      });
      if (dec.count === 0) {
        const cur = Number(
          (await tx.user.findUnique({ where: { id: userId } }))?.balance || 0,
        );
        throw new BadRequestException({
          statusCode: 400,
          error: 'INSUFFICIENT_BALANCE',
          message: "Hamyoningizda yetarli mablag' yo'q",
          currentBalance: cur,
          requiredAmount: finalAmount,
          missingAmount: finalAmount - cur,
        });
      }
      const fresh = await tx.user.findUnique({ where: { id: userId } });
      const newBalance = Number(fresh?.balance || 0);

      const orderNumber =
        'FP-' +
        Date.now().toString().slice(-6) +
        '-' +
        Math.floor(100 + Math.random() * 900);

      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId: userId,
          totalAmount: finalAmount,
          status: OrderStatus.ADMIN_REVIEW,
          externalRef,
          provider: 'manual',
          providerStatus: 'pending_manual',
          items: {
            create: {
              productType: item!.productType,
              productId: storedProductId,
              targetId: dto.serverId ? `${playerId}|${dto.serverId}` : playerId,
              quantity: 1,
              price: finalAmount,
            },
          },
        },
        include: { items: true },
      });

      const ledgerTx = await tx.transaction.create({
        data: {
          userId,
          type: TransactionType.ESCROW_HOLD,
          amount: finalAmount,
          balanceAfter: newBalance,
          orderId: order.id,
          status: 'COMPLETED',
          providerTransactionId: 'tx-order-' + order.id,
        },
      });

      return {
        ...this.toOrderView(order, packageName, item!.gameTitle, playerId),
        newBalance,
        transactionId: ledgerTx.id,
      };
    });
  }

  private toOrderView(
    order: any,
    packageName: string,
    gameTitle: string,
    playerId: string,
  ) {
    return {
      success: true,
      orderId: order.id,
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      amount: Number(order.totalAmount),
      totalAmount: Number(order.totalAmount),
      gameTitle,
      packageName,
      playerId,
      createdAt: order.createdAt,
    };
  }

  private describeItem(productId?: string | null) {
    if (!productId) return { gameTitle: 'Buyurtma', packageName: 'Paket' };
    if (productId.startsWith('tg-stars-custom:')) {
      return {
        gameTitle: 'Telegram',
        packageName: `${productId.split(':')[1]} Stars`,
      };
    }
    const c = getCatalogItem(productId) || CATALOG[productId];
    return c
      ? { gameTitle: c.gameTitle, packageName: c.name }
      : { gameTitle: 'Buyurtma', packageName: productId };
  }

  async getMyOrdersHistory(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: { buyerId: userId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return orders.map((o) => this.toHistoryView(o));
  }

  private toHistoryView(o: any) {
    const it = o.items?.[0];
    const d = this.describeItem(it?.productId);
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      gameTitle: d.gameTitle,
      packageName: d.packageName,
      playerId: (it?.targetId || '').split('|')[0],
      totalAmount: Number(o.totalAmount),
      status: o.status,
      createdAt: o.createdAt,
    };
  }

  async getOrderDetails(userId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order || order.buyerId !== userId) {
      throw new NotFoundException('Buyurtma topilmadi');
    }
    return this.toHistoryView(order);
  }

  async simulateRefund(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.status === OrderStatus.REFUNDED) return { success: true };

    return this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.REFUNDED },
      });

      const user = await tx.user.findUnique({ where: { id: order.buyerId } });
      const newBal = Number(user?.balance || 0) + Number(order.totalAmount);

      await tx.user.update({
        where: { id: order.buyerId },
        data: { balance: newBal },
      });

      await tx.transaction.create({
        data: {
          userId: order.buyerId,
          type: TransactionType.REFUND,
          amount: order.totalAmount,
          balanceAfter: newBal,
          orderId: order.id,
          status: 'COMPLETED',
        },
      });

      return { success: true, status: 'REFUNDED', newBalance: newBal };
    });
  }
}
