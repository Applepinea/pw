/**
 * Quality tier and reduced-motion detection.
 * @typedef {'high' | 'low'} QualityTier
 */

/** @returns {QualityTier} */
export function detectQuality() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'high';
  }
  const mem = /** @type {any} */ (navigator).deviceMemory;
  const cores = navigator.hardwareConcurrency;

  // Safari reports no deviceMemory and too few cores, so neither says anything about an iPhone.
  if (typeof mem !== 'number') return 'high';
  if (mem <= 4) return 'low';
  if (typeof cores === 'number' && cores <= 4) return 'low';
  return 'high';
}

/** @returns {boolean} */
export function isReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Subscribe to prefers-reduced-motion changes.
 * @param {(reduced: boolean) => void} cb
 * @returns {() => void}
 */
export function watchReducedMotion(cb) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onChange = (e) => cb(e.matches);
  if (mq.addEventListener) {
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }
  mq.addListener(onChange);
  return () => mq.removeListener(onChange);
}
