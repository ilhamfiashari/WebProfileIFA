-- AlterTable
ALTER TABLE "QualityChatSetting" ADD COLUMN "maxOutputTokens" INTEGER;
ALTER TABLE "QualityChatSetting" ADD COLUMN "temperature" REAL;
ALTER TABLE "QualityChatSetting" ADD COLUMN "topP" REAL;
