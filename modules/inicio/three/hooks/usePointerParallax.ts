'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { PointerState } from '../types';

export function usePointerParallax(disabled: boolean): RefObject<PointerState> {
  const pointerRef = useRef<PointerState>({ x: 0, y: 0, targetX: 0, targetY: 0 });

  useEffect(() => {
    if (disabled || window.matchMedia('(pointer: coarse)').matches) return;

    const updatePointer = (event: PointerEvent) => {
      const pointer = pointerRef.current;
      pointer.targetX = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.targetY = -(event.clientY / window.innerHeight - 0.5) * 2;
    };
    const resetPointer = () => {
      pointerRef.current.targetX = 0;
      pointerRef.current.targetY = 0;
    };

    window.addEventListener('pointermove', updatePointer, { passive: true });
    window.addEventListener('blur', resetPointer);
    return () => {
      window.removeEventListener('pointermove', updatePointer);
      window.removeEventListener('blur', resetPointer);
    };
  }, [disabled]);

  return pointerRef;
}
