import { of } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { ActivityLogInterceptor } from './activity-log.interceptor';

function run(request: Record<string, unknown>) {
  const log = { record: jest.fn() };
  const interceptor = new ActivityLogInterceptor(log as never);
  const context = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  const next: CallHandler = { handle: () => of('result') };
  return new Promise((resolve) => {
    interceptor.intercept(context, next).subscribe({
      complete: () => resolve(log.record.mock.calls),
    });
  });
}

describe('ActivityLogInterceptor', () => {
  it('logs the admin principal, as before', async () => {
    const calls = await run({
      method: 'DELETE',
      originalUrl: '/api/comments/abc123',
      user: { username: 'admin' },
      headers: {},
    });
    expect(calls).toEqual([
      [
        expect.objectContaining({
          actor: 'admin',
          action: 'comment.deleted',
        }),
      ],
    ]);
  });

  it("also logs a verified visitor's own self-service action", async () => {
    const calls = await run({
      method: 'POST',
      originalUrl: '/api/comments',
      serviceUser: { email: 'siswa@student.itera.ac.id' },
      headers: {},
    });
    expect(calls).toEqual([
      [
        expect.objectContaining({
          actor: 'siswa@student.itera.ac.id',
          action: 'comment.created',
        }),
      ],
    ]);
  });

  it('logs nothing for an unauthenticated request', async () => {
    const calls = await run({
      method: 'POST',
      originalUrl: '/api/contact',
      headers: {},
    });
    expect(calls).toEqual([]);
  });

  it('logs nothing for a path describeAdminRequest does not know', async () => {
    const calls = await run({
      method: 'GET',
      originalUrl: '/api/comments',
      user: { username: 'admin' },
      headers: {},
    });
    expect(calls).toEqual([]);
  });
});
