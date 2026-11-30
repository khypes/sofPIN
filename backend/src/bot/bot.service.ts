import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { getAdminTelegramIds, isAdminTelegramId } from '../admin/admin-ids';
import TelegramBot from 'node-telegram-bot-api';

@Injectable()
export class BotService implements OnModuleInit {
  private bot: TelegramBot | null = null;
  private readonly logger = new Logger(BotService.name);
  // Serverless (Vercel) da webhook ishlatiladi; handlerlar tugashini kutish uchun
  private readonly pending = new Set<Promise<unknown>>();

  /** Webhook rejimi: Vercel'da yoki TELEGRAM_WEBHOOK_SECRET berilganda polling o'chiq */
  get isWebhookMode(): boolean {
    return (
      !!process.env.VERCEL ||
      !!this.configService.get<string>('TELEGRAM_WEBHOOK_SECRET')
    );
  }

  /** Telegram webhook'dan kelgan update'ni qayta ishlaydi va handlerlar tugashini kutadi */
  /** AdminService ro'yxatdan o'tkazadi (aylanma import bo'lmasligi uchun) */
  topUpHandler: {
    approve: (id: string, adminId: string) => Promise<unknown>;
    reject: (id: string, adminId: string, reason?: string) => Promise<unknown>;
  } | null = null;

  private escapeHtml(v: string): string {
    return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  async handleUpdate(update: any): Promise<void> {
    if (!this.bot) return;
    this.bot.processUpdate(update);
    await Promise.allSettled([...this.pending]);
  }

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {}

  onModuleInit() {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    if (!token) {
      this.logger.warn('TELEGRAM_BOT_TOKEN is not defined. Bot will not start.');
      return;
    }

    try {
      this.bot = new TelegramBot(token, { polling: false });

      // Handlerlar promise'larini kuzatish (webhook javobi handler tugagach qaytishi uchun)
      const track =
        (cb: any) =>
        (...args: any[]) => {
          const r = cb(...args);
          if (r && typeof r.then === 'function') {
            this.pending.add(r);
            r.finally(() => this.pending.delete(r));
          }
          return r;
        };
      const b: any = this.bot;
      const origOn = b.on.bind(b);
      b.on = (ev: string, cb: any) => origOn(ev, track(cb));
      const origOnText = b.onText.bind(b);
      b.onText = (re: RegExp, cb: any) => origOnText(re, track(cb));

      // Handle polling errors safely without crashing the backend
      this.bot.on('polling_error', (err: any) => {
        this.logger.warn(`Telegram polling warning: ${err?.message || err}`);
      });

      const webAppUrl =
        this.configService.get<string>('FRONTEND_URL') ||
        'https://fastpay.uz';

      this.bot.onText(/\/start/, async (msg) => {
        const chatId = msg.chat.id;
        const name = msg.from?.first_name || 'Foydalanuvchi';

        const text =
          `<b>Xush kelibsiz, ${this.escapeHtml(name)}!</b>\n\n` +
          `<blockquote>O'yin hisobingizni bir necha soniyada to'ldiring — PUBG UC, Mobile Legends, Standoff 2, Brawl Stars, Telegram Stars/Premium va Steam.\n\n` +
          `<b>Tez • Qulay • Xavfsiz</b>\n` +
          `Karta orqali to'lov, buyurtma tez bajariladi.</blockquote>\n` +
          `Boshlash uchun pastdagi tugmani bosing.`;

        // style: Telegram tugma ranglari (primary = ko'k, success = yashil); eski mijozlar e'tibor bermaydi
        const keyboard: any = {
          inline_keyboard: [
            [{ text: 'Xarid qilish', web_app: { url: webAppUrl }, style: 'primary' }],
            [
              { text: 'Kanalimiz', url: 'https://t.me/sofpin_news', style: 'success' },
              { text: 'Support', url: 'https://t.me/sofpin_support', style: 'success' },
            ],
          ],
        };

        const base = webAppUrl.replace(/\/+$/, '');
        try {
          await this.bot?.sendPhoto(chatId, `${base}/bot-banner.jpg`, {
            caption: text,
            parse_mode: 'HTML',
            reply_markup: keyboard,
          });
        } catch (e: any) {
          this.logger.warn(`/start banner yuborilmadi, matnga o'tildi: ${e?.message || e}`);
          await this.bot?.sendMessage(chatId, text, {
            parse_mode: 'HTML',
            reply_markup: keyboard,
          });
        }
      });

      this.bot.on('callback_query', async (query) => {
        const chatId = query.message?.chat.id;
        if (!chatId) return;

        // Admin: chekni to'g'ridan-to'g'ri Telegramdan tasdiqlash / rad etish
        const mTp = /^tp_(ok|no):([A-Za-z0-9_-]{8,40})$/.exec(query.data || '');
        if (mTp) {
          if (!isAdminTelegramId(query.from?.id)) {
            await this.bot?.answerCallbackQuery(query.id, { text: 'Ruxsat yo\'q', show_alert: true });
            return;
          }
          try {
            const h = this.topUpHandler;
            if (!h) throw new Error('Tizim tayyor emas, admin paneldan bajaring');
            const adminId = `tg:${query.from.id}`;
            if (mTp[1] === 'ok') await h.approve(mTp[2], adminId);
            else await h.reject(mTp[2], adminId, "To'lov topilmadi yoki chek noto'g'ri");
            await this.bot?.answerCallbackQuery(query.id, {
              text: mTp[1] === 'ok' ? 'Tasdiqlandi' : 'Rad etildi',
            });
            const mark = mTp[1] === 'ok' ? 'TASDIQLANDI' : 'RAD ETILDI';
            const old = (query.message as any)?.caption || '';
            await this.bot?.editMessageCaption(`${old}\n\n<b>${mark}</b> (${query.from.first_name || query.from.id})`, {
              chat_id: chatId,
              message_id: query.message!.message_id,
              parse_mode: 'HTML',
              reply_markup: { inline_keyboard: [] },
            });
          } catch (e: any) {
            await this.bot?.answerCallbackQuery(query.id, {
              text: String(e?.message || 'Xatolik').slice(0, 150),
              show_alert: true,
            });
          }
          return;
        }

        if (query.data === 'change_lang') {
          await this.bot?.sendMessage(chatId, 'Iltimos, muloqot tilini tanlang:\nВыберите язык:', {
            reply_markup: {
              inline_keyboard: [
                [
                  { text: 'O\'zbekcha', callback_data: 'lang_uz' },
                  { text: 'Русский', callback_data: 'lang_ru' },
                  { text: 'English', callback_data: 'lang_en' },
                ],
              ],
            },
          });
        } else if (query.data?.startsWith('lang_')) {
          const lang = query.data.replace('lang_', '').toUpperCase();
          await this.bot?.answerCallbackQuery(query.id, { text: `Til tanlandi: ${lang}` });
          await this.bot?.sendMessage(chatId, `Til o'zgartirildi: ${lang}. Mini Appdan foydalanishingiz mumkin.`);
        } else if (query.data === 'reviews') {
          await this.bot?.answerCallbackQuery(query.id);
          await this.bot?.sendMessage(chatId, 'Mijozlarimiz sharhlari kanalida: https://t.me/fastpay_reviews');
        }
      });

      // Verify token first before starting polling or setting menu button
      this.bot.getMe()
        .then(() => {
          if (this.isWebhookMode) {
            // Webhook rejimi: polling va menu button sozlamasi deploy paytida
            // bir marta qilinadi (DEPLOY_VERCEL.md ga qarang).
            this.logger.log('Telegram bot ready (webhook mode)');
            return;
          }
          this.bot!.startPolling();
          this.logger.log('Telegram bot started successfully (polling)');

          try {
            (this.bot as any).setChatMenuButton({
              menu_button: JSON.stringify({
                type: 'web_app',
                text: 'Xaridni boshlash',
                web_app: { url: webAppUrl },
              }),
            }).catch((err: any) => {
              this.logger.warn(`Could not set chat menu button: ${err?.message}`);
            });
          } catch (err) {
            this.logger.warn('Could not set chat menu button', err);
          }
        })
        .catch((err: any) => {
          this.logger.warn(`Bot token invalid or network error (${err?.message}). Running in mock/API mode.`);
          this.bot = null;
        });
    } catch (e) {
      this.logger.error('Failed to initialize Telegram Bot', e);
    }
  }

  async notifyAdmin(message: string) {
    const adminChatId = this.configService.get<string>('ADMIN_CHAT_ID');
    if (this.bot && adminChatId) {
      try {
        await this.bot.sendMessage(adminChatId, message, { parse_mode: 'HTML' });
      } catch (error) {
        this.logger.error('Failed to notify admin', error);
      }
    }
  }

  async sendTopUpRequestToAdmin(
    requestId: string,
    user: any,
    amount: number,
    method: string,
    fileBuffer: Buffer,
  ) {
    const adminIds = getAdminTelegramIds();
    if (!this.bot || adminIds.length === 0) return null;

    const formattedAmount = Number(amount).toLocaleString('ru-RU');
    const time = new Date().toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' });
    const who = user.username ? '@' + this.escapeHtml(user.username) : this.escapeHtml(user.firstName || "Noma'lum");

    const caption =
      `<b>Yangi to'lov cheki</b>\n` +
      `Foydalanuvchi: ${who} (ID: ${user.telegramId})\n` +
      `Summa: <b>${formattedAmount} so'm</b>\n` +
      `Usul: ${this.escapeHtml(method)}\n` +
      `Vaqt: ${time}\n\n` +
      `Chekni va summani tekshirib, qaror qiling.`;

    const reply_markup = {
      inline_keyboard: [
        [
          { text: 'Tasdiqlash', callback_data: `tp_ok:${requestId}` },
          { text: 'Rad etish', callback_data: `tp_no:${requestId}` },
        ],
      ],
    };

    let first: { messageId: number; fileId: string | null } | null = null;
    for (const id of adminIds) {
      try {
        const msg = await this.bot.sendPhoto(
          id,
          fileBuffer,
          { caption, parse_mode: 'HTML', reply_markup },
          { filename: 'receipt.jpg', contentType: 'image/jpeg' },
        );
        if (!first) {
          first = {
            messageId: msg.message_id,
            fileId: msg.photo ? msg.photo[msg.photo.length - 1].file_id : null,
          };
        }
      } catch (error) {
        this.logger.error(`Chek adminga (${id}) yuborilmadi`, error as any);
      }
    }
    return first;
  }

  async notifyUser(telegramId: string, message: string) {
    if (this.bot && telegramId) {
      try {
        await this.bot.sendMessage(telegramId, message, { parse_mode: 'HTML' });
      } catch (error) {
        this.logger.error(`Failed to notify user ${telegramId}`, error);
      }
    }
  }
}
