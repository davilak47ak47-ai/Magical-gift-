import type { UniversalEmbedPlatform } from '../types/gift.ts';

export interface ResolvedMediaTarget {
  ok: true;
  platform: UniversalEmbedPlatform;
  platformLabel: string;
  normalizedUrl: string;
  embedUrl: string | null;
  thumbnailUrl?: string;
  playbackMode: 'html5-video' | 'html5-audio' | 'iframe-embed' | 'web-frame-with-fallback';
  aspectRatio: '16:9' | '9:16' | '1:1' | 'auto';
  embedCaveat?: string;
}

export type ResolveMediaResult =
  | ResolvedMediaResultError
  | ResolvedMediaTarget;

export interface ResolvedMediaResultError {
  ok: false;
  error: string;
}

const VIDEO_EXT_RE = /\.(mp4|webm|ogg|ogv|mov|m4v|m3u8)(\?|#|$)/i;
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|weba)(\?|#|$)/i;
const SERVER_MEDIA_RE = /^\/api\/media\/med_[a-zA-Z0-9_-]{6,64}\.[a-z0-9]{2,5}$/i;

const KNOWN_SOCIAL_PREFIX_RE =
  /^(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com|music\.youtube\.com|tiktok\.com|vm\.tiktok\.com|instagram\.com|facebook\.com|fb\.watch|m\.facebook\.com|twitter\.com|x\.com|pinterest\.com|pin\.it|vimeo\.com|soundcloud\.com|open\.spotify\.com)\b/i;

export function normalizeExternalOrMediaUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|vbscript|data:text\/html|file):/i.test(trimmed)) {
    return '';
  }
  if (SERVER_MEDIA_RE.test(trimmed) || /^(https?:|blob:|data:(video|audio|image)\/)/i.test(trimmed)) {
    return trimmed;
  }
  if (KNOWN_SOCIAL_PREFIX_RE.test(trimmed) || /^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function extractYouTubeId(rawUrl: string): string | null {
  const normalized = normalizeExternalOrMediaUrl(rawUrl);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{6,15}$/.test(id) ? id : null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{6,15}$/.test(vParam)) return vParam;
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        return /^[a-zA-Z0-9_-]{6,15}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractTikTokVideoId(rawUrl: string): string | null {
  const normalized = normalizeExternalOrMediaUrl(rawUrl);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'tiktok.com' || host === 'm.tiktok.com') {
      const match = /\/video\/(\d{8,24})/i.exec(url.pathname);
      if (match) return match[1];
      const embedMatch = /\/embed\/(?:v2\/)?(\d{8,24})/i.exec(url.pathname);
      if (embedMatch) return embedMatch[1];
    }
  } catch {
    return null;
  }
  return null;
}

export function extractInstagramShortcode(rawUrl: string): { kind: 'reel' | 'p' | 'tv'; code: string } | null {
  const normalized = normalizeExternalOrMediaUrl(rawUrl);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'instagram.com') {
      const match = /^\/(reel|reels|p|tv)\/([a-zA-Z0-9_-]{4,40})/i.exec(url.pathname);
      if (match) {
        const kind = match[1].toLowerCase() === 'reels' ? 'reel' : (match[1].toLowerCase() as 'reel' | 'p' | 'tv');
        return { kind, code: match[2] };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractTweetId(rawUrl: string): string | null {
  const normalized = normalizeExternalOrMediaUrl(rawUrl);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'twitter.com' || host === 'x.com' || host === 'mobile.twitter.com') {
      const match = /\/status(?:es)?\/(\d{6,25})/i.exec(url.pathname);
      return match ? match[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function extractPinterestPinId(rawUrl: string): string | null {
  const normalized = normalizeExternalOrMediaUrl(rawUrl);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host.endsWith('pinterest.com')) {
      const match = /\/pin\/(?:[^/]*--)?(\d{6,24})/i.exec(url.pathname);
      if (match) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}

export function extractVimeoId(rawUrl: string): string | null {
  const normalized = normalizeExternalOrMediaUrl(rawUrl);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = /(?:^|\/video\/|\/)(\d{5,15})(?:$|\?|#)/i.exec(url.pathname);
      return match ? match[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function resolveUniversalMedia(rawUrl: string): ResolveMediaResult {
  const normalized = normalizeExternalOrMediaUrl(rawUrl);
  if (!normalized) {
    return {
      ok: false,
      error: 'Please enter a valid https:// link, social media video URL, or uploaded media source.',
    };
  }

  // Local / server media
  if (SERVER_MEDIA_RE.test(normalized) || normalized.startsWith('blob:') || normalized.startsWith('data:')) {
    const isAudio = normalized.startsWith('data:audio/') || AUDIO_EXT_RE.test(normalized);
    return {
      ok: true,
      platform: isAudio ? 'direct-audio' : 'local-media',
      platformLabel: isAudio ? 'Uploaded Audio' : 'Uploaded Video',
      normalizedUrl: normalized,
      embedUrl: null,
      playbackMode: isAudio ? 'html5-audio' : 'html5-video',
      aspectRatio: '16:9',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      ok: false,
      error: 'The link does not look like a valid URL. Include the domain name (e.g., https://youtube.com/...).',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      error: 'Only http:// and https:// web links are supported inside Moja App.',
    };
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  // Direct HTML5 Video / Audio URLs
  if (VIDEO_EXT_RE.test(parsed.pathname)) {
    return {
      ok: true,
      platform: 'direct-video',
      platformLabel: 'Direct Video',
      normalizedUrl: parsed.toString(),
      embedUrl: null,
      playbackMode: 'html5-video',
      aspectRatio: '16:9',
    };
  }

  if (AUDIO_EXT_RE.test(parsed.pathname)) {
    return {
      ok: true,
      platform: 'direct-audio',
      platformLabel: 'Direct Audio',
      normalizedUrl: parsed.toString(),
      embedUrl: null,
      playbackMode: 'html5-audio',
      aspectRatio: 'auto',
    };
  }

  // 1. YouTube (Videos, Shorts, Live, Channels)
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    const ytId = extractYouTubeId(parsed.toString());
    const isShorts = parsed.pathname.toLowerCase().includes('/shorts/');
    if (ytId) {
      return {
        ok: true,
        platform: 'youtube',
        platformLabel: isShorts ? 'YouTube Shorts' : 'YouTube',
        normalizedUrl: parsed.toString(),
        embedUrl: `https://www.youtube.com/embed/${ytId}?rel=0&playsinline=1&enablejsapi=1`,
        thumbnailUrl: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
        playbackMode: 'iframe-embed',
        aspectRatio: isShorts ? '9:16' : '16:9',
      };
    }
    const listId = parsed.searchParams.get('list');
    if (listId && /^[a-zA-Z0-9_-]{8,48}$/.test(listId)) {
      return {
        ok: true,
        platform: 'youtube',
        platformLabel: 'YouTube Playlist',
        normalizedUrl: parsed.toString(),
        embedUrl: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        playbackMode: 'iframe-embed',
        aspectRatio: '16:9',
      };
    }
    return {
      ok: true,
      platform: 'youtube',
      platformLabel: 'YouTube Channel',
      normalizedUrl: parsed.toString(),
      embedUrl: parsed.toString(),
      playbackMode: 'web-frame-with-fallback',
      aspectRatio: '16:9',
      embedCaveat: 'YouTube channel pages restrict full-page framing in browsers. Individual YouTube video or Shorts links play natively inside Moja App.',
    };
  }

  // 2. TikTok (Videos & Profiles)
  if (host === 'tiktok.com' || host === 'm.tiktok.com' || host === 'vm.tiktok.com') {
    const ttId = extractTikTokVideoId(parsed.toString());
    if (ttId) {
      return {
        ok: true,
        platform: 'tiktok',
        platformLabel: 'TikTok Video',
        normalizedUrl: parsed.toString(),
        embedUrl: `https://www.tiktok.com/embed/v2/${ttId}?lang=en-US`,
        playbackMode: 'iframe-embed',
        aspectRatio: '9:16',
        embedCaveat: 'TikTok embedded playback uses the official TikTok player; some private or region-locked clips may ask you to view directly.',
      };
    }
    return {
      ok: true,
      platform: 'tiktok',
      platformLabel: host === 'vm.tiktok.com' ? 'TikTok Short Link' : 'TikTok Profile',
      normalizedUrl: parsed.toString(),
      embedUrl: parsed.toString(),
      playbackMode: 'web-frame-with-fallback',
      aspectRatio: '9:16',
      embedCaveat: 'TikTok profile and vm.tiktok.com short links often block direct iframe embedding unless using a full tiktok.com/@user/video/ID link.',
    };
  }

  // 3. Instagram (Reels, Posts, Profiles)
  if (host === 'instagram.com' || host === 'instagr.am') {
    const ig = extractInstagramShortcode(parsed.toString());
    if (ig) {
      return {
        ok: true,
        platform: 'instagram',
        platformLabel: ig.kind === 'reel' ? 'Instagram Reel' : 'Instagram Post',
        normalizedUrl: parsed.toString(),
        embedUrl: `https://www.instagram.com/${ig.kind}/${ig.code}/embed/`,
        playbackMode: 'iframe-embed',
        aspectRatio: ig.kind === 'reel' ? '9:16' : '1:1',
        embedCaveat: 'Instagram embeds depend on the post being public and your browser permitting third-party Instagram frames.',
      };
    }
    return {
      ok: true,
      platform: 'instagram',
      platformLabel: 'Instagram',
      normalizedUrl: parsed.toString(),
      embedUrl: parsed.toString(),
      playbackMode: 'web-frame-with-fallback',
      aspectRatio: '16:9',
      embedCaveat: 'Instagram profiles require login and send X-Frame-Options restrictions. Paste a specific public Reel or Post URL for the official Instagram embed.',
    };
  }

  // 4. Facebook (Videos, Watch, Reels, Posts)
  if (host === 'facebook.com' || host === 'm.facebook.com' || host === 'fb.watch') {
    const isVideo =
      host === 'fb.watch' ||
      parsed.pathname.includes('/videos/') ||
      parsed.pathname.includes('/watch') ||
      parsed.pathname.includes('/reel/');
    return {
      ok: true,
      platform: 'facebook',
      platformLabel: isVideo ? 'Facebook Video' : 'Facebook Post',
      normalizedUrl: parsed.toString(),
      embedUrl: isVideo
        ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(parsed.toString())}&show_text=true`
        : `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(parsed.toString())}&show_text=true`,
      playbackMode: 'iframe-embed',
      aspectRatio: parsed.pathname.includes('/reel/') ? '9:16' : '16:9',
      embedCaveat: 'Only public Facebook posts/videos can render inside the official Facebook plugin frame.',
    };
  }

  // 5. X / Twitter
  if (host === 'x.com' || host === 'twitter.com' || host === 'mobile.twitter.com') {
    const tweetId = extractTweetId(parsed.toString());
    if (tweetId) {
      return {
        ok: true,
        platform: 'x',
        platformLabel: 'X / Twitter Video & Post',
        normalizedUrl: parsed.toString(),
        embedUrl: `https://platform.twitter.com/embed/Tweet.html?id=${encodeURIComponent(tweetId)}&dnt=true`,
        playbackMode: 'iframe-embed',
        aspectRatio: '16:9',
        embedCaveat: 'X/Twitter embeds render via the official X embed frame for public posts.',
      };
    }
    return {
      ok: true,
      platform: 'x',
      platformLabel: 'X / Twitter',
      normalizedUrl: parsed.toString(),
      embedUrl: parsed.toString(),
      playbackMode: 'web-frame-with-fallback',
      aspectRatio: '16:9',
      embedCaveat: 'X timelines block general iframe embedding; paste a specific post/video link (x.com/user/status/ID) for inline playback.',
    };
  }

  // 6. Pinterest
  if (host.endsWith('pinterest.com') || host === 'pin.it') {
    const pinId = extractPinterestPinId(parsed.toString());
    if (pinId) {
      return {
        ok: true,
        platform: 'pinterest',
        platformLabel: 'Pinterest Pin',
        normalizedUrl: parsed.toString(),
        embedUrl: `https://assets.pinterest.com/ext/embed.html?id=${encodeURIComponent(pinId)}`,
        playbackMode: 'iframe-embed',
        aspectRatio: '9:16',
        embedCaveat: 'Pinterest embeds work best with standard pinterest.com/pin/ID URLs.',
      };
    }
    return {
      ok: true,
      platform: 'pinterest',
      platformLabel: 'Pinterest',
      normalizedUrl: parsed.toString(),
      embedUrl: parsed.toString(),
      playbackMode: 'web-frame-with-fallback',
      aspectRatio: '16:9',
      embedCaveat: 'Short pin.it or board URLs may block iframe framing. Full pinterest.com/pin/ID links support official embedded cards.',
    };
  }

  // 7. Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const vimeoId = extractVimeoId(parsed.toString());
    if (vimeoId) {
      return {
        ok: true,
        platform: 'vimeo',
        platformLabel: 'Vimeo',
        normalizedUrl: parsed.toString(),
        embedUrl: `https://player.vimeo.com/video/${vimeoId}?title=0&byline=0`,
        playbackMode: 'iframe-embed',
        aspectRatio: '16:9',
      };
    }
  }

  // 8. SoundCloud
  if (host === 'soundcloud.com' || host === 'on.soundcloud.com') {
    return {
      ok: true,
      platform: 'soundcloud',
      platformLabel: 'SoundCloud',
      normalizedUrl: parsed.toString(),
      embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(parsed.toString())}&color=%23b04c6a&auto_play=false`,
      playbackMode: 'iframe-embed',
      aspectRatio: '16:9',
    };
  }

  // 9. Spotify
  if (host === 'open.spotify.com') {
    const cleanPath = parsed.pathname.replace(/^\/embed/, '');
    return {
      ok: true,
      platform: 'spotify',
      platformLabel: 'Spotify',
      normalizedUrl: parsed.toString(),
      embedUrl: `https://open.spotify.com/embed${cleanPath}`,
      playbackMode: 'iframe-embed',
      aspectRatio: '16:9',
    };
  }

  // 10. General Website / Media Link inside In-App Browser
  return {
    ok: true,
    platform: 'web',
    platformLabel: parsed.hostname.replace(/^www\./, ''),
    normalizedUrl: parsed.toString(),
    embedUrl: parsed.toString(),
    playbackMode: 'web-frame-with-fallback',
    aspectRatio: '16:9',
    embedCaveat: 'If this external website blocks inline framing via X-Frame-Options or CSP headers, Moja App shows a helpful preview card with one-tap retry.',
  };
}
