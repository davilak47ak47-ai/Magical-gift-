import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultGiftState, isStoreMeaningfullyEdited } from './giftLogic';
import { normalizeProjectOwnerUid } from './projectsDb';
import { sanitizeDocId, sanitizeWorkspaceForCloud } from './userWorkspaceSync';
import type { LocalGiftProject } from '../types/gift';

test('isStoreMeaningfullyEdited returns false for untouched default blank state', () => {
  const fresh = createDefaultGiftState();
  assert.equal(isStoreMeaningfullyEdited(fresh), false);
});

test('isStoreMeaningfullyEdited detects recipient/title/content edits cleanly', () => {
  const editedTitle = createDefaultGiftState();
  editedTitle.welcome.title = 'Happy Birthday Sarah';
  assert.equal(isStoreMeaningfullyEdited(editedTitle), true);

  const editedMsg = createDefaultGiftState();
  editedMsg.messages.push({
    id: 'm1',
    title: 'Note',
    body: 'Wishing you joy',
    createdAt: new Date().toISOString(),
  });
  assert.equal(isStoreMeaningfullyEdited(editedMsg), true);

  const editedGift = createDefaultGiftState();
  editedGift.gifts[0].message = 'Inside surprise';
  assert.equal(isStoreMeaningfullyEdited(editedGift), true);
});

test('normalizeProjectOwnerUid enforces strict guest fallback and never mixes UIDs', () => {
  assert.equal(normalizeProjectOwnerUid(undefined), 'guest');
  assert.equal(normalizeProjectOwnerUid(null), 'guest');
  assert.equal(normalizeProjectOwnerUid('   '), 'guest');
  assert.equal(normalizeProjectOwnerUid('uid_user_a'), 'uid_user_a');
  assert.notEqual(
    normalizeProjectOwnerUid('uid_user_a'),
    normalizeProjectOwnerUid('uid_user_b'),
  );
});

test('per-UID project filtering isolates User A, User B, and Guest projects plus archives', () => {
  const baseStore = createDefaultGiftState();
  const projects: LocalGiftProject[] = [
    {
      id: 'p1',
      ownerUid: 'uid_alice',
      name: 'Alice Gift',
      status: 'draft',
      archived: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      store: baseStore,
    },
    {
      id: 'p2',
      ownerUid: 'uid_alice',
      name: 'Alice Archived',
      status: 'draft',
      archived: true,
      archivedAt: '2026-01-03T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-03T00:00:00.000Z',
      store: baseStore,
    },
    {
      id: 'p3',
      ownerUid: 'uid_bob',
      name: 'Bob Private Gift',
      status: 'published',
      archived: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-04T00:00:00.000Z',
      store: baseStore,
    },
  ];

  const filterForUser = (uid: string | null, archivedOnly: boolean) => {
    const scope = normalizeProjectOwnerUid(uid);
    return projects.filter(
      (p) => normalizeProjectOwnerUid(p.ownerUid) === scope && Boolean(p.archived) === archivedOnly,
    );
  };

  assert.deepEqual(
    filterForUser('uid_alice', false).map((p) => p.id),
    ['p1'],
  );
  assert.deepEqual(
    filterForUser('uid_alice', true).map((p) => p.id),
    ['p2'],
  );
  assert.deepEqual(
    filterForUser('uid_bob', false).map((p) => p.id),
    ['p3'],
  );
  assert.deepEqual(filterForUser(null, false), []);
});

test('sanitizeWorkspaceForCloud strips oversized inline data URLs and preserves safe URLs', () => {
  const store = createDefaultGiftState();
  const hugeDataUrl = `data:image/png;base64,${'A'.repeat(25000)}`;
  store.photos.push({
    id: 'ph1',
    caption: 'Big local photo',
    imageUrl: hugeDataUrl,
    dateLabel: '2026-01-01',
  });
  store.photos.push({
    id: 'ph2',
    caption: 'Remote link photo',
    imageUrl: 'https://example.com/photo.jpg',
    dateLabel: '2026-01-01',
  });

  const safe = sanitizeWorkspaceForCloud(store) as {
    photos: Array<{ id: string; imageUrl: string }>;
  };
  assert.equal(safe.photos[0].imageUrl, '');
  assert.equal(safe.photos[1].imageUrl, 'https://example.com/photo.jpg');
  assert.equal(sanitizeDocId('uid/alice@example.com'), 'uid_alice_example_com');
});
