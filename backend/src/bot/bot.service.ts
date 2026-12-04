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

  /** AdminService ro'yxatdan o'tkazadi (aylanma import bo'lmasligi uchun) */
  topUpHandler: {
    approve: (id: string, adminId: string) => Promise<unknown>;
    reject: (id: string, adminId: string, reason?: string) => Promise<unknown>;
  } | null = null;

  private escapeHtml(v: string): string {
    return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /** Telegram webhook'dan kelgan update'ni qayta ishlaydi va handlerlar tugashini kutadi */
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

      // FRONTEND_URL vergul bilan bir nechta bo'lishi mumkin (CORS) — birinchisi Mini App manzili
      const webAppUrl = (
        (this.configService.get<string>('FRONTEND_URL') || '').split(',')[0].trim() ||
        'https://sof-pin.vercel.app'
      );

      const channelUrl = this.configService.get<string>('BOT_CHANNEL_URL') || 'https://t.me/sofpin_news';
      const supportUrl = this.configService.get<string>('BOT_SUPPORT_URL') || 'https://t.me/sofpin_support';
      const base = webAppUrl.replace(/\/+$/, '');

      // style: Telegram tugma ranglari (primary = ko'k, success = yashil); eski mijozlar e'tibor bermaydi
      const buildKeyboard = (): any => {
        const rows: any[] = [[{ text: 'Xarid qilish', web_app: { url: webAppUrl }, style: 'primary' }]];
        const links: any[] = [];
        if (channelUrl) links.push({ text: 'Kanalimiz', url: channelUrl, style: 'success' });
        if (supportUrl) links.push({ text: 'Support', url: supportUrl, style: 'success' });
        if (links.length) rows.push(links);
        return { inline_keyboard: rows };
      };

      // Faqat shaxsiy chatda: /start, /start@bot, /start payload
      this.bot.onText(/^\/start(?:@\w+)?(?:\s|$)/, async (msg) => {
        if (msg.chat.type !== 'private') return;
        const chatId = msg.chat.id;
        const name = msg.from?.first_name || 'Foydalanuvchi';

        const text =
          `⚡️ <b>Xush kelibsiz, ${this.escapeHtml(name)}</b>\n\n` +
          `Bu <b>sofPIN</b> — o'yin valyutalari va raqamli tovarlarni eng tez va xavfsiz xarid qilish platformasi.\n\n` +
          `⚡️ <b>Qulay va silliq interfeys</b>\n` +
          `⚡️ <b>Xavfsiz to'lov tizimi</b>\n` +
          `⚡️ <b>Tezkor avtomatlashtirilgan yetkazish</b>\n\n` +
          `Pastdagi tugmani bosing va hoziroq boshlang!`;

        const keyboard = buildKeyboard();
        const banner = `${base}/start-banner-v3.jpg`;
        try {
          // Rasm tepada (qirqilmasdan, havola ko'rinishida), matn pastida, tugmalar ostida
          await this.bot?.sendMessage(chatId, text, {
            parse_mode: 'HTML',
            reply_markup: keyboard,
            // kutubxona ichki obyektlarni o'zi JSON qilmaydi, shuning uchun qo'lda
            link_preview_options: JSON.stringify({ url: banner, prefer_large_media: true, show_above_text: true }),
          } as any);
        } catch (e: any) {
          this.logger.warn(`/start banner (preview) yuborilmadi, rasmga o'tildi: ${e?.message || e}`);
          try {
            await this.bot?.sendPhoto(chatId, banner, { caption: text, parse_mode: 'HTML', reply_markup: keyboard });
          } catch (e2: any) {
            this.logger.warn(`/start banner yuborilmadi, matnga o'tildi: ${e2?.message || e2}`);
            await this.bot?.sendMessage(chatId, text, { parse_mode: 'HTML', reply_markup: keyboard });
          }
        }
      });

      // Boshqa har qanday xabarga yo'l-yo'riq (shaxsiy chatda, buyruq bo'lmasa ham)
      this.bot.on('message', async (msg) => {
        if (msg.chat.type !== 'private') return;
        if (/^\/start(?:@\w+)?(?:\s|$)/.test(msg.text || '')) return;
        await this.bot
          ?.sendMessage(
            msg.chat.id,
            "Xarid qilish uchun pastdagi tugma orqali sofPIN ilovasini oching.\nSavollar bo'lsa, qo'llab-quvvatlashga yozing.",
            { reply_markup: buildKeyboard() },
          )
          .catch((e: any) => this.logger.warn(`Javob yuborilmadi: ${e?.message}`));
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
            const old = this.escapeHtml((query.message as any)?.caption || '');
            // Xabarni yangilash xato bersa ham, qaror allaqachon bajarilgan
            await this.bot
              ?.editMessageCaption(`${old}\n\n<b>${mark}</b> (${this.escapeHtml(String(query.from.first_name || query.from.id))})`, {
                chat_id: chatId,
                message_id: query.message!.message_id,
                parse_mode: 'HTML',
                reply_markup: { inline_keyboard: [] },
              })
              .catch(() => undefined);
          } catch (e: any) {
            await this.bot?.answerCallbackQuery(query.id, {
              text: String(e?.message || 'Xatolik').slice(0, 150),
              show_alert: true,
            });
          }
          return;
        }

        // Noma'lum callback: yuklanish belgisini to'xtatish
        await this.bot?.answerCallbackQuery(query.id).catch(() => undefined);
      });

      // Verify token first before starting polling or setting menu button
      this.bot.getMe()
        .then(() => {
          // Menu tugmasi matni kod bilan boshqariladi (BotFather'dagi eski matn ustidan yoziladi)
          const menuText = this.configService.get<string>('BOT_MENU_TEXT') || 'Ochish';
          (this.bot as any)
            .setChatMenuButton({
              menu_button: JSON.stringify({
                type: 'web_app',
                text: menuText,
                web_app: { url: webAppUrl },
              }),
            })
            .catch((err: any) => {
              this.logger.warn(`Could not set chat menu button: ${err?.message}`);
            });

          if (this.isWebhookMode) {
            this.logger.log('Telegram bot ready (webhook mode)');
            return;
          }
          this.bot!.startPolling();
          this.logger.log('Telegram bot started successfully (polling)');
        })
        .catch((err: any) => {
          this.logger.error(`Bot getMe xatosi (${err?.message}). Token yoki tarmoqni tekshiring.`);
        });
    } catch (e) {
      this.logger.error('Failed to initialize Telegram Bot', e);
    }
  }

  async notifyAdmin(message: string) {
    if (!this.bot) return;
    for (const id of getAdminTelegramIds()) {
      try {
        await this.bot.sendMessage(id, message, { parse_mode: 'HTML' });
      } catch (error) {
        this.logger.error(`Adminga (${id}) xabar yuborilmadi`, error as any);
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

  /** Foydalanuvchiga xabar. `button` berilsa, ilovani ochuvchi tugma qo'shiladi. Xato asosiy jarayonni to'xtatmaydi. */
  async notifyUser(telegramId: string, message: string, button?: { text: string; path?: string }) {
    if (this.bot && telegramId) {
      try {
        const base = (process.env.FRONTEND_URL || '').split(',')[0].trim().replace(/\/$/, '');
        const reply_markup =
          button && base
            ? { inline_keyboard: [[{ text: button.text, web_app: { url: base + (button.path || '') } }]] }
            : undefined;
        await this.bot.sendMessage(telegramId, message, { parse_mode: 'HTML', reply_markup });
      } catch (error) {
        this.logger.error(`Failed to notify user ${telegramId}`, error);
      }
    }
  }
}
