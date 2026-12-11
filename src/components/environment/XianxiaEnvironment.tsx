import { useEffect, useState } from 'react';
import xianxiaPalaceWideBg from '@/assets/backgrounds/xianxia-palace-wide.jpg';
import xianxiaRealmPortraitBg from '@/assets/backgrounds/xianxia-realm.png';
import './environment.css';

export interface XianxiaEnvironmentProps {
  reducedMotion?: boolean;
  parallaxEnabled?: boolean;
  atmosphereIntensity?: 'low' | 'normal' | 'rich';
  scene?: 'menu' | 'game' | 'subscreen';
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
  { id: 1, left: '8%', size: 11, duration: '18s', delay: '0s' },
  { id: 2, left: '24%', size: 9, duration: '22s', delay: '-6s' },
  { id: 3, left: '44%', size: 12, duration: '19s', delay: '-11s' },
  { id: 4, left: '65%', size: 10, duration: '24s', delay: '-4s' },
  { id: 5, left: '82%', size: 11, duration: '20s', delay: '-14s' },
  { id: 6, left: '92%', size: 9, duration: '23s', delay: '-8s' },
];

const QI_MOTES: QiMoteSpec[] = [
  { id: 1, left: '14%', size: 4, duration: '16s', delay: '0s' },
  { id: 2, left: '31%', size: 5, duration: '19s', delay: '-5s' },
  { id: 3, left: '49%', size: 4, duration: '17s', delay: '-10s' },
  { id: 4, left: '68%', size: 5, duration: '21s', delay: '-3s' },
  { id: 5, left: '84%', size: 4, duration: '18s', delay: '-12s' },
  { id: 6, left: '58%', size: 3, duration: '15s', delay: '-7s' },
];

export function XianxiaEnvironment({
  reducedMotion = false,
  parallaxEnabled = true,
  atmosphereIntensity = 'normal',
  scene = 'menu',
}: XianxiaEnvironmentProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [systemReduced, setSystemReduced] = useState(false);
  const [isPageHidden, setIsPageHidden] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setSystemReduced(mq.matches);
    const handler = (event: MediaQueryListEvent) => setSystemReduced(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Pause subtle environmental animations when tab/window is not visible
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisChange = () => setIsPageHidden(document.hidden);
    setIsPageHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  const isStatic = reducedMotion || systemReduced;

  useEffect(() => {
    if (isStatic || !parallaxEnabled || isPageHidden) {
      setOffset({ x: 0, y: 0 });
      return;
    }

    let rafId = 0;
    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const nx = (event.clientX / window.innerWidth - 0.5) * -10;
      const ny = (event.clientY / window.innerHeight - 0.5) * -7;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setOffset({ x: nx, y: ny });
      });
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isStatic, parallaxEnabled, isPageHidden]);

  const petalCount = atmosphereIntensity === 'low' ? 3 : atmosphereIntensity === 'rich' ? 6 : 5;
  const moteCount = atmosphereIntensity === 'low' ? 3 : atmosphereIntensity === 'rich' ? 6 : 5;

  const transformStyle = isStatic
    ? 'none'
    : `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0) scale(1.025)`;

  return (
    <>
      <div className="xx-env-root" aria-hidden="true">
        <div
          className="xx-env-backdrop xx-env-backdrop--landscape"
          style={{
            backgroundImage: `url(${xianxiaPalaceWideBg})`,
            transform: transformStyle,
          }}
        />
        <div
          className="xx-env-backdrop xx-env-backdrop--portrait"
          style={{
            backgroundImage: `url(${xianxiaRealmPortraitBg})`,
            transform: transformStyle,
          }}
        />
        <div className={`xx-env-scrim xx-env-scrim--${scene}`} />
      </div>

      <div
        className={`xx-env-atmosphere ${isStatic ? 'xx-env-atmosphere--static' : ''} ${
          isPageHidden ? 'xx-env-atmosphere--paused' : ''
        }`.trim()}
        aria-hidden="true"
      >
        <div className="xx-sunbeam" />
        <div className="xx-cloud xx-cloud--far" />
        <div className="xx-cloud xx-cloud--mid" />
        <div className="xx-cloud xx-cloud--near" />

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
                  <stop offset="0%" stopColor="#f4dfe4" />
                  <stop offset="100%" stopColor="#c98d9d" />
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
