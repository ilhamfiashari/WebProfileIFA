ALTER TABLE "PlagiarismCheckRequest" ADD COLUMN "similarityPercent" INTEGER;
ALTER TABLE "PlagiarismCheckRequest" ADD COLUMN "certificateSnapshot" TEXT;
ALTER TABLE "PlagiarismCheckRequest" ADD COLUMN "verificationCodeHash" TEXT;
ALTER TABLE "PlagiarismCheckRequest" ADD COLUMN "verificationCodeCipher" TEXT;
ALTER TABLE "PlagiarismCheckRequest" ADD COLUMN "certificateIssuedAt" DATETIME;
ALTER TABLE "PlagiarismCheckRequest" ADD COLUMN "certificateIssuedBy" TEXT;

CREATE UNIQUE INDEX "PlagiarismCheckRequest_verificationCodeHash_key"
  ON "PlagiarismCheckRequest"("verificationCodeHash");
