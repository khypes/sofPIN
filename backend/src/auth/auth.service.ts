import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { ConfigService } from '@nestjs/config';
import { verifyTelegramInitData } from './telegram-init-data';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async validateTelegramData(initData: string): Promise<any> {
    const botToken = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    if (!botToken) throw new Error('TELEGRAM_BOT_TOKEN is not configured');

    const { user: telegramUser } = verifyTelegramInitData(initData, botToken, 86400);

    // Find or create user
    const user = await this.usersService.upsertTelegramUser(telegramUser);

    if (user.isBlocked) {
      throw new UnauthorizedException('User is blocked');
    }

    const isAdmin = this.usersService.checkIsAdmin(user.telegramId);
    const payload = {
      sub: user.id,
      telegramId: user.telegramId,
      role: 'USER',
    };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        ...user,
        isAdmin,
      },
    };
  }
}
