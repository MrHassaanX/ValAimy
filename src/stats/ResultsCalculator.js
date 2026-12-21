const nonNegative = (value) => Number.isFinite(value) && value >= 0 ? value : 0;

export function calculateAccuracy(hits, totalShots) {
  const shots = nonNegative(totalShots);
  return shots ? Math.min(nonNegative(hits), shots) / shots * 100 : 0;
}

export function calculateScore(hits, targetsDestroyed) {
  // Persistent targets still earn hit points. Destroying a target adds a bonus.
  return nonNegative(hits) * 100 + nonNegative(targetsDestroyed) * 50;
}

export function calculateAverageReactionTime(totalReactionMs, samples) {
  return samples > 0 && Number.isFinite(samples) ? nonNegative(totalReactionMs) / samples : null;
}

export function calculatePerformance({
  totalShots = 0, hits = 0, targetsDestroyed = 0, totalReactionMs = 0, reactionSamples = 0, durationMs = 0,
} = {}) {
  const shots = nonNegative(totalShots);
  const landed = Math.min(nonNegative(hits), shots);
  const destroyed = Math.min(nonNegative(targetsDestroyed), shots);
  const duration = nonNegative(durationMs);
  return {
    totalShots: shots,
    hits: landed,
    misses: shots - landed,
    accuracy: calculateAccuracy(landed, shots),
    averageReactionMs: calculateAverageReactionTime(totalReactionMs, reactionSamples),
    reactionSamples,
    targetsDestroyed: destroyed,
    score: calculateScore(landed, destroyed),
    durationMs: duration,
    shotsPerMinute: duration ? shots * 60000 / duration : 0,
    hitsPerMinute: duration ? landed * 60000 / duration : 0,
  };
}

// Positive means the candidate is better. An unmeasured reaction never wins a tie.
export function comparePersonalBest(candidate, previous) {
  if (!previous) return 1;
  if (candidate.score !== previous.score) return Math.sign(candidate.score - previous.score);
  if (candidate.accuracy !== previous.accuracy) return Math.sign(candidate.accuracy - previous.accuracy);
  const currentReaction = candidate.averageReactionMs ?? Infinity;
  const previousReaction = previous.averageReactionMs ?? Infinity;
  if (currentReaction === previousReaction) return 0;
  return currentReaction < previousReaction ? 1 : -1;
}
