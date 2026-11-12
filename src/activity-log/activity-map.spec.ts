import { describeAdminRequest, describeSecurityEvent } from './activity-map';

describe('describeAdminRequest', () => {
  it('names the record and what happened to it', () => {
    expect(describeAdminRequest('DELETE', '/api/comments/abc123')).toEqual({
      category: 'content',
      action: 'comment.deleted',
      targetType: 'comment',
      targetId: 'abc123',
      success: true,
    });
    expect(describeAdminRequest('POST', '/api/posts')).toMatchObject({
      action: 'post.created',
      targetId: null,
    });
    expect(
      describeAdminRequest('PATCH', '/api/courses/course-os'),
    ).toMatchObject({
      category: 'academic',
      action: 'course.updated',
      targetId: 'course-os',
    });
  });

  it('reads action words in the path as the verb', () => {
    expect(
      describeAdminRequest('POST', '/api/thesis-students/requests/r1/approve'),
    ).toMatchObject({ action: 'thesisStudent.approved', targetId: 'r1' });
    expect(
      describeAdminRequest(
        'POST',
        '/api/thesis-students/bookings/b1/late-fill',
      ),
    ).toMatchObject({ action: 'thesisStudent.lateFillGranted' });
    expect(
      describeAdminRequest(
        'PATCH',
        '/api/schedule-activities/a1/bookings/b1/restore',
      ),
    ).toMatchObject({ action: expect.stringContaining('restored') });
    expect(
      describeAdminRequest('POST', '/api/thesis-students/s1/bimbingan-unblock'),
    ).toMatchObject({ action: 'thesisStudent.bimbinganUnblocked' });
    expect(
      describeAdminRequest(
        'POST',
        '/api/thesis-students/progress/p1/reopen-edit',
      ),
    ).toMatchObject({
      action: 'thesisStudent.editReopened',
      targetId: 'p1',
    });
    expect(
      describeAdminRequest('POST', '/api/schedule-activities/manual-sessions'),
    ).toMatchObject({
      action: 'schedule.manualSessionCreated',
      targetId: null,
    });
    expect(
      describeAdminRequest('POST', '/api/announcements/a1/retry'),
    ).toMatchObject({ action: 'announcement.retried', targetId: 'a1' });
  });

  it('names a student switching the seat mode of their own booking', () => {
    expect(
      describeAdminRequest(
        'PATCH',
        '/api/schedule-activities/self-booking/b1/seat-mode',
      ),
    ).toEqual({
      category: 'academic',
      action: 'schedule.seatModeSwitched',
      targetType: 'schedule',
      targetId: 'b1',
      success: true,
    });
  });

  it('points at the record, not the route prefix', () => {
    expect(
      describeAdminRequest(
        'PUT',
        '/api/translations/admin/education/rec1?locale=en',
      ),
    ).toMatchObject({ action: 'translation.updated', targetId: 'rec1' });
  });

  it('files site settings and SEO under settings', () => {
    expect(
      describeAdminRequest('PATCH', '/api/site-settings/menu-visibility'),
    ).toMatchObject({ category: 'settings', action: 'settings.updated' });
  });

  it('records a page themes change as a settings update of that setting', () => {
    expect(
      describeAdminRequest('PATCH', '/api/site-settings/page-themes'),
    ).toMatchObject({
      category: 'settings',
      action: 'settings.updated',
      targetType: 'settings',
      targetId: 'page-themes',
    });
  });

  it('ignores reads and paths that are not tracked', () => {
    expect(describeAdminRequest('GET', '/api/posts')).toBeNull();
    expect(describeAdminRequest('POST', '/api/auth/login')).toBeNull();
    expect(
      describeAdminRequest('POST', '/api/user-account/sessions'),
    ).toBeNull();
    expect(describeAdminRequest('POST', '/api/visitors/track')).toBeNull();
  });

  it('never stores query strings or overlong ids', () => {
    const result = describeAdminRequest(
      'DELETE',
      `/api/posts/${'x'.repeat(500)}?force=1`,
    );
    expect(result?.targetId).toHaveLength(100);
  });

  it('survives a malformed escape sequence', () => {
    expect(describeAdminRequest('DELETE', '/api/posts/%E0%A4%A')).toMatchObject(
      {
        action: 'post.deleted',
      },
    );
  });
});

describe('describeSecurityEvent', () => {
  it('sends logins to auth and the rest to security', () => {
    expect(describeSecurityEvent('login_success')).toMatchObject({
      category: 'auth',
      action: 'auth.login_success',
      success: true,
    });
    expect(describeSecurityEvent('login_failed')).toMatchObject({
      category: 'auth',
      action: 'auth.login_failed',
      success: false,
    });
    expect(describeSecurityEvent('passkey_added')).toMatchObject({
      category: 'security',
      action: 'security.passkey_added',
    });
    expect(describeSecurityEvent('mfa_failed').success).toBe(false);
  });
});
