import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  activateOrDisableUserTotp,
  adminUpdateUserAccess,
  authenticateUser,
  claimFirstRunOwner,
  computeTotpCode,
  confirmPasswordReset,
  createAuthSession,
  deleteUserAccountCompletely,
  deleteUserMediaFile,
  getUserStorageUsageBytes,
  isOwnerConfigured,
  listUserMediaFiles,
  readUserById,
  recordMediaOwnership,
  registerUserAccount,
  requestPasswordReset,
  resolveAuthSession,
  setupUserTotp,
  updateGlobalAppConfig,
  verifyUserEmailCode,
} from './accountStore.ts';
import {
  createStoredSurprise,
  readStoredSurprise,
  saveUploadedMediaBuffer,
  verifySurprisePasscode,
} from './surpriseStore.ts';

test('account lifecycle: scrypt auth, OTP verification, password reset, TOTP 2FA, owner claim, suspension & GDPR deletion', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-acc-test-'));
  try {
    assert.equal(await isOwnerConfigured(tempRoot), false);

    // First-run owner claim succeeds once and locks afterwards
    const owner = await claimFirstRunOwner({
      name: 'Ahmad Owner',
      email: 'owner@moja-test.example',
      password: 'OwnerStrongPassword!123',
      baseDir: tempRoot,
    });
    assert.equal(owner.role, 'owner');
    assert.equal(await isOwnerConfigured(tempRoot), true);

    await assert.rejects(() =>
      claimFirstRunOwner({
        name: 'Attacker',
        email: 'attacker@example.com',
        password: 'AnotherPassword123',
        baseDir: tempRoot,
      }),
    );

    // Register client account & verify email code
    const { user: clientA, verificationCode } = await registerUserAccount({
      name: 'Client Alice',
      email: 'alice@example.com',
      phone: '+15550101',
      password: 'AlicePassword!99',
      baseDir: tempRoot,
    });
    assert.equal(clientA.emailVerified, false);
    assert.equal(clientA.role, 'client');

    const verified = await verifyUserEmailCode(clientA.id, verificationCode, tempRoot);
    assert.equal(verified?.emailVerified, true);

    // Register second client account for cross-user isolation tests
    const { user: clientB } = await registerUserAccount({
      name: 'Client Bob',
      email: 'bob@example.com',
      password: 'BobPassword!99',
      baseDir: tempRoot,
    });

    // TOTP 2FA setup & login flow
    const totpSetup = await setupUserTotp(clientA.id, tempRoot);
    assert.ok(totpSetup && totpSetup.otpauthUri.startsWith('otpauth://totp/'));
    const validTotp = computeTotpCode(totpSetup.secret);
    const enabledRes = await activateOrDisableUserTotp(
      clientA.id,
      { enable: true, code: validTotp },
      tempRoot,
    );
    assert.equal(enabledRes.ok, true);

    const needs2fa = await authenticateUser({
      email: 'alice@example.com',
      password: 'AlicePassword!99',
      baseDir: tempRoot,
    });
    assert.equal(needs2fa.status, 'needs-2fa');

    const authOk = await authenticateUser({
      email: 'alice@example.com',
      password: 'AlicePassword!99',
      totpCode: computeTotpCode(totpSetup.secret),
      baseDir: tempRoot,
    });
    assert.equal(authOk.status, 'ok');

    // Password reset
    const resetReq = await requestPasswordReset('bob@example.com', tempRoot);
    assert.ok(resetReq?.resetCode);
    const resetDone = await confirmPasswordReset({
      email: 'bob@example.com',
      code: resetReq.resetCode,
      newPassword: 'BobNewPassword!2026',
      baseDir: tempRoot,
    });
    assert.equal(resetDone, true);

    const bobLoginOld = await authenticateUser({
      email: 'bob@example.com',
      password: 'BobPassword!99',
      baseDir: tempRoot,
    });
    assert.equal(bobLoginOld.status, 'invalid');

    const bobLoginNew = await authenticateUser({
      email: 'bob@example.com',
      password: 'BobNewPassword!2026',
      baseDir: tempRoot,
    });
    assert.equal(bobLoginNew.status, 'ok');

    // Media ownership & cross-user delete protection
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const savedImg = await saveUploadedMediaBuffer({
      baseDir: tempRoot,
      mimeType: 'image/png',
      buffer: validPng,
    });
    assert.ok(savedImg);
    await recordMediaOwnership(
      {
        ...savedImg,
        ownerUserId: clientA.id,
        createdAt: new Date().toISOString(),
      },
      tempRoot,
    );

    assert.equal(await getUserStorageUsageBytes(clientA.id, tempRoot), validPng.length);
    assert.equal((await listUserMediaFiles(clientB.id, tempRoot)).length, 0);
    assert.equal(
      await deleteUserMediaFile({
        ownerUserId: clientB.id,
        mediaId: savedImg.mediaId,
        baseDir: tempRoot,
      }),
      'forbidden',
    );

    // Surprise ownership + passcode hashing
    const surpriseA = await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'sid_alice',
      ownerUserId: clientA.id,
      passcode: 'secret42',
      rawSurprise: {
        welcome: { title: 'Protected Gift', subtitle: '', recipientName: 'Eva', creatorName: 'Alice' },
        privacy: { mode: 'passcode', passcodeHint: 'Our lucky number' },
      },
    });
    assert.equal(verifySurprisePasscode(surpriseA.record, 'wrong'), false);
    assert.equal(verifySurprisePasscode(surpriseA.record, 'secret42'), true);

    // Session + Admin suspension revokes sessions immediately
    const { token: aliceSession } = await createAuthSession(clientA.id, 'TestAgent', tempRoot);
    assert.ok(await resolveAuthSession(aliceSession, tempRoot));

    await adminUpdateUserAccess(clientA.id, { status: 'suspended', quotaMb: 300 }, tempRoot);
    assert.equal(await resolveAuthSession(aliceSession, tempRoot), null);

    // Global announcement & maintenance config
    const cfg = await updateGlobalAppConfig(
      { announcementBanner: 'Holiday Release Live!', maintenanceMode: false },
      tempRoot,
    );
    assert.equal(cfg.announcementBanner, 'Holiday Release Live!');

    // GDPR complete account deletion cleans up user, media, and owned surprises
    await deleteUserAccountCompletely(clientA.id, tempRoot);
    assert.equal(await readUserById(clientA.id, tempRoot), null);
    assert.equal(await readStoredSurprise(surpriseA.record.id, tempRoot), null);
    assert.equal(await getUserStorageUsageBytes(clientA.id, tempRoot), 0);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});
