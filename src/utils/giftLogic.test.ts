import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFullBackupBundle,
  buildPreviewSlug,
  buildSingleItemBackupBundle,
  createDefaultGiftState,
  createId,
  describeStepItem,
  formatAudioTime,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  isAcceptedAudioFile,
  isAcceptedVideoFile,
  isDirectVideoFileUrl,
  isServerMediaPath,
  isValidMediaUrl,
  mergeBackupIntoState,
  moveStepItem,
  nextTrackIndex,
  normalizeVideoUrl,
  parseYouTubeId,
  prevTrackIndex,
  removeById,
  reorderCustomSectionsWithSteps,
  resolveVideoEntry,
  sanitizeCustomSectionList,
  sanitizeStorageState,
  slugifyGiftSegment,
  syncSurpriseSteps,
  upsertLetter,
  upsertNote,
  upsertTextEntry,
  upsertTrack,
  upsertVideo,
  validateTrackInput,
  validateVideoInput,
} from './giftLogic';
import { resolveUniversalMedia } from './embedResolver';
import {
  sanitizeBackgroundConfig,
  sanitizeCelebrationEffects,
  sanitizeCinematicSettings,
  sanitizeCinematicTimeline,
  sanitizeGiftBox3DConfig,
  sanitizeSceneObjects,
  sanitizeStickerPlacements,
} from './studioSanitizers';
import {
  buildRuleBasedScenePlan,
  coerceAiScenePlanResponse,
} from './sceneGenerator';
import {
  buildPermissionGuide,
  classifyMediaError,
  formatRecordingDuration,
} from './mediaPermissions';
import { mediaCoordinator } from './mediaCoordinator';

test('default state contains zero pre-written personal content and defaults to classic-blush theme', () => {
  const state = createDefaultGiftState();
  assert.equal(state.theme, 'classic-blush');
  assert.equal(state.messages.length, 0);
  assert.equal(state.funnyQuestions.length, 0);
  assert.equal(state.jokes.length, 0);
  assert.equal(state.photos.length, 0);
  assert.equal(state.videos.length, 0);
  assert.equal(state.tracks.length, 0);
  assert.equal(state.secretLetters.length, 0);
  assert.equal(state.personalNotes.length, 0);
  assert.equal(state.finalSurprise.message, '');
  assert.equal(state.gifts.length, 4);
  assert.ok(state.gifts.every((g) => g.message === ''));
  assert.equal(state.sound.backgroundPlaying, false);
  assert.equal(state.welcome.creatorName, '');
  assert.equal(state.welcome.recipientName, '');
});

test('YouTube URL parser supports watch, short, embed, shorts, music, and protocol-less URLs', () => {
  assert.equal(parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(parseYouTubeId('https://youtu.be/dQw4w9WgXcQ?si=test'), 'dQw4w9WgXcQ');
  assert.equal(parseYouTubeId('youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(parseYouTubeId('youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(parseYouTubeId('https://www.youtube.com/shorts/abc123XYZ_9'), 'abc123XYZ_9');
  assert.equal(parseYouTubeId('https://www.youtube.com/embed/abc123XYZ_9'), 'abc123XYZ_9');
  assert.equal(parseYouTubeId('https://example.com/video.mp4'), null);
  assert.equal(
    getYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1&enablejsapi=1',
  );
  assert.equal(
    getYouTubeThumbnailUrl('https://youtu.be/dQw4w9WgXcQ'),
    'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
  );
});

test('direct video file detection and normalizeVideoUrl work accurately', () => {
  assert.equal(normalizeVideoUrl('youtube.com/watch?v=abc123'), 'https://youtube.com/watch?v=abc123');
  assert.equal(isDirectVideoFileUrl('https://cdn.example.com/movie.mp4?token=123'), true);
  assert.equal(isDirectVideoFileUrl('https://cdn.example.com/clip.webm'), true);
  assert.equal(isDirectVideoFileUrl('blob:http://localhost:3000/vid'), true);
  assert.equal(isDirectVideoFileUrl('https://example.com/article.html'), false);
  assert.equal(isDirectVideoFileUrl('not-a-url'), false);
});

test('validateVideoInput classifies valid YouTube/MP4/local and rejects unsupported URLs', () => {
  const yt = validateVideoInput({
    title: 'Our Concert',
    description: 'Highlights',
    category: 'Music',
    url: 'youtu.be/dQw4w9WgXcQ',
  });
  assert.equal(yt.ok, true);
  if (yt.ok) {
    assert.equal(yt.entry.sourceType, 'youtube');
    assert.ok(yt.entry.embedUrl?.includes('youtube.com/embed/dQw4w9WgXcQ'));
    assert.ok(yt.entry.thumbnailUrl?.includes('hqdefault.jpg'));
  }

  const mp4 = validateVideoInput({
    title: 'Sunset Clip',
    description: '',
    category: 'Travel',
    url: 'https://cdn.example.com/sunset.mp4',
  });
  assert.equal(mp4.ok, true);
  if (mp4.ok) {
    assert.equal(mp4.entry.sourceType, 'url');
    assert.equal(mp4.entry.url, 'https://cdn.example.com/sunset.mp4');
  }

  const local = validateVideoInput({
    title: 'Uploaded Clip',
    description: '',
    category: 'Home',
    url: 'blob:http://localhost:3000/123',
    isLocal: true,
  });
  assert.equal(local.ok, true);
  if (local.ok) {
    assert.equal(local.entry.sourceType, 'local');
    assert.equal(local.entry.hasLocalBlob, true);
  }

  const webLink = validateVideoInput({
    title: 'Web Page Link',
    description: '',
    category: 'Moments',
    url: 'https://example.com/not-a-video-page',
  });
  assert.equal(webLink.ok, true);
  if (webLink.ok) {
    assert.equal(webLink.entry.sourceType, 'embed');
    assert.equal(webLink.entry.embedPlatform, 'web');
  }

  const invalid = validateVideoInput({
    title: 'Bad Link',
    description: '',
    category: 'Moments',
    url: 'javascript:alert(1)',
  });
  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.ok(invalid.error.toLowerCase().includes('valid'));
  }

  const emptyTitle = validateVideoInput({
    title: '   ',
    description: '',
    category: 'Moments',
    url: 'https://youtu.be/dQw4w9WgXcQ',
  });
  assert.equal(emptyTitle.ok, false);
});

test('media URL validation permits http, https, blob, and data URLs only', () => {
  assert.equal(isValidMediaUrl('https://cdn.example.com/song.mp3'), true);
  assert.equal(isValidMediaUrl('http://localhost:3000/clip.mp4'), true);
  assert.equal(isValidMediaUrl('blob:https://example.com/123'), true);
  assert.equal(isValidMediaUrl('data:image/png;base64,abc'), true);
  assert.equal(isValidMediaUrl('javascript:alert(1)'), false);
  assert.equal(isValidMediaUrl('not-a-url'), false);
});

test('resolveVideoEntry categorizes YouTube vs direct URL vs local uploads', () => {
  const yt = resolveVideoEntry({
    title: 'Memory Clip',
    description: 'Summer evening',
    category: 'Moments',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  });
  assert.equal(yt.sourceType, 'youtube');
  assert.ok(yt.embedUrl?.includes('dQw4w9WgXcQ'));

  const local = resolveVideoEntry({
    title: 'Local Clip',
    description: '',
    category: '',
    url: 'blob:http://localhost:3000/vid-1',
    sourceType: 'local',
  });
  assert.equal(local.sourceType, 'local');
  assert.equal(local.category, 'General');
});

test('audio helpers format seconds and wrap playlist indices cleanly', () => {
  assert.equal(formatAudioTime(0), '0:00');
  assert.equal(formatAudioTime(65), '1:05');
  assert.equal(formatAudioTime(Number.NaN), '0:00');

  assert.equal(nextTrackIndex(2, 3), 0);
  assert.equal(prevTrackIndex(0, 3), 2);
  assert.equal(nextTrackIndex(0, 0), -1);
});

test('CRUD helpers upsert and remove entries without mutating originals', () => {
  const initial = [{ id: '1', title: 'A', body: 'First', createdAt: '2026-01-01' }];
  const added = upsertTextEntry(initial, {
    id: '2',
    title: 'B',
    body: 'Second',
    createdAt: '2026-01-02',
  });
  assert.equal(added.length, 2);
  assert.equal(initial.length, 1);

  const updated = upsertTextEntry(added, {
    id: '1',
    title: 'A Updated',
    body: 'First Updated',
    createdAt: '2026-01-01',
  });
  assert.equal(updated.length, 2);
  assert.equal(updated.find((x) => x.id === '1')?.title, 'A Updated');

  const afterRemove = removeById(updated, '1');
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].id, '2');

  const letters = upsertLetter([], {
    id: 'l1',
    title: 'Sealed',
    recipient: 'You',
    sender: 'Me',
    body: 'Hello',
    dateLabel: 'Nov 2026',
    sealInitials: 'M',
  });
  assert.equal(letters.length, 1);

  const notes = upsertNote([], {
    id: 'n1',
    title: 'Note',
    body: 'Details',
    designStyle: 'blush',
    updatedAt: '2026-01-01',
  });
  assert.equal(notes.length, 1);
});

test('sanitizeStorageState preserves valid themes, falls back safely, and disables autoplay', () => {
  const corrupted = sanitizeStorageState('invalid');
  assert.equal(corrupted.theme, 'classic-blush');
  assert.equal(corrupted.gifts.length, 4);
  assert.equal(corrupted.sound.backgroundPlaying, false);

  const valid = sanitizeStorageState({
    theme: 'celestial-dreams',
    welcome: { title: 'Custom Title', subtitle: 'Custom Sub' },
    sound: { volume: 0.4, muted: true, chimesEnabled: false, backgroundPlaying: true },
  });
  assert.equal(valid.theme, 'celestial-dreams');
  assert.equal(valid.welcome.title, 'Custom Title');
  assert.equal(valid.sound.muted, true);
  assert.equal(valid.sound.backgroundPlaying, false);

  const badTheme = sanitizeStorageState({ theme: 'unknown-theme' });
  assert.equal(badTheme.theme, 'classic-blush');
});

test('createId produces unique stable IDs even when called rapidly in succession', () => {
  const ids = new Set<string>();
  for (let i = 0; i < 200; i += 1) {
    ids.add(createId('media'));
  }
  assert.equal(ids.size, 200);
});

test('validateTrackInput validates URL tracks, local uploads, and rejects invalid inputs', () => {
  const urlTrack = validateTrackInput({
    title: 'Waltz in Cream',
    artist: 'Orchestra',
    audioUrl: 'https://cdn.example.com/waltz.mp3',
  });
  assert.equal(urlTrack.ok, true);
  if (urlTrack.ok) {
    assert.equal(urlTrack.entry.sourceType, 'url');
    assert.equal(urlTrack.entry.audioUrl, 'https://cdn.example.com/waltz.mp3');
    assert.equal(urlTrack.entry.hasLocalBlob, false);
  }

  const localTrack = validateTrackInput({
    title: 'Voice Memo',
    artist: '',
    audioUrl: 'blob:http://localhost:3000/abc-123',
    isLocal: true,
  });
  assert.equal(localTrack.ok, true);
  if (localTrack.ok) {
    assert.equal(localTrack.entry.sourceType, 'local');
    assert.equal(localTrack.entry.hasLocalBlob, true);
    assert.equal(localTrack.entry.artist, 'Personal Selection');
    // Ephemeral blob: URL should not be stored as durable audioUrl
    assert.equal(localTrack.entry.audioUrl, '');
  }

  const badUrl = validateTrackInput({
    title: 'Broken',
    artist: 'Test',
    audioUrl: 'javascript:alert(1)',
  });
  assert.equal(badUrl.ok, false);

  const missingTitle = validateTrackInput({
    title: '   ',
    artist: 'Test',
    audioUrl: 'https://cdn.example.com/song.mp3',
  });
  assert.equal(missingTitle.ok, false);
});

test('upsertVideo and upsertTrack preserve existing items independently and sanitizeStorageState keeps unique IDs', () => {
  const v1 = resolveVideoEntry({
    id: 'vid_1',
    title: 'First Video',
    description: '',
    category: 'Memories',
    url: 'https://cdn.example.com/one.mp4',
  });
  const v2 = resolveVideoEntry({
    id: 'vid_2',
    title: 'Second Video',
    description: '',
    category: 'Travel',
    url: 'https://cdn.example.com/two.mp4',
  });
  const videosAfter = upsertVideo(upsertVideo([], v1), v2);
  assert.equal(videosAfter.length, 2);
  assert.equal(videosAfter.find((v) => v.id === 'vid_1')?.url, 'https://cdn.example.com/one.mp4');
  assert.equal(videosAfter.find((v) => v.id === 'vid_2')?.url, 'https://cdn.example.com/two.mp4');

  const t1Res = validateTrackInput({
    id: 'trk_1',
    title: 'Song One',
    artist: 'Artist A',
    audioUrl: 'https://cdn.example.com/1.mp3',
  });
  const t2Res = validateTrackInput({
    id: 'trk_2',
    title: 'Song Two',
    artist: 'Artist B',
    audioUrl: 'https://cdn.example.com/2.mp3',
  });
  assert.ok(t1Res.ok && t2Res.ok);
  const tracksAfter = upsertTrack(upsertTrack([], t1Res.entry), t2Res.entry);
  assert.equal(tracksAfter.length, 2);
  assert.equal(tracksAfter[0].id, 'trk_1');
  assert.equal(tracksAfter[1].id, 'trk_2');

  const sanitized = sanitizeStorageState({
    videos: [
      v1,
      { ...v2, id: 'vid_1' },
      {
        id: 'vid_legacy_local',
        title: 'Legacy Local Video',
        description: '',
        category: 'Home',
        sourceType: 'local',
        url: 'blob:http://localhost/expired',
        createdAt: '2026-01-01',
      },
    ],
    tracks: [
      t1Res.entry,
      { id: 'trk_2', title: 'Legacy Local', artist: '', audioUrl: 'blob:http://localhost/dead', createdAt: '2026-01-01' },
    ],
  });
  assert.equal(sanitized.videos.length, 3);
  assert.notEqual(sanitized.videos[0].id, sanitized.videos[1].id);
  assert.equal(sanitized.videos[2].sourceType, 'local');
  assert.equal(sanitized.videos[2].hasLocalBlob, true);
  assert.equal(sanitized.videos[2].url, '');
  assert.equal(sanitized.tracks[1].sourceType, 'local');
  assert.equal(sanitized.tracks[1].hasLocalBlob, true);
  assert.equal(sanitized.tracks[1].audioUrl, '');
});

test('isAcceptedVideoFile and isAcceptedAudioFile support standard MIME types and empty-MIME extensions', () => {
  assert.equal(isAcceptedVideoFile({ name: 'clip.mp4', type: 'video/mp4' }), true);
  assert.equal(isAcceptedVideoFile({ name: 'camera.MOV', type: '' }), true);
  assert.equal(isAcceptedVideoFile({ name: 'movie.mkv', type: 'application/octet-stream' }), true);
  assert.equal(isAcceptedVideoFile({ name: 'notes.pdf', type: 'application/pdf' }), false);

  assert.equal(isAcceptedAudioFile({ name: 'song.mp3', type: 'audio/mpeg' }), true);
  assert.equal(isAcceptedAudioFile({ name: 'memo.m4a', type: '' }), true);
  assert.equal(isAcceptedAudioFile({ name: 'lossless.flac', type: 'application/octet-stream' }), true);
  assert.equal(isAcceptedAudioFile({ name: 'photo.png', type: 'image/png' }), false);
});

test('server /api/media paths, creator/recipient names, and poetry note entries sanitize cleanly', () => {
  assert.equal(isServerMediaPath('/api/media/med_abc12345.mp4'), true);
  assert.equal(isServerMediaPath('/api/media/../etc/passwd'), false);
  assert.equal(isValidMediaUrl('/api/media/med_abc12345.mp3'), true);
  assert.equal(isDirectVideoFileUrl('/api/media/med_abc12345.mp4'), true);

  const sanitized = sanitizeStorageState({
    welcome: {
      title: 'For Maya',
      subtitle: 'With warmth',
      recipientName: 'Maya',
      creatorName: 'Alex',
    },
    videos: [
      {
        id: 'vid_cloud',
        title: 'Holiday Clip',
        description: '',
        category: 'Travel',
        sourceType: 'local',
        url: '/api/media/med_clip1234.mp4',
        serverUrl: '/api/media/med_clip1234.mp4',
        createdAt: '2026-11-21',
      },
    ],
    tracks: [
      {
        id: 'trk_cloud',
        title: 'Lullaby',
        artist: 'Strings',
        audioUrl: '/api/media/med_song1234.mp3',
        serverUrl: '/api/media/med_song1234.mp3',
        sourceType: 'local',
        createdAt: '2026-11-21',
      },
    ],
    personalNotes: [
      {
        id: 'poem_1',
        title: 'Starlight',
        body: 'Line one\nLine two',
        designStyle: 'lavender',
        entryType: 'poetry',
        updatedAt: '2026-11-21',
      },
    ],
  });

  assert.equal(sanitized.welcome.recipientName, 'Maya');
  assert.equal(sanitized.welcome.creatorName, 'Alex');
  assert.equal(sanitized.videos[0].serverUrl, '/api/media/med_clip1234.mp4');
  assert.equal(sanitized.tracks[0].serverUrl, '/api/media/med_song1234.mp3');
  assert.equal(sanitized.personalNotes[0].entryType, 'poetry');
});

test('validateTrackInput and sanitizeStorageState classify YouTube song links safely with official embed URLs', () => {
  const ytTrack = validateTrackInput({
    title: 'Our Waltz',
    artist: 'YouTube Mix',
    audioUrl: 'https://youtu.be/dQw4w9WgXcQ',
  });
  assert.equal(ytTrack.ok, true);
  if (ytTrack.ok) {
    assert.equal(ytTrack.entry.sourceType, 'youtube');
    assert.ok(ytTrack.entry.embedUrl?.includes('youtube.com/embed/dQw4w9WgXcQ'));
    assert.ok(ytTrack.entry.thumbnailUrl?.includes('hqdefault.jpg'));
  }

  const sanitized = sanitizeStorageState({
    tracks: [
      {
        id: 'trk_yt',
        title: 'YouTube Song',
        artist: 'Channel',
        audioUrl: 'youtube.com/watch?v=dQw4w9WgXcQ',
        createdAt: '2026-11-22',
      },
    ],
    sound: {
      autoPlayEnabled: true,
      backgroundTrackId: 'trk_yt',
      backgroundTrackTitle: 'YouTube Song',
      customAmbientUrl: 'idb://ambient_bg',
    },
    finalSurprise: {
      headline: 'Goodbye',
      message: 'Forever yours',
      closingMessage: 'See you soon!',
      allowReplay: false,
    },
  });

  assert.equal(sanitized.tracks[0].sourceType, 'youtube');
  assert.ok(sanitized.tracks[0].embedUrl?.includes('youtube.com/embed/dQw4w9WgXcQ'));
  assert.equal(sanitized.sound.autoPlayEnabled, true);
  assert.equal(sanitized.sound.customAmbientUrl, 'idb://ambient_bg');
  assert.equal(sanitized.sound.backgroundPlaying, false);
  assert.equal(sanitized.finalSurprise.closingMessage, 'See you soon!');
  assert.equal(sanitized.finalSurprise.allowReplay, false);
});

test('syncSurpriseSteps preserves custom order/enabled flags, drops deleted items, appends new ones, and moveStepItem reorders', () => {
  const base = createDefaultGiftState();
  base.messages = [{ id: 'm1', title: 'Msg 1', body: 'Hello', createdAt: 'today' }];
  base.photos = [{ id: 'p1', caption: 'Photo 1', imageUrl: 'https://example.com/p1.jpg', dateLabel: 'today' }];
  base.personalNotes = [
    { id: 'n1', title: 'Poem 1', body: 'Verse', designStyle: 'lavender', entryType: 'poetry', updatedAt: 'today' },
  ];

  // Saved custom order puts poem first, disables photo, omits stale deleted item, and then a new joke is added
  base.stepOrder = [
    { id: 'note:n1', kind: 'note', targetId: 'n1', enabled: true },
    { id: 'message:deleted', kind: 'message', targetId: 'deleted', enabled: true },
    { id: 'photo:p1', kind: 'photo', targetId: 'p1', enabled: false },
    { id: 'message:m1', kind: 'message', targetId: 'm1', enabled: true },
  ];
  base.jokes = [{ id: 'j1', title: 'Setup', body: 'Punchline', createdAt: 'today' }];

  const synced = syncSurpriseSteps(base);
  assert.deepEqual(
    synced.map((s) => `${s.id}:${s.enabled}`),
    ['note:n1:true', 'photo:p1:false', 'message:m1:true', 'joke:j1:true'],
  );

  const reordered = moveStepItem(synced, 3, 0);
  assert.equal(reordered[0].id, 'joke:j1');
  const desc = describeStepItem(base, reordered[0]);
  assert.equal(desc?.kindLabel, 'Little Joke');
});

test('mergeBackupIntoState restores full and single-item backups non-destructively', () => {
  const current = createDefaultGiftState();
  current.messages = [{ id: 'orig_m1', title: 'Existing Message', body: 'Keep me', createdAt: 'today' }];

  const itemBundle = buildSingleItemBackupBundle({
    itemType: 'note',
    label: 'Backed Up Note',
    data: {
      id: 'bak_n1',
      title: 'Backed Up Note',
      body: 'Safe words',
      designStyle: 'blush',
      entryType: 'note',
      updatedAt: 'today',
    },
  });

  const restoredItem = mergeBackupIntoState(current, itemBundle);
  assert.equal(restoredItem.ok, true);
  if (restoredItem.ok) {
    assert.equal(restoredItem.nextState.messages.length, 1);
    assert.equal(restoredItem.nextState.personalNotes.length, 1);
    assert.equal(restoredItem.nextState.personalNotes[0].title, 'Backed Up Note');
  }

  const incomingWorkspace = createDefaultGiftState();
  incomingWorkspace.photos = [{ id: 'bak_p1', caption: 'Beach', imageUrl: 'https://example.com/a.jpg', dateLabel: '' }];
  const fullBundle = buildFullBackupBundle(incomingWorkspace, [
    { id: 'srp_demo12345', title: 'My Birthday Gift', surprise: incomingWorkspace },
  ]);

  const restoredFull = mergeBackupIntoState(current, fullBundle);
  assert.equal(restoredFull.ok, true);
  if (restoredFull.ok) {
    // Original item must NOT be deleted
    assert.equal(restoredFull.nextState.messages.length, 1);
    assert.equal(restoredFull.nextState.photos.length, 1);
    assert.equal(restoredFull.surprises.length, 1);
  }
});

test('slugifyGiftSegment, buildPreviewSlug, customSections sanitization, reordering, and backups work accurately', () => {
  assert.equal(slugifyGiftSegment('  Birthday Wishes for Naeem!! '), 'birthday-wishes-for-naeem');
  assert.equal(
    buildPreviewSlug({ recipientName: 'Naeem', purpose: 'Happy Birthday', creatorName: 'Ahmad' }),
    'naeem-happy-birthday',
  );
  assert.equal(
    buildPreviewSlug({ recipientName: 'Naeem', purpose: 'Happy Birthday', preferredSlug: 'My Custom Link' }),
    'my-custom-link',
  );

  const sanitizedSections = sanitizeCustomSectionList([
    {
      id: 'sec_1',
      name: 'Birthday Wishes',
      description: 'Notes from everyone',
      sectionType: 'mixed',
      enabled: true,
      items: [
        { id: 'i_1', itemType: 'message', title: 'Best Wishes', body: 'Cheers!' },
        { id: 'i_2', itemType: 'video', title: 'YT Song', url: 'youtu.be/dQw4w9WgXcQ' },
      ],
    },
    {
      id: 'sec_2',
      name: 'Memories',
      description: 'Photos together',
      sectionType: 'photos',
      enabled: true,
      items: [
        { id: 'i_3', itemType: 'photo', title: 'Trip', url: 'https://example.com/trip.jpg' },
      ],
    },
  ]);

  assert.equal(sanitizedSections.length, 2);
  assert.equal(sanitizedSections[0].items[1].sourceType, 'youtube');
  assert.ok(sanitizedSections[0].items[1].embedUrl?.includes('dQw4w9WgXcQ'));

  const state = createDefaultGiftState();
  state.customSections = sanitizedSections;
  state.stepOrder = syncSurpriseSteps(state);
  assert.deepEqual(
    state.stepOrder.map((s) => s.id),
    ['custom-section:sec_1', 'custom-section:sec_2'],
  );

  const reordered = reorderCustomSectionsWithSteps(state, 0, 1);
  assert.equal(reordered.customSections?.[0].id, 'sec_2');
  assert.deepEqual(
    reordered.stepOrder?.map((s) => s.id),
    ['custom-section:sec_2', 'custom-section:sec_1'],
  );

  const described = describeStepItem(reordered, reordered.stepOrder![0]);
  assert.equal(described?.kindLabel, 'Custom Section');
  assert.equal(described?.title, 'Memories');

  const sectionBackup = buildSingleItemBackupBundle({
    itemType: 'custom-section',
    label: 'Memories',
    data: sanitizedSections[1],
  });
  const baseEmpty = createDefaultGiftState();
  const restoredSection = mergeBackupIntoState(baseEmpty, sectionBackup);
  assert.equal(restoredSection.ok, true);
  if (restoredSection.ok) {
    assert.equal(restoredSection.nextState.customSections?.length, 1);
    assert.equal(restoredSection.nextState.customSections?.[0].name, 'Memories');
    assert.equal(restoredSection.nextState.stepOrder?.[0].kind, 'custom-section');
  }
});

test('resolveUniversalMedia resolves YouTube Shorts, TikTok, Instagram, Facebook, X, Pinterest, direct MP4, and blocks unsafe URLs', () => {
  const ytShorts = resolveUniversalMedia('https://www.youtube.com/shorts/abc123XYZ_9');
  assert.equal(ytShorts.ok, true);
  if (ytShorts.ok) {
    assert.equal(ytShorts.platform, 'youtube');
    assert.equal(ytShorts.aspectRatio, '9:16');
    assert.ok(ytShorts.embedUrl?.includes('youtube.com/embed/abc123XYZ_9'));
  }

  const tiktok = resolveUniversalMedia('https://www.tiktok.com/@creator/video/7234567890123456789');
  assert.equal(tiktok.ok, true);
  if (tiktok.ok) {
    assert.equal(tiktok.platform, 'tiktok');
    assert.ok(tiktok.embedUrl?.includes('tiktok.com/embed/v2/7234567890123456789'));
  }

  const igReel = resolveUniversalMedia('https://www.instagram.com/reel/Cx12345AbCd/');
  assert.equal(igReel.ok, true);
  if (igReel.ok) {
    assert.equal(igReel.platform, 'instagram');
    assert.ok(igReel.embedUrl?.includes('instagram.com/reel/Cx12345AbCd/embed'));
  }

  const fbVideo = resolveUniversalMedia('https://www.facebook.com/watch/?v=1234567890');
  assert.equal(fbVideo.ok, true);
  if (fbVideo.ok) {
    assert.equal(fbVideo.platform, 'facebook');
    assert.ok(fbVideo.embedUrl?.includes('facebook.com/plugins/video.php'));
  }

  const xPost = resolveUniversalMedia('https://x.com/example/status/1823456789012345678');
  assert.equal(xPost.ok, true);
  if (xPost.ok) {
    assert.equal(xPost.platform, 'x');
    assert.ok(xPost.embedUrl?.includes('platform.twitter.com/embed/Tweet.html'));
  }

  const pin = resolveUniversalMedia('https://www.pinterest.com/pin/9876543210123/');
  assert.equal(pin.ok, true);
  if (pin.ok) {
    assert.equal(pin.platform, 'pinterest');
    assert.ok(pin.embedUrl?.includes('assets.pinterest.com/ext/embed.html?id=9876543210123'));
  }

  const directMp4 = resolveUniversalMedia('https://cdn.example.com/clip.mp4');
  assert.equal(directMp4.ok, true);
  if (directMp4.ok) {
    assert.equal(directMp4.playbackMode, 'html5-video');
  }

  const blocked = resolveUniversalMedia('javascript:alert(1)');
  assert.equal(blocked.ok, false);
});

test('studio sanitizers clamp invalid values safely and custom sections support embed and funny item types', () => {
  const box3d = sanitizeGiftBox3DConfig({
    templateId: 'romantic-garden',
    boxShape: 'heart-keepsake',
    boxColor: 'not-a-color',
    revealParticles: ['roses', 'invalid-particle', 'hearts'],
    openButtonLabel: 'Unwrap My Heart',
  });
  assert.equal(box3d.templateId, 'romantic-garden');
  assert.equal(box3d.boxShape, 'heart-keepsake');
  assert.equal(box3d.boxColor, '#7A3248');
  assert.deepEqual(box3d.revealParticles, ['roses', 'hearts']);
  assert.equal(box3d.openButtonLabel, 'Unwrap My Heart');

  const bg = sanitizeBackgroundConfig({
    mode: 'gallery',
    brightness: 999,
    blur: -5,
    opacity: 5,
    gradient: '<script>alert(1)</script>',
  });
  assert.equal(bg.mode, 'gallery');
  assert.equal(bg.brightness, 130);
  assert.equal(bg.blur, 0);
  assert.equal(bg.opacity, 15);
  assert.ok(!bg.gradient?.includes('<script>'));

  const effects = sanitizeCelebrationEffects({ roses: true, butterflies: true, intensity: 'festive' });
  assert.equal(effects.roses, true);
  assert.equal(effects.butterflies, true);
  assert.equal(effects.intensity, 'festive');

  const stickers = sanitizeStickerPlacements([
    { id: 's1', stickerId: 'stk-heart', x: 500, y: -10, scale: 10 },
  ]);
  assert.equal(stickers.length, 1);
  assert.equal(stickers[0].x, 98);
  assert.equal(stickers[0].y, 2);
  assert.equal(stickers[0].scale, 2.5);

  const customWithNewTypes = sanitizeCustomSectionList([
    {
      id: 'sec_media',
      name: 'Social & Voices',
      description: 'TikTok + Laughs',
      sectionType: 'mixed',
      enabled: true,
      items: [
        { id: 'i_embed', itemType: 'embed', title: 'TikTok Clip', url: 'https://www.tiktok.com/@u/video/7234567890123456789' },
        { id: 'i_funny', itemType: 'funny', title: 'Voice Joke', url: 'https://cdn.example.com/laugh.mp3' },
      ],
    },
  ]);
  assert.equal(customWithNewTypes[0].items.length, 2);
  assert.equal(customWithNewTypes[0].items[0].itemType, 'embed');
  assert.equal(customWithNewTypes[0].items[0].embedPlatform, 'tiktok');
  assert.equal(customWithNewTypes[0].items[1].itemType, 'funny');
});

test('sanitizeStorageState preserves lightweightMode performance setting safely', () => {
  const withLite = sanitizeStorageState({ lightweightMode: true });
  assert.equal(withLite.lightweightMode, true);

  const withoutLite = sanitizeStorageState({ lightweightMode: 'yes' });
  assert.equal(withoutLite.lightweightMode, false);
});

test('mediaPermissions classifies denial, hardware, busy, and permanent denial with clear Android/browser guides', () => {
  const denied = classifyMediaError(
    { name: 'NotAllowedError', message: 'Permission dismissed' },
    'microphone',
    'prompt',
  );
  assert.equal(denied.status, 'denied');
  assert.ok(denied.androidSteps.some((s) => s.includes('Permissions -> Microphone')));
  assert.ok(denied.browserSteps.length > 0);

  const permDenied = classifyMediaError(
    { name: 'NotAllowedError', message: 'Blocked by user' },
    'camera',
    'denied',
  );
  assert.equal(permDenied.status, 'permanently-denied');
  assert.ok(permDenied.title.includes('Blocked'));
  assert.ok(permDenied.androidSteps.some((s) => s.includes('Camera')));

  const missingHw = classifyMediaError({ name: 'NotFoundError' }, 'microphone', 'unknown');
  assert.equal(missingHw.status, 'no-device');

  const inUse = classifyMediaError({ name: 'NotReadableError' }, 'camera', 'unknown');
  assert.equal(inUse.status, 'in-use');

  const unsupported = buildPermissionGuide('microphone', 'unsupported');
  assert.equal(unsupported.status, 'unsupported');
  assert.equal(formatRecordingDuration(125), '02:05');
});

test('mediaCoordinator pauses all other active audio/video sources when a new source starts playing', () => {
  let pausedA = 0;
  let pausedB = 0;
  let pausedC = 0;

  const unregA = mediaCoordinator.registerSource('test-a', () => {
    pausedA += 1;
  });
  const unregB = mediaCoordinator.registerSource('test-b', () => {
    pausedB += 1;
  });
  const unregC = mediaCoordinator.registerSource('test-c', () => {
    pausedC += 1;
  });

  mediaCoordinator.notifyPlay('test-a', { keepSfx: true });
  assert.equal(pausedA, 0);
  assert.equal(pausedB, 1);
  assert.equal(pausedC, 1);

  mediaCoordinator.notifyPlay('test-c', { keepSfx: true });
  assert.equal(pausedA, 1);
  assert.equal(pausedB, 2);
  assert.equal(pausedC, 1);

  mediaCoordinator.pauseAll();
  assert.equal(pausedC, 2);

  unregA();
  unregB();
  unregC();
});

test('studioSanitizers support flower-hatbox, horror-mystery-chest, sceneObjects, cinematicTimeline, and cinematicSettings clamping', () => {
  const flowerBox = sanitizeGiftBox3DConfig({
    templateId: 'flower-box',
    boxShape: 'flower-hatbox',
    decorationStyle: 'rose-crest',
    mood: 'romantic',
    animationSpeed: 9,
    effectIntensity: 0.05,
    sceneObjects: [
      {
        id: 'obj_1',
        type: 'flying-drone',
        label: 'Drone',
        emergeStyle: 'fly-out',
        scale: 5,
        rotationDeg: 999,
        delaySec: -2,
        speed: 10,
        positionOffset: { x: 10, y: -5, z: 0.5 },
        accentColor: '#38BDF8',
        customImageUrl: 'javascript:alert(1)',
      },
    ],
  });
  assert.equal(flowerBox.templateId, 'flower-box');
  assert.equal(flowerBox.boxShape, 'flower-hatbox');
  assert.equal(flowerBox.decorationStyle, 'rose-crest');
  assert.equal(flowerBox.animationSpeed, 2);
  assert.equal(flowerBox.effectIntensity, 0.2);
  assert.equal(flowerBox.sceneObjects?.length, 1);
  assert.equal(flowerBox.sceneObjects?.[0].scale, 2);
  assert.equal(flowerBox.sceneObjects?.[0].rotationDeg, 180);
  assert.equal(flowerBox.sceneObjects?.[0].delaySec, 0);
  assert.equal(flowerBox.sceneObjects?.[0].speed, 2);
  assert.equal(flowerBox.sceneObjects?.[0].positionOffset.x, 2);
  assert.equal(flowerBox.sceneObjects?.[0].customImageUrl, undefined);

  const sanitizedObjects = sanitizeSceneObjects([
    { type: 'luxury-car', emergeStyle: 'drive-out', scale: 0.1 },
  ]);
  assert.equal(sanitizedObjects.length, 1);
  assert.equal(sanitizedObjects[0].type, 'luxury-car');
  assert.equal(sanitizedObjects[0].scale, 0.4);

  const timeline = sanitizeCinematicTimeline([
    {
      title: 'Spooky Reveal',
      mood: 'horror',
      durationSec: 99,
      transition: 'spooky-fog',
      boxShape: 'horror-mystery-chest',
      objects: [{ type: 'spooky-reveal', emergeStyle: 'pop-up' }],
    },
  ]);
  assert.ok(timeline);
  assert.equal(timeline.length, 1);
  assert.equal(timeline[0].mood, 'horror');
  assert.equal(timeline[0].durationSec, 20);
  assert.equal(timeline[0].boxShape, 'horror-mystery-chest');
  assert.equal(timeline[0].objects[0].type, 'spooky-reveal');

  const cinemaSettings = sanitizeCinematicSettings({
    autoStartFullscreenOnOpen: true,
    fogEnabled: true,
    fogIntensity: 3,
    lightingMood: 'horror',
  });
  assert.ok(cinemaSettings);
  assert.equal(cinemaSettings.autoStartFullscreenOnOpen, true);
  assert.equal(cinemaSettings.fogEnabled, true);
  assert.equal(cinemaSettings.fogIntensity, 1);
  assert.equal(cinemaSettings.lightingMood, 'horror');

  const stateRoundtrip = sanitizeStorageState({
    giftBox3D: flowerBox,
    cinematicTimeline: timeline,
    cinematicSettings: cinemaSettings,
  });
  assert.equal(stateRoundtrip.cinematicTimeline?.length, 1);
  assert.equal(stateRoundtrip.cinematicSettings?.autoStartFullscreenOnOpen, true);
});

test('buildRuleBasedScenePlan and coerceAiScenePlanResponse map moods, 3D objects, and honest external URL limitations', () => {
  const droneRomantic = buildRuleBasedScenePlan({
    prompt: 'A flying drone carrying a rose bouquet for Maya',
    recipientName: 'Maya',
    referenceUrl: 'https://www.tiktok.com/@creator/video/123456',
  });
  assert.equal(droneRomantic.engineMode, 'rule-based-free');
  assert.ok(droneRomantic.boxConfig.sceneObjects?.some((o) => o.type === 'flying-drone'));
  assert.ok(droneRomantic.boxConfig.sceneObjects?.some((o) => o.type === 'rose-bouquet'));
  assert.equal(droneRomantic.timelineScenes.length, 3);
  assert.ok(droneRomantic.limitationsNotice?.includes('tiktok.com'));

  const horrorPlan = buildRuleBasedScenePlan({
    prompt: 'Spooky halloween ghost chest with lantern',
    moodPreference: 'horror',
  });
  assert.equal(horrorPlan.mood, 'horror');
  assert.equal(horrorPlan.boxConfig.boxShape, 'horror-mystery-chest');
  assert.ok(horrorPlan.boxConfig.sceneObjects?.some((o) => o.type === 'spooky-reveal'));

  const carPlan = buildRuleBasedScenePlan({
    prompt: 'Funny birthday supercar zoom surprise',
    moodPreference: 'funny',
  });
  assert.equal(carPlan.mood, 'funny');
  assert.ok(carPlan.boxConfig.sceneObjects?.some((o) => o.type === 'luxury-car'));

  const baseline = buildRuleBasedScenePlan({ prompt: 'Butterflies' });
  const coerced = coerceAiScenePlanResponse(
    {
      mood: 'magical',
      headline: 'Magic Box',
      message: 'Tap to reveal',
      boxShape: 'flower-hatbox',
      soundEffect: 'fairy-dust',
      objectTypes: ['butterfly'],
      scenes: [{ title: 'Act 1', mood: 'magical', durationSec: 9 }],
    },
    baseline,
    'gemini-free-tier',
  );
  assert.equal(coerced.engineMode, 'gemini-free-tier');
  assert.equal(coerced.boxConfig.boxShape, 'flower-hatbox');
  assert.equal(coerced.boxConfig.sceneObjects?.[0].type, 'butterfly');
  assert.equal(coerced.timelineScenes[0].durationSec, 9);
});

test('buildShareUrl builds public slug URL when slug exists and falls back to surpriseId path', async () => {
  const { buildShareUrl } = await import('./surpriseApi');
  assert.equal(buildShareUrl('srp_12345678', 'maya-birthday'), '/g/maya-birthday');
  assert.equal(buildShareUrl('srp_12345678', null), '/s/srp_12345678');
  assert.equal(buildShareUrl('srp_12345678', ''), '/s/srp_12345678');
});
