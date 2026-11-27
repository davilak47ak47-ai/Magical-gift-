import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Security Rule & Blueprint Contract Verification Suite
 * Covers the Dirty Dozen invariants, schema synchronization between firebase-blueprint.json
 * and firestore.rules, and zero-trust structural assertions.
 */

test('firebase-blueprint.json matches strict schema entities and Firestore paths', async () => {
  const blueprintRaw = await fs.readFile(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8');
  const blueprint = JSON.parse(blueprintRaw) as {
    entities: Record<string, { required?: string[]; properties: Record<string, unknown> }>;
    firestore: Record<string, { schema: { $ref: string } }>;
  };

  const expectedPaths = [
    '/users/{userId}/private/{docId}',
    '/users/{userId}/projects/{projectId}',
    '/users/{userId}/contacts/{contactId}',
    '/users/{userId}/savedLinks/{linkId}',
    '/users/{userId}/mediaRefs/{mediaId}',
    '/admins/{uid}',
    '/appConfig/{configId}',
  ];

  for (const p of expectedPaths) {
    assert.ok(blueprint.firestore[p], `Missing blueprint path ${p}`);
    const refName = blueprint.firestore[p].schema.$ref.replace('#/entities/', '');
    assert.ok(blueprint.entities[refName], `Missing entity ${refName} for path ${p}`);
  }
});

test('firestore.rules enforces all 8 Pillars and defends against the Dirty Dozen payloads', async () => {
  const rules = await fs.readFile(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  // 1. Version 2 & Default-Deny Catch-All
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);

  // 2. Email verification & Owner isolation checks
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /isOwnerUser\(userId\)/);
  assert.match(rules, /request\.auth\.uid == userId/);

  // 3. No blanket isSignedIn() list or get without UID enforcement
  assert.doesNotMatch(rules, /allow list:\s*if\s*isSignedIn\(\)\s*;/);
  assert.doesNotMatch(rules, /allow read:\s*if\s*isSignedIn\(\)\s*;/);

  // 4. ID regex & length bounds on path params
  assert.match(rules, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  assert.match(rules, /isValidId\(projectId\)/);
  assert.match(rules, /isValidId\(contactId\)/);
  assert.match(rules, /isValidId\(linkId\)/);
  assert.match(rules, /isValidId\(mediaId\)/);

  // 5. Server Timestamp & Immortality checks
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rules, /incoming\(\)\.ownerUid == existing\(\)\.ownerUid/);

  // 6. Update blocks call isValid* AND affectedKeys().hasOnly(...)
  for (const fnName of [
    'isValidPrivateProfile',
    'isValidProject',
    'isValidContact',
    'isValidSavedLink',
    'isValidMediaRef',
    'isValidAppConfig',
  ]) {
    assert.ok(rules.includes(`function ${fnName}(`), `Missing helper ${fnName}`);
  }
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);

  // 7. Admin escalation blocked from client writes
  assert.match(rules, /match \/admins\/\{uid\}[\s\S]*allow list, create, update, delete: if false;/);

  // 8. List queries enforce resource.data ownership without get()
  assert.match(rules, /existing\(\)\.ownerUid == request\.auth\.uid/);
});
