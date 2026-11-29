import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async upsertTelegramUser(telegramUser: any): Promise<User> {
    const telegramId = telegramUser.id.toString();
    const username = telegramUser.username || null;
    const firstName = telegramUser.first_name || null;
    const languageCode = telegramUser.language_code || 'uz';

    return this.prisma.user.upsert({
      where: { telegramId },
      update: {
        username,
        firstName,
        lastLoginAt: new Date(),
        // Keep existing language if already set, or you could overwrite based on preference
      },
      create: {
        telegramId,
        username,
        firstName,
        languageCode,
        lastLoginAt: new Date(),
      },
    });
  }

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  checkIsAdmin(telegramId?: string | null): boolean {
    if (!telegramId) return false;
    const adminChatId = process.env.ADMIN_CHAT_ID || '8407085035';
    const adminIds = (process.env.ADMIN_TELEGRAM_IDS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (adminChatId) adminIds.push(adminChatId.trim());
    return adminIds.includes(String(telegramId).trim());
  }

  async findUserProfile(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) return null;
    return {
      ...user,
      isAdmin: this.checkIsAdmin(user.telegramId),
    };
  }
}
