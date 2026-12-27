import React, { useEffect, useRef, useState } from 'react';
import { formatINR } from '../../lib/finance/currency';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

interface AnimatedCurrencyProps {
  valuePaise: number;
  showDecimals?: 'auto' | 'always' | 'never';
  signed?: boolean;
  prefix?: string;
  className?: string;
  durationMs?: number;
}

/**
 * Counts up once when the component first mounts (max 600ms).
 * Never alters financial calculations, skips animation on reduced motion,
 * and exposes the exact final formatted value to assistive technologies.
 */
export const AnimatedCurrency: React.FC<AnimatedCurrencyProps> = ({
  valuePaise,
  showDecimals = 'auto',
  signed = false,
  prefix = '',
  className = '',
  durationMs = 520,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const hasAnimatedRef = useRef(false);
  const [displayPaise, setDisplayPaise] = useState<number>(() =>
    reducedMotion ? valuePaise : 0
  );

  const clampedDuration = Math.min(600, Math.max(180, durationMs));

  useEffect(() => {
    if (reducedMotion || hasAnimatedRef.current) {
      hasAnimatedRef.current = true;
      setDisplayPaise(valuePaise);
      return;
    }

    hasAnimatedRef.current = true;
    if (valuePaise === 0) {
      setDisplayPaise(0);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const target = valuePaise;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / clampedDuration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayPaise(Math.round(target * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplayPaise(target);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [valuePaise, reducedMotion, clampedDuration]);

  const finalLabel = `${prefix}${formatINR(valuePaise, { showDecimals, signed })}`;
  const liveText = `${prefix}${formatINR(displayPaise, { showDecimals, signed })}`;

  return (
    <span className={`tabular ${className}`} aria-label={finalLabel}>
      <span aria-hidden="true">{liveText}</span>
    </span>
  );
};
