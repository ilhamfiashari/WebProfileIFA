import { setDefaultResultOrder } from 'dns';
import { setDefaultAutoSelectFamily } from 'net';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';

// The production host advertises IPv6 addresses for external APIs (e.g.
// Google's JWKS endpoint) but has no working IPv6 route. Node's Happy
// Eyeballs (autoSelectFamily) races the IPv4 and IPv6 connection attempts in
// parallel, and on this host that race makes the IPv4 attempt itself time
// out instead of failing fast and falling back. Force IPv4-only outbound
// connections for this process rather than racing a family with no route.
//
// Scoped to production only: some local dev machines have the opposite
// problem (IPv4 to Google broken, IPv6 fine), so forcing IPv4 there breaks
// admin Google login instead of fixing it. Node's default Happy-Eyeballs
// racing handles both cases correctly outside of this one known-bad host.
if (process.env.NODE_ENV === 'production') {
  setDefaultResultOrder('ipv4first');
  setDefaultAutoSelectFamily(false);
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Behind a reverse proxy (e.g. Nginx on the VPS), trust the first hop's
  // X-Forwarded-For so rate limiting and logging see the real client IP
  // instead of the proxy's.
  app.set('trust proxy', 1);
  app.use(helmet());
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3001',
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.setGlobalPrefix('api');
  await app.listen(process.env.PORT ?? 3000, process.env.HOST ?? '127.0.0.1');
}
void bootstrap();
