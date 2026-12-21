import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPersonalBest, getRecentResults, loadSettings, saveResult, saveSettings } from './LocalStorage.js';

const result = { modeId: 'flick', weaponId: 'vandal', score: 600, accuracy: 90, averageReactionMs: 250 };

describe('local persistence', () => {
  let data;

  beforeEach(() => {
    data = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, String(value)),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('restores selections and sensitivity from storage after reloading the module', async () => {
    const settings = { sensitivity: 0.0045, weaponId: 'phantom', modeId: 'tracking', showTimer: false };
    expect(saveSettings(settings)).toBe(true);
    expect(saveSettings({ sensitivity: 0.005 })).toBe(true);
    expect(saveResult(result)).toBe(true);
    expect([...data.keys()]).toEqual(['val-aim:settings', 'val-aim:results']);

    vi.resetModules();
    const afterReload = await import('./LocalStorage.js');
    expect(afterReload.loadSettings()).toEqual({ ...settings, sensitivity: 0.005 });
    expect(afterReload.getRecentResults(1)).toEqual([result]);
    expect(afterReload.getPersonalBest('flick', 'vandal')).toEqual(result);
  });

  it('returns defaults for corrupted settings and tolerates malformed records', () => {
    data.set('val-aim:settings', '{invalid json');
    data.set('val-aim:results', JSON.stringify({ recent: [null, {}, result], personalBests: [null] }));
    expect(loadSettings()).toEqual({ sensitivity: 0.002, weaponId: 'vandal', modeId: 'practice' });
    expect(getRecentResults()).toEqual([result]);
    expect(getPersonalBest('flick', 'vandal')).toBeNull();

    data.set('val-aim:results', '{invalid json');
    expect(getRecentResults()).toEqual([]);
    expect(saveResult(result)).toBe(true);
    expect(getRecentResults()).toEqual([result]);
    expect(saveResult({ ...result, accuracy: 105 })).toBe(false);
  });

  it('retains each mode and weapon best after its session leaves the recent list', () => {
    saveResult(result);
    const tracking = { ...result, modeId: 'tracking', score: 300 };
    saveResult(tracking);
    const phantom = { ...result, weaponId: 'phantom', score: 500 };
    saveResult(phantom);
    for (let index = 0; index < 51; index += 1) saveResult({ ...result, score: index });

    expect(getRecentResults()).toHaveLength(50);
    expect(getRecentResults(2).map(({ score }) => score)).toEqual([50, 49]);
    expect(getRecentResults(0)).toEqual([]);
    expect(getPersonalBest('flick', 'vandal')).toEqual(result);
    expect(getPersonalBest('tracking', 'vandal')).toEqual(tracking);
    expect(getPersonalBest('flick', 'phantom')).toEqual(phantom);

    const quicker = { ...result, averageReactionMs: 200 };
    saveResult(quicker);
    expect(getPersonalBest('flick', 'vandal')).toEqual(quicker);
  });

  it('handles absent storage, access errors, and a quota or write failure', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(saveSettings({ modeId: 'spray' })).toBe(false);
    expect(getRecentResults()).toEqual([]);

    const currentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new Error('Storage blocked'); },
    });
    try {
      expect(loadSettings().modeId).toBe('practice');
      expect(saveResult(result)).toBe(false);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', currentDescriptor);
    }

    vi.stubGlobal('localStorage', {
      getItem: (key) => data.get(key) ?? null,
      setItem: () => { throw new Error('Quota exceeded'); },
    });
    expect(saveResult(result)).toBe(false);
    expect(getPersonalBest('flick', 'vandal')).toBeNull();
    expect(getRecentResults()).toEqual([]);
  });
});
