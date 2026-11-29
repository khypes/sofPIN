import {
  Controller,
  Post,
  Get,
  Param,
  Request,
  Body,
  Query,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { getPromoPercent } from './catalog';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async findAll(@Request() req: any) {
    const userId = req.user.id;
    return this.ordersService.findAll(userId);
  }

  // FastPAY Mini App: Buyurtmalar tarixi
  @Get('history')
  async getHistory(@Request() req: any) {
    const userId = req.user.id;
    return this.ordersService.getMyOrdersHistory(userId);
  }

  // FastPAY Mini App: Checkout. Narx serverda katalogdan hisoblanadi.
  @Post('checkout')
  async checkout(
    @Request() req: any,
    @Body()
    body: {
      packageId: string;
      quantity?: number;
      playerId: string;
      serverId?: string;
      promoCode?: string;
      idempotencyKey?: string;
    },
  ) {
    return this.ordersService.checkoutFastPay(req.user.id, body);
  }

  // Promokod tekshiruvi (PROMO_CODES muhit o'zgaruvchisi bo'yicha)
  @Get('promo/validate')
  validatePromo(@Query('code') code: string) {
    const percent = getPromoPercent(code);
    if (!percent) throw new NotFoundException('Promokod topilmadi');
    return { code: (code || '').trim().toUpperCase(), percent };
  }

  // FastPAY Mini App: buyurtma holati (faqat o'z buyurtmasi)
  @Get(':id/status')
  async getStatus(@Request() req: any, @Param('id') orderId: string) {
    return this.ordersService.getOrderDetails(req.user.id, orderId);
  }

  @Get(':id')
  async findOne(@Request() req: any, @Param('id') orderId: string) {
    const userId = req.user.id;
    return this.ordersService.findOne(userId, orderId);
  }

  @Post()
  async createOrder(@Request() req: any, @Body('accountId') accountId: string) {
    const userId = req.user.id;
    return this.ordersService.createOrder(userId, accountId);
  }

  @Post('coindrop')
  async createCoinDropOrder(
    @Request() req: any,
    @Body()
    body: {
      gameKey: string;
      productId?: string;
      amount?: number;
      playerId: string;
      serverId?: string;
    },
  ) {
    const userId = req.user.id;
    return this.ordersService.createCoinDropOrder(
      userId,
      body.gameKey,
      body.productId || null,
      body.amount || null,
      body.playerId,
      body.serverId,
    );
  }

  @Post(':id/confirm')
  async confirmOrder(@Request() req: any, @Param('id') orderId: string) {
    const userId = req.user.id;
    return this.ordersService.confirmOrder(userId, orderId);
  }

  @Post(':id/dispute')
  async disputeOrder(@Request() req: any, @Param('id') orderId: string) {
    const userId = req.user.id;
    return this.ordersService.disputeOrder(userId, orderId);
  }
}
