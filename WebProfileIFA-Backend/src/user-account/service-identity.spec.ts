import { CallHandler, ExecutionContext } from '@nestjs/common';
import express from 'express';
import request from 'supertest';
import { of } from 'rxjs';
import { ServiceIdentityInterceptor } from './service-identity';

/** Runs the interceptor inside a real Express request, as Nest does. */
async function run(
  serviceEmail: string | undefined,
  url: string,
  body?: Record<string, unknown>,
) {
  const app = express();
  app.use(express.json());
  let seen: { query: unknown; body: unknown } | undefined;
  app.all('/probe', (req, res) => {
    (req as unknown as { serviceUser?: { email: string } }).serviceUser =
      serviceEmail ? { email: serviceEmail } : undefined;
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    const next = { handle: () => of(null) } as CallHandler;
    new ServiceIdentityInterceptor().intercept(context, next);
    seen = { query: req.query, body: req.body };
    res.json(seen);
  });
  const call = body ? request(app).post(url).send(body) : request(app).get(url);
  await call;
  return seen;
}

describe('ServiceIdentityInterceptor', () => {
  it('replaces a client-supplied email in the query with the token identity', async () => {
    const seen = await run(
      'me@student.itera.ac.id',
      '/probe?email=victim@x.id&page=2',
    );
    expect(seen?.query).toEqual({ email: 'me@student.itera.ac.id', page: '2' });
  });

  it('replaces email, viewerEmail and authorEmail in the body', async () => {
    const seen = await run('me@x.id', '/probe', {
      email: 'victim@x.id',
      authorEmail: 'victim@x.id',
      viewerEmail: 'victim@x.id',
      note: 'kept',
    });
    expect(seen?.body).toEqual({
      email: 'me@x.id',
      authorEmail: 'me@x.id',
      viewerEmail: 'me@x.id',
      note: 'kept',
    });
  });

  it('does not add identity fields a route never used', async () => {
    const seen = await run('me@x.id', '/probe', { note: 'x' });
    expect(seen?.body).toEqual({ note: 'x' });
  });

  it('drops identity fields for an anonymous reader', async () => {
    const seen = await run(undefined, '/probe?viewerEmail=victim@x.id&a=1');
    expect(seen?.query).toEqual({ a: '1' });
  });
});
