export interface ConsentState {
  decided: boolean;
  essential: true;
  preferences: boolean;
  analytics: boolean;
  ccpaOptOut: boolean;
  updatedAt: string;
  policyVersion: string;
}

const CONSENT_STORAGE_KEY = 'moja_privacy_consent_v1';
export const CURRENT_POLICY_VERSION = '2026-01';

export function getDefaultConsentState(): ConsentState {
  return {
    decided: false,
    essential: true,
    preferences: true,
    analytics: false,
    ccpaOptOut: false,
    updatedAt: '',
    policyVersion: CURRENT_POLICY_VERSION,
  };
}

export function loadConsentState(): ConsentState {
  if (typeof window === 'undefined') return getDefaultConsentState();
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return getDefaultConsentState();
    const parsed = JSON.parse(raw) as Partial<ConsentState>;
    if (typeof parsed !== 'object' || !parsed) return getDefaultConsentState();
    return {
      decided: Boolean(parsed.decided),
      essential: true,
      preferences: parsed.preferences ?? true,
      analytics: Boolean(parsed.analytics),
      ccpaOptOut: Boolean(parsed.ccpaOptOut),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      policyVersion: typeof parsed.policyVersion === 'string' ? parsed.policyVersion : CURRENT_POLICY_VERSION,
    };
  } catch {
    return getDefaultConsentState();
  }
}

export function saveConsentState(next: Partial<ConsentState>): ConsentState {
  const current = loadConsentState();
  const updated: ConsentState = {
    ...current,
    ...next,
    essential: true,
    decided: true,
    updatedAt: new Date().toISOString(),
    policyVersion: CURRENT_POLICY_VERSION,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('moja-consent-updated', { detail: updated }));
    } catch {
      // ignore storage failure
    }
  }
  return updated;
}

export function isPreferencesStorageAllowed(): boolean {
  const state = loadConsentState();
  if (!state.decided) return true; // default local draft continuity unless explicitly rejected
  return state.preferences;
}

export function isAnalyticsConsentGranted(): boolean {
  const state = loadConsentState();
  return state.decided && state.analytics && !state.ccpaOptOut;
}

export interface StorageDisclosureRow {
  mechanism: string;
  names: string;
  category: 'Strictly Necessary' | 'Preferences & Drafts' | 'Optional Analytics';
  purpose: string;
  retention: string;
}

export const STORAGE_AND_COOKIE_MATRIX: StorageDisclosureRow[] = [
  {
    mechanism: 'HttpOnly Server Cookies',
    names: 'mg_auth_sid, mg_creator_sid, mg_responder_sid, mg_unlock_*',
    category: 'Strictly Necessary',
    purpose: 'Authenticate client accounts, verify gift/response ownership tokens, and remember unlocked passcode gifts securely.',
    retention: 'Up to 30 days (cleared immediately on Sign Out or Account Deletion)',
  },
  {
    mechanism: 'Browser localStorage',
    names: 'magical_gift_studio_v2, moja_projects_v1, moja_privacy_consent_v1',
    category: 'Preferences & Drafts',
    purpose: 'Preserve local gift drafts, active theme selection, saved projects list, and your privacy consent decision offline.',
    retention: 'Until cleared by you in Browser Settings or Moja Reset',
  },
  {
    mechanism: 'Browser sessionStorage',
    names: 'Temporary UI route & wizard session state (if used)',
    category: 'Strictly Necessary',
    purpose: 'Keep temporary in-tab scroll/view continuity across page refreshes.',
    retention: 'Cleared automatically when browser tab closes',
  },
  {
    mechanism: 'IndexedDB (Local Browser Database)',
    names: 'magical_gift_media_db (videos, voice notes, custom background assets)',
    category: 'Preferences & Drafts',
    purpose: 'Store large local camera videos, voice notes, and audio files cleanly on your device prior to publishing.',
    retention: 'Until deleted or wiped via local draft reset',
  },
  {
    mechanism: 'Moja Server Media & Data Storage',
    names: 'Server surprises, responses, account profiles, and uploaded /api/media files',
    category: 'Strictly Necessary',
    purpose: 'Deliver your published surprises across devices via shareable /g/ links and manage account storage quotas.',
    retention: 'Until deleted by the creator, GDPR Account Delete, or server administrator',
  },
  {
    mechanism: 'Third-Party Advertising / Tracking Cookies',
    names: 'None embedded by Moja App',
    category: 'Optional Analytics',
    purpose: 'Moja does not embed third-party ad networks or sell personal data. Embedded external players (YouTube/TikTok/Instagram/etc.) only load when you open or embed them.',
    retention: 'Controlled by the respective media platform upon user interaction',
  },
];
