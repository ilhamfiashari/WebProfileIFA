import { Module } from '@nestjs/common';
import { PerwalianChatbotController } from './perwalian-chatbot.controller';
import { PerwalianChatService } from './perwalian-chat.service';
import { PerwalianChatSettingsService } from './perwalian-chat-settings.service';
import { PerwalianDocumentService } from './perwalian-document.service';
import { PerwalianEmbeddingService } from './perwalian-embedding.service';
import { PerwalianSearchService } from './perwalian-search.service';
import { GeminiProvider } from './llm/gemini.provider';
import { LlmProviderFactory } from './llm/llm-provider.factory';

@Module({
  controllers: [PerwalianChatbotController],
  providers: [
    PerwalianDocumentService,
    PerwalianSearchService,
    PerwalianChatSettingsService,
    PerwalianChatService,
    PerwalianEmbeddingService,
    GeminiProvider,
    LlmProviderFactory,
  ],
})
export class PerwalianChatbotModule {}
