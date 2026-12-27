'use client';

import { useEffect } from 'react';

function launchShootingStar() {
  const s = document.createElement('div');
  s.className = 'shooting-star';
  s.style.setProperty('--len', 80 + Math.random() * 140 + 'px');
  s.style.setProperty('--angle', -(10 + Math.random() * 20) + 'deg');
  s.style.setProperty('--dur', (1 + Math.random() * 0.8).toFixed(2) + 's');
  s.style.setProperty('--y', Math.random() * 100 + '%');
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 2200);
}

export function ShootingStars() {
  useEffect(() => {
    const esperas = [0, 1, 2].map(() => 0);
    esperas.forEach((_, i) => {
      const run = () => {
        launchShootingStar();
        esperas[i] = window.setTimeout(run, 1500 + Math.random() * 3500);
      };
      esperas[i] = window.setTimeout(run, Math.random() * 3000);
    });
    return () => esperas.forEach(id => window.clearTimeout(id));
  }, []);

  return null;
}
