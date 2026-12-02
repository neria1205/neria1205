import type { Attempt, Domain } from '../types';
import { DOMAINS } from '../types';
import { computeDomainStats, confidenceFor, type Confidence, type DomainStats } from './adaptive';

/**
 * Transparent readiness estimate (internal, NOT an official exam prediction).
 *
 *   domainScore = mastery × coverage
 *   coverage    = min(1, attempts / evidenceTarget)
 *   readiness   = Σ weight × domainScore   (0..100)
 *
 * With no practice data readiness is 0, and it only grows as evidence accumulates.
 */
export const READINESS_WEIGHTS: Record<Domain, number> = {
  reading: 0.35,
  logic: 0.25,
  vocabulary: 0.2,
  cobe: 0.2,
};

export const EVIDENCE_TARGET: Record<Domain, number> = {
  reading: 40,
  logic: 60,
  vocabulary: 60,
  cobe: 8,
};

export interface DomainReadiness {
  domain: Domain;
  stats: DomainStats;
  coverage: number;
  score: number; // 0..1
  weight: number;
}

export interface Readiness {
  value: number; // 0..100
  confidence: Confidence;
  totalAttempts: number;
  domains: DomainReadiness[];
  weakest: Domain | null;
}

export function computeReadiness(attempts: Attempt[], now: Date): Readiness {
  const domains = DOMAINS.map((domain): DomainReadiness => {
    const stats = computeDomainStats(attempts, domain, now);
    const coverage = Math.min(1, stats.attempts / EVIDENCE_TARGET[domain]);
    const mastery = stats.attempts ? stats.mastery : 0;
    return { domain, stats, coverage, score: mastery * coverage, weight: READINESS_WEIGHTS[domain] };
  });
  const value = Math.round(domains.reduce((s, d) => s + d.weight * d.score, 0) * 100);
  const practised = domains.filter((d) => d.stats.attempts >= 5);
  const weakest = practised.length
    ? practised.reduce((w, d) => (d.stats.mastery < w.stats.mastery ? d : w)).domain
    : null;
  return {
    value,
    confidence: confidenceFor(attempts.length),
    totalAttempts: attempts.length,
    domains,
    weakest,
  };
}
