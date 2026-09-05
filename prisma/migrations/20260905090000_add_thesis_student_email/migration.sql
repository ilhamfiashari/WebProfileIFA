ALTER TABLE "ThesisStudent" ADD COLUMN "email" TEXT;

CREATE UNIQUE INDEX "ThesisStudent_email_key"
ON "ThesisStudent"("email");
