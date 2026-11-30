import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Request,
  Get,
  Delete,
  Put,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { isAdminTelegramId } from './admin-ids';

// Simple admin guard - checks if user has admin role in JWT
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AdminJwtGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const auth = request.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) throw new UnauthorizedException();
    try {
      const token = auth.split(' ')[1];
      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('JWT_SECRET'),
      });
      if (payload.role !== 'SUPERADMIN' && payload.role !== 'MODERATOR')
        throw new UnauthorizedException();
      // Telegram orqali olingan token: admin ro'yxatdan chiqarilsa darhol bekor bo'ladi
      if (payload.telegramId && !isAdminTelegramId(payload.telegramId))
        throw new UnauthorizedException();
      request.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // Auth
  @Post('auth/login')
  async login(
    @Body('email') email: string,
    @Body('password') password: string,
  ) {
    if (!email || !password)
      throw new BadRequestException('Email va parol talab qilinadi');
    return this.adminService.login(email, password);
  }

  @Get('auth/config')
  authConfig() {
    return this.adminService.getAuthConfig();
  }

  @Post('auth/telegram')
  async telegramAdminLogin(@Body('initData') initData: string) {
    if (!initData) {
      throw new BadRequestException('Telegram initData talab qilinadi');
    }
    return this.adminService.loginWithTelegram(initData);
  }

  // Token hali ham admin tokenmi? (frontend shu bilan panelni ko'rsatish-ko'rsatmaslikni hal qiladi)
  @UseGuards(AdminJwtGuard)
  @Get('auth/me')
  async me(@Request() req) {
    return {
      id: req.user.sub,
      role: req.user.role,
      telegramId: req.user.telegramId ?? null,
    };
  }

  // Dashboard
  @UseGuards(AdminJwtGuard)
  @Get('dashboard')
  async getDashboard() {
    return this.adminService.getDashboardStats();
  }

  // Users
  @UseGuards(AdminJwtGuard)
  @Get('users')
  async getUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.getUsers(
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 20,
      search,
    );
  }

  @UseGuards(AdminJwtGuard)
  @Patch('users/:id/balance')
  async updateUserBalance(
    @Param('id') id: string,
    @Body('amount') amount: number,
    @Request() req,
  ) {
    return this.adminService.updateUserBalance(id, amount, String(req.user.sub));
  }

  @UseGuards(AdminJwtGuard)
  @Patch('users/:id/block')
  async blockUser(@Param('id') id: string) {
    return this.adminService.blockUser(id);
  }

  @UseGuards(AdminJwtGuard)
  @Patch('users/:id/unblock')
  async unblockUser(@Param('id') id: string) {
    return this.adminService.unblockUser(id);
  }

  // Packages (Paketlar boshqaruvi)
  @UseGuards(AdminJwtGuard)
  @Get('packages')
  async getPackages(@Query('gameId') gameId?: string) {
    return this.adminService.getAllPackages(gameId);
  }

  @UseGuards(AdminJwtGuard)
  @Patch('packages/:id')
  async updatePackage(@Param('id') id: string, @Body() data: any) {
    return this.adminService.updatePackage(id, data);
  }

  @UseGuards(AdminJwtGuard)
  @Post('packages')
  async createPackage(@Body() body: any) {
    const { id, ...data } = body;
    if (!id || !data.name || data.price === undefined) {
      throw new BadRequestException('Paket ma\'lumotlari to\'liq emas');
    }
    return this.adminService.createPackage(id, data);
  }

  @UseGuards(AdminJwtGuard)
  @Delete('packages/:id')
  async deletePackage(@Param('id') id: string) {
    return this.adminService.deletePackage(id);
  }

  // Kataloglar (o'yinlar)
  @UseGuards(AdminJwtGuard)
  @Get('catalogs')
  async getCatalogs() {
    return this.adminService.getCatalogs();
  }

  @UseGuards(AdminJwtGuard)
  @Patch('catalogs/:gameId/cover')
  async setCatalogCover(@Param('gameId') gameId: string, @Body('coverUrl') coverUrl: string | null) {
    return this.adminService.setCatalogCover(gameId, coverUrl || null);
  }

  @UseGuards(AdminJwtGuard)
  @Delete('catalogs/:gameId')
  async deleteCatalog(@Param('gameId') gameId: string) {
    return this.adminService.deleteCatalog(gameId);
  }

  @UseGuards(AdminJwtGuard)
  @Patch('catalogs/:gameId/restore')
  async restoreCatalog(@Param('gameId') gameId: string) {
    return this.adminService.restoreCatalog(gameId);
  }

  // Rasm yuklash (base64 data URL, kamida bir marta siqilgan)
  @UseGuards(AdminJwtGuard)
  @Post('media')
  async uploadMedia(@Body('dataUrl') dataUrl: string) {
    return this.adminService.uploadImage(dataUrl);
  }

  // Sozlamalar: to'lov kartasi
  @UseGuards(AdminJwtGuard)
  @Get('settings/card')
  async getCard() {
    return this.adminService.getCard();
  }

  @UseGuards(AdminJwtGuard)
  @Put('settings/card')
  async setCard(@Body() body: any, @Request() req) {
    return this.adminService.setCard(body, String(req.user.sub));
  }

  // Accounts
  @UseGuards(AdminJwtGuard)
  @Get('accounts')
  async getAccounts(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    return this.adminService.getAccounts(
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 20,
      status,
    );
  }

  @UseGuards(AdminJwtGuard)
  @Post('accounts')
  async addAccount(@Request() req, @Body() data: any) {
    return this.adminService.addAccount('admin', data);
  }

  @UseGuards(AdminJwtGuard)
  @Patch('accounts/:id')
  async updateAccount(@Param('id') id: string, @Body() data: any) {
    return this.adminService.updateAccount(id, data);
  }

  @UseGuards(AdminJwtGuard)
  @Delete('accounts/:id')
  async deleteAccount(@Param('id') id: string) {
    return this.adminService.deleteAccount(id);
  }

  // Orders
  @UseGuards(AdminJwtGuard)
  @Get('orders')
  async getOrders(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.getOrders(
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 20,
      status,
      search,
    );
  }

  @UseGuards(AdminJwtGuard)
  @Patch('orders/:id/fulfill')
  async fulfillOrder(@Param('id') id: string) {
    return this.adminService.fulfillOrder(id);
  }

  @UseGuards(AdminJwtGuard)
  @Patch('orders/:id/refund')
  async refundOrder(@Param('id') id: string) {
    return this.adminService.refundOrder(id);
  }

  @UseGuards(AdminJwtGuard)
  @Patch('orders/:id/send-credentials')
  async sendCredentials(@Param('id') id: string) {
    return this.adminService.sendCredentials(id);
  }

  @UseGuards(AdminJwtGuard)
  @Patch('orders/:id/resolve')
  async resolveDispute(@Param('id') id: string) {
    return this.adminService.resolveDispute(id);
  }

  // Top-up requests
  @UseGuards(AdminJwtGuard)
  @Get('topup-requests')
  async getTopUpRequests(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    return this.adminService.getTopUpRequests(
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 20,
      status,
    );
  }

  @UseGuards(AdminJwtGuard)
  @Get('topup-requests/:id/receipt')
  async topupReceipt(@Param('id') id: string) {
    return this.adminService.getTopUpReceipt(id);
  }

  @UseGuards(AdminJwtGuard)
  @Patch('topup-requests/:id/approve')
  async approveTopup(@Param('id') id: string, @Request() req) {
    return this.adminService.approveTopUp(id, String(req.user.sub));
  }

  @UseGuards(AdminJwtGuard)
  @Patch('topup-requests/:id/reject')
  async rejectTopup(@Param('id') id: string, @Request() req, @Body() body: { reason?: string }) {
    return this.adminService.rejectTopUp(id, String(req.user.sub), body?.reason);
  }

  // Verification
  @UseGuards(AdminJwtGuard)
  @Get('verify/pubg/:id')
  async verifyPubgId(@Param('id') id: string) {
    return this.adminService.verifyPubgId(id);
  }

  @UseGuards(AdminJwtGuard)
  @Get('verify/telegram/:username')
  async verifyTelegram(@Param('username') username: string) {
    return this.adminService.verifyTelegramUsername(username);
  }
}
