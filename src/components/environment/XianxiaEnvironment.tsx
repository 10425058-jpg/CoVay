import { useEffect, useState } from 'react';
import xianxiaRealmBg from '@/assets/backgrounds/xianxia-realm.png';
import './environment.css';

export interface XianxiaEnvironmentProps {
  reducedMotion?: boolean;
  parallaxEnabled?: boolean;
  atmosphereIntensity?: 'low' | 'normal' | 'rich';
}

interface PetalSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
}

interface QiMoteSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
}

const PETALS: PetalSpec[] = [
  { id: 1, left: '6%', size: 13, duration: '15s', delay: '0s' },
  { id: 2, left: '16%', size: 10, duration: '18s', delay: '-4s' },
  { id: 3, left: '28%', size: 15, duration: '14s', delay: '-9s' },
  { id: 4, left: '41%', size: 11, duration: '19s', delay: '-2s' },
  { id: 5, left: '54%', size: 14, duration: '16s', delay: '-7s' },
  { id: 6, left: '67%', size: 10, duration: '21s', delay: '-11s' },
  { id: 7, left: '78%', size: 13, duration: '15s', delay: '-5s' },
  { id: 8, left: '89%', size: 12, duration: '17s', delay: '-13s' },
  { id: 9, left: '22%', size: 9, duration: '20s', delay: '-14s' },
  { id: 10, left: '62%', size: 12, duration: '16.5s', delay: '-3.5s' },
];

const QI_MOTES: QiMoteSpec[] = [
  { id: 1, left: '10%', size: 4, duration: '12s', delay: '0s' },
  { id: 2, left: '21%', size: 6, duration: '15s', delay: '-3s' },
  { id: 3, left: '34%', size: 4, duration: '11s', delay: '-6s' },
  { id: 4, left: '48%', size: 5, duration: '14s', delay: '-9s' },
  { id: 5, left: '59%', size: 7, duration: '16s', delay: '-2s' },
  { id: 6, left: '71%', size: 4, duration: '13s', delay: '-7.5s' },
  { id: 7, left: '83%', size: 6, duration: '14.5s', delay: '-4s' },
  { id: 8, left: '92%', size: 5, duration: '12.5s', delay: '-10s' },
  { id: 9, left: '42%', size: 3, duration: '10.5s', delay: '-1.5s' },
  { id: 10, left: '66%', size: 5, duration: '15.5s', delay: '-8.5s' },
];

export function XianxiaEnvironment({
  reducedMotion = false,
  parallaxEnabled = true,
  atmosphereIntensity = 'normal',
}: XianxiaEnvironmentProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [systemReduced, setSystemReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setSystemReduced(mq.matches);
    const handler = (event: MediaQueryListEvent) => setSystemReduced(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isStatic = reducedMotion || systemReduced;

  useEffect(() => {
    if (isStatic || !parallaxEnabled) {
      setOffset({ x: 0, y: 0 });
      return;
    }

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const nx = (event.clientX / window.innerWidth - 0.5) * -14;
      const ny = (event.clientY / window.innerHeight - 0.5) * -10;
      setOffset({ x: nx, y: ny });
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleMove);
  }, [isStatic, parallaxEnabled]);

  const petalCount = atmosphereIntensity === 'low' ? 4 : atmosphereIntensity === 'rich' ? 10 : 7;
  const moteCount = atmosphereIntensity === 'low' ? 4 : atmosphereIntensity === 'rich' ? 10 : 7;

  return (
    <>
      <div className="xx-env-root" aria-hidden="true">
        <div
          className="xx-env-bleed"
          style={{ backgroundImage: `url(${xianxiaRealmBg})` }}
        />
        <div
          className="xx-env-backdrop"
          style={{
            backgroundImage: `url(${xianxiaRealmBg})`,
            transform: isStatic
              ? 'none'
              : `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0) scale(1.03)`,
          }}
        />
        <div className="xx-env-scrim" />
      </div>

      <div
        className={`xx-env-atmosphere ${isStatic ? 'xx-env-atmosphere--static' : ''}`}
        aria-hidden="true"
      >
        <div className="xx-cloud xx-cloud--1" />
        <div className="xx-cloud xx-cloud--2" />
        <div className="xx-cloud xx-cloud--3" />

        {!isStatic &&
          PETALS.slice(0, petalCount).map((petal) => (
            <svg
              key={petal.id}
              className="xx-petal"
              width={petal.size}
              height={petal.size}
              viewBox="0 0 24 24"
              style={{
                left: petal.left,
                animationDuration: petal.duration,
                animationDelay: petal.delay,
              }}
            >
              <path
                d="M12 2C15.8 5.2 19 9.5 18 14.5C17 19.2 12 22 12 22C12 22 7 19.2 6 14.5C5 9.5 8.2 5.2 12 2Z"
                fill={`url(#petalGrad-${petal.id})`}
              />
              <defs>
                <linearGradient id={`petalGrad-${petal.id}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffd8e8" />
                  <stop offset="100%" stopColor="#e879a8" />
                </linearGradient>
              </defs>
            </svg>
          ))}

        {!isStatic &&
          QI_MOTES.slice(0, moteCount).map((mote) => (
            <span
              key={mote.id}
              className="xx-qi-mote"
              style={{
                left: mote.left,
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                animationDuration: mote.duration,
                animationDelay: mote.delay,
              }}
            />
          ))}
      </div>
    </>
  );
}
