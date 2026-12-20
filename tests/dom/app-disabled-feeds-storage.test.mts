// A damaged or hand-edited settings backup can leave a non-list under the
// disabled-feeds key. Every startup read pipes it into `new Set(...)`, which
// throws on a non-iterable before `App.init()` runs (#12725).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services')>()),
  openStorageForBoot: vi.fn(async () => true),
}));
vi.mock('@/services/wm-session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/wm-session')>()),
  ensureWmSession: vi.fn(async () => true),
  installWmSessionFetchInterceptor: vi.fn(),
}));
vi.mock('@/services/bootstrap', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/bootstrap')>()),
  fetchBootstrapData: vi.fn(async () => undefined),
}));
vi.mock('@/services/auth-state', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/auth-state')>()),
  initAuthState: vi.fn(async () => undefined),
}));
vi.mock('@/services/sign-up-resume', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/sign-up-resume')>()),
  installSignUpResume: vi.fn(),
}));
vi.mock('@/utils/cloud-prefs-sync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/cloud-prefs-sync')>()),
  install: vi.fn(),
}));
vi.mock('@/services/followed-countries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/followed-countries')>()),
  installFollowedCountriesAuthListener: vi.fn(),
}));

import { App } from '@/App';

const DISABLED_FEEDS_KEY = 'worldmonitor-disabled-feeds';

function makeApp(): App {
  const container = document.createElement('div');
  container.id = 'app';
  document.body.appendChild(container);
  return new App('app');
}

function storedDisabledFeeds(): unknown {
  return JSON.parse(localStorage.getItem(DISABLED_FEEDS_KEY) ?? 'null');
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network disabled in test'));
});

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
});

describe('App disabled-feeds storage', () => {
  // Run the startup migrations once on a healthy profile so their one-time
  // markers are set, then damage only the disabled-feeds value, as a restored
  // backup or a hand edit would. This is the state where the constructor used
  // to throw.
  function primeMigrations(): void {
    localStorage.setItem(DISABLED_FEEDS_KEY, JSON.stringify(['source-a']));
    const app = makeApp();
    app.destroy();
  }

  it.each(['{}', '5', 'true', '"nope"', '[1]'])('starts when the stored value is %s', value => {
    primeMigrations();
    localStorage.setItem(DISABLED_FEEDS_KEY, value);
    const app = makeApp();
    app.destroy();
    const stored = storedDisabledFeeds();
    expect(stored === null || (Array.isArray(stored) && stored.every(name => typeof name === 'string'))).toBe(true);
  });

  it('keeps a stored list of source names', () => {
    primeMigrations();
    localStorage.setItem(DISABLED_FEEDS_KEY, JSON.stringify(['source-a', 'source-b']));
    const app = makeApp();
    app.destroy();
    expect(storedDisabledFeeds()).toEqual(['source-a', 'source-b']);
  });
});
