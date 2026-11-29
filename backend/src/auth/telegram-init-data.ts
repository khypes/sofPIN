import { UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';

export interface VerifiedInitData {
  user: any;
  authDate: number;
}

/**
 * Telegram Mini App initData imzosini (HMAC-SHA256) tekshiradi.
 * Imzo to'g'ri bo'lmasa yoki muddati o'tgan bo'lsa UnauthorizedException tashlaydi.
 */
export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 86400,
): VerifiedInitData {
  if (!botToken) throw new Error('TELEGRAM_BOT_TOKEN is not configured');
  if (!initData || typeof initData !== 'string' || initData.length > 4096) {
    throw new UnauthorizedException('Invalid Telegram initData');
  }

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  params.delete('hash');
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) {
    throw new UnauthorizedException('Invalid Telegram initData');
  }

  const dataCheckString = Array.from(params.entries())
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n');

  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();
  const calculated = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest();
  const received = Buffer.from(hash, 'hex');

  if (
    received.length !== calculated.length ||
    !crypto.timingSafeEqual(received, calculated)
  ) {
    throw new UnauthorizedException('Invalid Telegram initData');
  }

  const authDate = parseInt(params.get('auth_date') || '0', 10);
  const now = Math.floor(Date.now() / 1000);
  if (!authDate || now - authDate > maxAgeSeconds) {
    throw new UnauthorizedException('Telegram auth_date is too old');
  }

  const userStr = params.get('user');
  if (!userStr) throw new UnauthorizedException('User data missing in initData');

  let user: any;
  try {
    user = JSON.parse(userStr);
  } catch {
    throw new UnauthorizedException('Invalid Telegram initData');
  }
  if (!user?.id) throw new UnauthorizedException('Invalid Telegram initData');

  return { user, authDate };
}
