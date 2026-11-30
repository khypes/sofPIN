import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { SettingsService } from './settings.service';

@Controller('media')
export class MediaController {
  constructor(private readonly settings: SettingsService) {}

  // Ommaviy: katalog rasmlari. ID tarkib xeshi, shuning uchun o'zgarmas (immutable) keshlanadi.
  @Get(':id')
  async get(@Param('id') id: string, @Res() res: any) {
    const img = await this.settings.getImage(id);
    if (!img) throw new NotFoundException();
    res.setHeader('Content-Type', img.mime);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(img.data);
  }
}
