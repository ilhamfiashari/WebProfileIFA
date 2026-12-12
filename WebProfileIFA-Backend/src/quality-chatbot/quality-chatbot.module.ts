import { Module } from '@nestjs/common';
import { QualityChatbotController } from './quality-chatbot.controller';
import { QualityChatService } from './quality-chat.service';
import { QualityChatSettingsService } from './quality-chat-settings.service';
import { QualityDocumentService } from './quality-document.service';
import { QualityIndexService } from './quality-index.service';

@Module({
  controllers: [QualityChatbotController],
  providers: [
    QualityDocumentService,
    QualityChatSettingsService,
    QualityChatService,
    QualityIndexService,
  ],
})
export class QualityChatbotModule {}
