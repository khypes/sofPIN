import { Global, Module } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { MediaController } from './media.controller';

@Global()
@Module({
  controllers: [MediaController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
