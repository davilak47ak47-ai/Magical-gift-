import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  addCreatorReplyToResponse,
  createStoredResponse,
  createStoredSurprise,
  deleteStoredSurprise,
  ensureDataDirectories,
  getDataDirectories,
  listSurprisesByCreatorSession,
  markSurpriseResponsesRead,
  readResponderOwnResponses,
  readStoredResponsesForCreator,
  readStoredSurprise,
  readStoredSurpriseByIdOrSlug,
  resolveSafeChildPath,
  saveUploadedMediaBuffer,
  toPublicSurprisePayload,
  updateStoredResponse,
  updateStoredSurprise,
  verifySurpriseOwnership,
} from './surpriseStore.ts';

test('createStoredSurprise isolates owners, hashes tokens, and never leaks secrets in public payload', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-store-test-'));
  try {
    const aliceCreated = await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'alice_session_secret_001',
      rawSurprise: {
        theme: 'celestial-dreams',
        welcome: {
          title: 'Starry Night Surprise',
          subtitle: 'Made for you',
          recipientName: 'Elena',
          creatorName: 'Sam',
        },
        personalNotes: [
          {
            id: 'poem_1',
            title: 'Moonlit Verse',
            body: 'Silver moon\nQuiet tune',
            designStyle: 'lavender',
            entryType: 'poetry',
            updatedAt: 'Nov 2026',
          },
        ],
        stickers: ['💖', '🌸'],
        sound: { backgroundPlaying: true, customAmbientUrl: 'javascript:alert(1)' },
      },
    });

    await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'bob_session_secret_002',
      rawSurprise: {
        welcome: { title: 'Bob Keepsake', subtitle: '', recipientName: 'Max', creatorName: 'Bob' },
      },
    });

    const loaded = await readStoredSurprise(aliceCreated.record.id, tempRoot);
    assert.ok(loaded);
    assert.equal(loaded.surprise.welcome.recipientName, 'Elena');
    assert.equal(loaded.surprise.personalNotes[0].entryType, 'poetry');
    assert.deepEqual(loaded.surprise.stickers, ['💖', '🌸']);
    assert.equal(loaded.surprise.sound.backgroundPlaying, false);
    assert.equal(loaded.surprise.sound.customAmbientUrl, '');

    const publicPayload = toPublicSurprisePayload(loaded) as unknown as Record<string, unknown>;
    assert.equal('editTokenHash' in publicPayload, false);
    assert.equal('authorizedSessionHashes' in publicPayload, false);

    // Ownership checks
    assert.equal(
      verifySurpriseOwnership(loaded, { creatorSessionId: 'alice_session_secret_001' }).authorized,
      true,
    );
    assert.equal(
      verifySurpriseOwnership(loaded, { editToken: aliceCreated.editToken }).authorized,
      true,
    );
    assert.equal(
      verifySurpriseOwnership(loaded, { creatorSessionId: 'bob_session_secret_002' }).authorized,
      false,
    );
    assert.equal(
      verifySurpriseOwnership(loaded, { editToken: 'wrong-token' }).authorized,
      false,
    );

    // User data listing isolation
    const aliceList = await listSurprisesByCreatorSession('alice_session_secret_001', tempRoot);
    assert.equal(aliceList.length, 1);
    assert.equal(aliceList[0].id, aliceCreated.record.id);

    const bobList = await listSurprisesByCreatorSession('bob_session_secret_002', tempRoot);
    assert.equal(bobList.length, 1);
    assert.equal(bobList[0].title, 'Bob Keepsake');

    // Update & delete
    const updated = await updateStoredSurprise({
      id: aliceCreated.record.id,
      baseDir: tempRoot,
      rawSurprise: {
        ...loaded.surprise,
        welcome: { ...loaded.surprise.welcome, title: 'Updated Title' },
      },
    });
    assert.equal(updated?.surprise.welcome.title, 'Updated Title');

    const deleted = await deleteStoredSurprise(aliceCreated.record.id, tempRoot);
    assert.equal(deleted, true);
    assert.equal(await readStoredSurprise(aliceCreated.record.id, tempRoot), null);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('two-way responses enforce ownership, support optional honest ratings 1-5, and allow creator replies', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-response-test-'));
  try {
    const surpriseA = await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'creator_a_sid_001',
      rawSurprise: {
        welcome: { title: 'Gift A', subtitle: '', recipientName: 'Elena', creatorName: 'Sam' },
      },
    });
    const surpriseB = await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'creator_b_sid_002',
      rawSurprise: {
        welcome: { title: 'Gift B', subtitle: '', recipientName: 'Alex', creatorName: 'Jamie' },
      },
    });

    // Recipient submits honest 2-star response with stickers, poetry, gift, and server media URL
    const createdResp = await createStoredResponse({
      baseDir: tempRoot,
      surpriseId: surpriseA.record.id,
      responderSessionId: 'responder_elena_sid',
      rawResponse: {
        responderName: 'Elena',
        rating: 2,
        reviewMessage: 'Honest feedback: loved the poetry, audio could be louder.',
        thankYouMessage: 'Thank you for crafting this!',
        stickers: ['💖', '🌸'],
        poetryOrJokes: [{ id: 'pj1', type: 'poetry', title: 'Reply Verse', body: 'Lines back to you' }],
        digitalGift: { id: 'gift_bouquet', label: 'Eternal Rose Bouquet', emoji: '💐', message: 'For you!' },
        tracks: [{ id: 'trk_r1', title: 'Reply Song', artist: 'Elena', audioUrl: '/api/media/med_abc12345.mp3', sourceType: 'local' }],
      },
    });

    assert.equal(createdResp.record.rating, 2);
    assert.equal(createdResp.record.readByCreator, false);

    // Creator summary reflects 1 unread response ONLY on surprise A, not B
    const creatorASummaries = await listSurprisesByCreatorSession('creator_a_sid_001', tempRoot);
    assert.equal(creatorASummaries[0].responseCount, 1);
    assert.equal(creatorASummaries[0].unreadResponseCount, 1);
    const creatorBSummaries = await listSurprisesByCreatorSession('creator_b_sid_002', tempRoot);
    assert.equal(creatorBSummaries[0].responseCount, 0);

    // Responder sees ONLY their own response; unrelated user sees []
    const elenaOwn = await readResponderOwnResponses(
      surpriseA.record.id,
      { responderSessionId: 'responder_elena_sid' },
      tempRoot,
    );
    assert.equal(elenaOwn.length, 1);
    assert.equal(elenaOwn[0].rating, 2);

    const strangerOwn = await readResponderOwnResponses(
      surpriseA.record.id,
      { responderSessionId: 'stranger_sid_999' },
      tempRoot,
    );
    assert.equal(strangerOwn.length, 0);

    // Unrelated user CANNOT edit Elena's response
    const forbiddenEdit = await updateStoredResponse({
      baseDir: tempRoot,
      surpriseId: surpriseA.record.id,
      responseId: createdResp.record.id,
      rawResponse: { reviewMessage: 'Hacked!' },
      auth: { responderSessionId: 'stranger_sid_999', responseEditToken: 'bad-token' },
    });
    assert.equal(forbiddenEdit.status, 'forbidden');

    // Elena CAN edit her own response using her responseEditToken (even without cookie)
    const allowedEdit = await updateStoredResponse({
      baseDir: tempRoot,
      surpriseId: surpriseA.record.id,
      responseId: createdResp.record.id,
      rawResponse: {
        responderName: 'Elena',
        rating: 4,
        reviewMessage: 'Updated honest review after replaying the music!',
        thankYouMessage: 'Warm thanks!',
        stickers: ['💖'],
      },
      auth: { responseEditToken: createdResp.responseEditToken },
    });
    assert.equal(allowedEdit.status, 'updated');
    if (allowedEdit.status === 'updated') {
      assert.equal(allowedEdit.record.rating, 4);
    }

    // Creator inbox reads responses and sends a reply
    const inbox = await readStoredResponsesForCreator(surpriseA.record.id, tempRoot);
    assert.equal(inbox.length, 1);
    assert.equal(inbox[0].reviewMessage, 'Updated honest review after replaying the music!');

    const replied = await addCreatorReplyToResponse({
      baseDir: tempRoot,
      surpriseId: surpriseA.record.id,
      responseId: createdResp.record.id,
      message: 'So glad you enjoyed it, Elena!',
    });
    assert.ok(replied?.creatorReply);
    assert.equal(replied?.readByCreator, true);

    await markSurpriseResponsesRead(surpriseA.record.id, tempRoot);
    const updatedSummaries = await listSurprisesByCreatorSession('creator_a_sid_001', tempRoot);
    assert.equal(updatedSummaries[0].unreadResponseCount, 0);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('media upload rejects unsafe MIME types, rejects spoofed magic bytes, and confines file paths', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-media-test-'));
  try {
    const svgAttempt = await saveUploadedMediaBuffer({
      baseDir: tempRoot,
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg></svg>'),
    });
    assert.equal(svgAttempt, null);

    const spoofedMp4 = await saveUploadedMediaBuffer({
      baseDir: tempRoot,
      mimeType: 'video/mp4',
      buffer: Buffer.from('fake-mp4-bytes'),
    });
    assert.equal(spoofedMp4, null);

    const validMp4Header = Buffer.concat([Buffer.from([0x00, 0x00, 0x00, 0x18]), Buffer.from('ftypmp42')]);
    const mp4Saved = await saveUploadedMediaBuffer({
      baseDir: tempRoot,
      mimeType: 'video/mp4',
      buffer: validMp4Header,
    });
    assert.ok(mp4Saved);
    assert.ok(mp4Saved.mediaUrl.startsWith('/api/media/med_'));
    assert.ok(mp4Saved.mediaUrl.endsWith('.mp4'));

    assert.equal(resolveSafeChildPath(tempRoot, '../secret.json'), null);
    assert.equal(resolveSafeChildPath(tempRoot, 'subdir/file.mp4'), null);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('server store preserves YouTube tracks, background autoplay metadata, closingMessage, and stepOrder', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-steps-test-'));
  try {
    const created = await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'steps_creator_sid',
      rawSurprise: {
        welcome: { title: 'Stepped Gift', subtitle: 'Ordered carefully', recipientName: 'Nora', creatorName: 'Ali' },
        tracks: [
          {
            id: 'trk_yt_1',
            title: 'Piano Song',
            artist: 'YT Artist',
            audioUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            sourceType: 'youtube',
            createdAt: '2026-11-22',
          },
        ],
        sound: {
          autoPlayEnabled: true,
          backgroundTrackId: 'trk_yt_1',
          backgroundTrackTitle: 'Piano Song',
          customAmbientUrl: '/api/media/med_bg123456.mp3',
        },
        finalSurprise: {
          headline: 'Finale',
          message: 'Surprise!',
          closingMessage: 'Thank you for opening this.',
          allowReplay: false,
        },
        stepOrder: [
          { id: 'track:trk_yt_1', kind: 'track', targetId: 'trk_yt_1', enabled: true },
        ],
      },
    });

    const loaded = await readStoredSurprise(created.record.id, tempRoot);
    assert.ok(loaded);
    assert.equal(loaded.surprise.tracks[0].sourceType, 'youtube');
    assert.ok(loaded.surprise.tracks[0].embedUrl?.includes('youtube.com/embed/dQw4w9WgXcQ'));
    assert.equal(loaded.surprise.sound.autoPlayEnabled, true);
    assert.equal(loaded.surprise.sound.backgroundTrackTitle, 'Piano Song');
    assert.equal(loaded.surprise.finalSurprise.closingMessage, 'Thank you for opening this.');
    assert.equal(loaded.surprise.finalSurprise.allowReplay, false);
    assert.equal(loaded.surprise.stepOrder?.length, 1);
    assert.equal(loaded.surprise.stepOrder?.[0].targetId, 'trk_yt_1');
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('readable /g/<slug> allocation handles duplicates cleanly, supports lookup by slug or ID, and persists customSections & metadata', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-slug-custom-test-'));
  try {
    const first = await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'slug_creator_sid',
      rawSurprise: {
        welcome: {
          title: 'Birthday Wishes for Naeem',
          subtitle: 'May every year shine bright',
          recipientName: 'Naeem',
          creatorName: 'Ahmad',
          purpose: 'Happy Birthday',
          coverImageUrl: 'https://example.com/cover.jpg',
        },
        customSections: [
          {
            id: 'csec_wishes',
            name: 'Birthday Wishes',
            description: 'Special notes from family',
            sectionType: 'mixed',
            enabled: true,
            items: [
              {
                id: 'csi_1',
                itemType: 'message',
                title: 'Warm Wish',
                body: 'Happy Birthday Naeem! 🎉',
              },
              {
                id: 'csi_2',
                itemType: 'video',
                title: 'Song Video',
                url: 'https://youtu.be/dQw4w9WgXcQ',
              },
              {
                id: 'csi_unsafe',
                itemType: 'photo',
                title: 'Unsafe Photo',
                url: 'javascript:alert(1)',
              },
            ],
          },
        ],
        stepOrder: [
          { id: 'custom-section:csec_wishes', kind: 'custom-section', targetId: 'csec_wishes', enabled: true },
        ],
      },
    });

    assert.equal(first.record.slug, 'naeem-happy-birthday');

    const duplicate = await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'slug_creator_sid',
      rawSurprise: {
        welcome: {
          title: 'Another Birthday Gift',
          subtitle: 'Second one',
          recipientName: 'Naeem',
          creatorName: 'Ahmad',
          purpose: 'Happy Birthday',
        },
      },
    });

    assert.equal(duplicate.record.slug, 'naeem-happy-birthday-2');

    const bySlug = await readStoredSurpriseByIdOrSlug('naeem-happy-birthday', tempRoot);
    const byId = await readStoredSurpriseByIdOrSlug(first.record.id, tempRoot);
    assert.ok(bySlug && byId);
    assert.equal(bySlug.id, first.record.id);
    assert.equal(byId.slug, 'naeem-happy-birthday');
    assert.equal(bySlug.surprise.welcome.purpose, 'Happy Birthday');
    assert.equal(bySlug.surprise.welcome.coverImageUrl, 'https://example.com/cover.jpg');

    const customSec = bySlug.surprise.customSections?.[0];
    assert.ok(customSec);
    assert.equal(customSec.name, 'Birthday Wishes');
    assert.equal(customSec.items.length, 3);
    assert.equal(customSec.items[1].sourceType, 'youtube');
    assert.ok(customSec.items[1].embedUrl?.includes('dQw4w9WgXcQ'));
    // Unsafe javascript: photo URL stripped safely
    assert.equal(customSec.items[2].url, undefined);

    const summaries = await listSurprisesByCreatorSession('slug_creator_sid', tempRoot);
    assert.equal(summaries.length, 2);
    const firstSummary = summaries.find((s) => s.id === first.record.id);
    assert.equal(firstSummary?.slug, 'naeem-happy-birthday');
    assert.equal(firstSummary?.purpose, 'Happy Birthday');
    assert.equal(firstSummary?.counts.customSections, 1);

    // Updating preferredSlug allocates safe unique slug
    const updated = await updateStoredSurprise({
      id: duplicate.record.id,
      baseDir: tempRoot,
      rawSurprise: {
        ...duplicate.record.surprise,
        welcome: {
          ...duplicate.record.surprise.welcome,
          preferredSlug: 'Naeem Special Gift!!',
        },
      },
    });
    assert.equal(updated?.slug, 'naeem-special-gift');

    const loadedUpdatedBySlug = await readStoredSurpriseByIdOrSlug('naeem-special-gift', tempRoot);
    assert.equal(loadedUpdatedBySlug?.id, duplicate.record.id);
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('ensureDataDirectories creates storage tree cleanly and persists 3D studio, background, effects, stickers, and universal embed items', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-studio-server-test-'));
  try {
    const defaultDirs = getDataDirectories();
    assert.ok(defaultDirs.rootDir.endsWith('data') || Boolean(process.env.DATA_DIR));

    const dirs = await ensureDataDirectories(path.join(tempRoot, 'custom-data'));
    const stats = await fs.stat(dirs.surprisesDir);
    assert.equal(stats.isDirectory(), true);

    const created = await createStoredSurprise({
      baseDir: dirs.rootDir,
      creatorSessionId: 'studio_creator_sid',
      rawSurprise: {
        welcome: { title: '3D Gift', subtitle: 'Interactive Keepsake', recipientName: 'Sara', creatorName: 'Omar' },
        giftBox3D: {
          templateId: 'luxury-3d',
          boxShape: 'treasure-chest',
          boxColor: '#7A2E4B',
          lidColor: '#91385A',
          ribbonColor: '#D8B878',
          bowColor: '#F3D79B',
          pattern: 'damask-gold',
          openingStyle: 'treasure-hinge',
          openSound: 'fireworks',
          openButtonLabel: 'Open My Chest',
        },
        background: {
          mode: 'gallery',
          presetId: 'celestial-velvet',
          opacity: 90,
          brightness: 95,
          blur: 2,
        },
        effects: {
          roses: true,
          butterflies: true,
          intensity: 'festive',
        },
        customSections: [
          {
            id: 'csec_social',
            name: 'Social Videos & Laughs',
            description: 'Clips inside Moja App',
            sectionType: 'mixed',
            enabled: true,
            items: [
              {
                id: 'csi_ig',
                itemType: 'embed',
                title: 'IG Reel',
                url: 'https://www.instagram.com/reel/CxYZ1234/',
                stickers: [{ id: 'stk1', stickerId: 'stk-sparkle', x: 85, y: 15, scale: 1.2 }],
              },
              {
                id: 'csi_funny',
                itemType: 'funny',
                title: 'Funny Voice',
                url: '/api/media/med_voice001.mp3',
                openConfig: { soundEffect: 'playful-boing', animation: 'curtain-pop' },
              },
            ],
          },
        ],
      },
    });

    const loaded = await readStoredSurprise(created.record.id, dirs.rootDir);
    assert.ok(loaded);
    assert.equal(loaded.surprise.giftBox3D?.boxShape, 'treasure-chest');
    assert.equal(loaded.surprise.giftBox3D?.openSound, 'fireworks');
    assert.equal(loaded.surprise.background?.mode, 'gallery');
    assert.equal(loaded.surprise.effects?.roses, true);
    assert.equal(loaded.surprise.customSections?.[0].items[0].embedPlatform, 'instagram');
    assert.equal(loaded.surprise.customSections?.[0].items[0].stickers?.[0].stickerId, 'stk-sparkle');
    assert.equal(loaded.surprise.customSections?.[0].items[1].openConfig?.soundEffect, 'playful-boing');
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('server store persists 3D sceneObjects, cinematicTimeline, cinematicSettings, and supports private link revocation', async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-cinema-server-test-'));
  try {
    const created = await createStoredSurprise({
      baseDir: tempRoot,
      creatorSessionId: 'cinema_creator_sid',
      rawSurprise: {
        welcome: { title: 'Cinematic Surprise', subtitle: '3D Journey', recipientName: 'Nadia', creatorName: 'Sam' },
        privacy: { mode: 'public-link' },
        giftBox3D: {
          templateId: 'flower-box',
          boxShape: 'flower-hatbox',
          decorationStyle: 'rose-crest',
          mood: 'romantic',
          animationSpeed: 1.15,
          effectIntensity: 0.9,
          sceneObjects: [
            {
              id: 'obj_rose',
              type: 'rose-bouquet',
              label: 'Crimson Roses',
              emergeStyle: 'pop-up',
              scale: 1.2,
              rotationDeg: 10,
              delaySec: 0.2,
              speed: 1,
              positionOffset: { x: 0, y: 1, z: 0 },
              accentColor: '#E11D48',
            },
          ],
        },
        cinematicSettings: {
          autoStartFullscreenOnOpen: true,
          allowReplay: true,
          fogEnabled: true,
          fogIntensity: 0.5,
          lightingMood: 'romantic',
          engineSource: 'rule-based-free',
        },
        cinematicTimeline: [
          {
            id: 'sc_1',
            title: 'Opening',
            mood: 'romantic',
            durationSec: 7,
            transition: 'zoom-burst',
            headline: 'For Nadia',
            message: 'Tap to bloom!',
            boxShape: 'flower-hatbox',
            boxColor: '#E58FA5',
            lidColor: '#F7B5C6',
            ribbonColor: '#FFF8F0',
            bowColor: '#F2C96B',
            openingStyle: 'lid-lift',
            soundEffect: 'romantic-harp',
            effectIntensity: 0.9,
            objects: [],
          },
        ],
      },
    });

    const loaded = await readStoredSurprise(created.record.id, tempRoot);
    assert.ok(loaded);
    assert.equal(loaded.surprise.giftBox3D?.boxShape, 'flower-hatbox');
    assert.equal(loaded.surprise.giftBox3D?.sceneObjects?.[0].type, 'rose-bouquet');
    assert.equal(loaded.surprise.cinematicSettings?.autoStartFullscreenOnOpen, true);
    assert.equal(loaded.surprise.cinematicSettings?.fogEnabled, true);
    assert.equal(loaded.surprise.cinematicTimeline?.length, 1);
    assert.equal(loaded.surprise.privacy?.mode, 'public-link');

    const revoked = await updateStoredSurprise({
      id: created.record.id,
      baseDir: tempRoot,
      rawSurprise: {
        ...loaded.surprise,
        privacy: { mode: 'private' },
      },
    });
    assert.equal(revoked?.surprise.privacy?.mode, 'private');
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});



