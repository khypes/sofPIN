import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { GamesService } from './games.service';
import { getDynamicCatalog, getGameMeta, refreshCatalog } from '../orders/catalog';

@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Get('catalog')
  async getFullCatalog() {
    await refreshCatalog();
    return getDynamicCatalog();
  }

  // Admin yuklagan muqova rasmlari va o'chirilgan kataloglar ro'yxati
  @Get('meta')
  async getMeta() {
    await refreshCatalog();
    return getGameMeta();
  }

  @Get(':id')
  async getGame(@Param('id') id: string) {
    return this.gamesService.getGame(id);
  }

  @Post('validate-player')
  async validatePlayer(
    @Body('gameId') gameId: string,
    @Body('playerId') playerId: string,
    @Body('serverId') serverId?: string,
  ) {
    return this.gamesService.validatePlayerId(gameId, playerId, serverId);
  }

  @Get('telegram/calculate-stars')
  calculateStars(@Query('count') count: string) {
    return this.gamesService.calculateStarsPrice(parseInt(count, 10) || 50);
  }
}
