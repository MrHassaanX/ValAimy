import { comparePersonalBest } from '../stats/ResultsCalculator.js';

const SETTINGS_KEY = 'val-aim:settings';
const RESULTS_KEY = 'val-aim:results';
const RECENT_LIMIT = 50;
const DEFAULT_SETTINGS = Object.freeze({ sensitivity: 0.002, weaponId: 'vandal', modeId: 'practice' });

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = (value) => typeof value === 'string' && value.trim().length > 0;

function read(key) {
  try {
    const json = globalThis.localStorage?.getItem(key);
    return json == null ? null : JSON.parse(json);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function normalizeSettings(settings) {
  const { sensitivity, weaponId, modeId } = settings;
  return {
    ...settings,
    sensitivity: Number.isFinite(sensitivity) && sensitivity > 0
      ? Math.min(0.02, Math.max(0.0001, sensitivity))
      : DEFAULT_SETTINGS.sensitivity,
    weaponId: isId(weaponId) ? weaponId : DEFAULT_SETTINGS.weaponId,
    modeId: isId(modeId) ? modeId : DEFAULT_SETTINGS.modeId,
  };
}

export function loadSettings() {
  const settings = read(SETTINGS_KEY);
  return normalizeSettings(isRecord(settings) ? settings : {});
}

export function saveSettings(settings) {
  if (!isRecord(settings)) return false;
  return write(SETTINGS_KEY, normalizeSettings({ ...loadSettings(), ...settings }));
}

function isResult(result) {
  return isRecord(result) && isId(result.modeId) && isId(result.weaponId)
    && Number.isFinite(result.score) && result.score >= 0
    && Number.isFinite(result.accuracy) && result.accuracy >= 0 && result.accuracy <= 100
    && (result.averageReactionMs == null
      || (Number.isFinite(result.averageReactionMs) && result.averageReactionMs >= 0));
}

function loadResults() {
  const results = read(RESULTS_KEY);
  return {
    recent: Array.isArray(results?.recent) ? results.recent.filter(isResult).slice(0, RECENT_LIMIT) : [],
    personalBests: Array.isArray(results?.personalBests) ? results.personalBests.filter(isResult) : [],
  };
}

export function saveResult(result) {
  if (!isResult(result)) return false;
  const { recent, personalBests } = loadResults();
  const index = personalBests.findIndex(({ modeId, weaponId }) => modeId === result.modeId && weaponId === result.weaponId);
  if (index === -1) {
    personalBests.push(result);
  } else if (comparePersonalBest(result, personalBests[index]) > 0) {
    personalBests[index] = result;
  }
  // A single write keeps the history and its personal bests in sync.
  return write(RESULTS_KEY, {
    recent: [result, ...recent].slice(0, RECENT_LIMIT),
    personalBests,
  });
}

export function getPersonalBest(modeId, weaponId) {
  return loadResults().personalBests.find((result) => result.modeId === modeId && result.weaponId === weaponId) ?? null;
}

export function getRecentResults(limit = RECENT_LIMIT) {
  const count = Number.isFinite(limit) ? Math.max(0, Math.trunc(limit)) : RECENT_LIMIT;
  return loadResults().recent.slice(0, count);
}
