import { useEffect, useRef, useState } from 'react';
import { heroCards } from './data';
import { PauseButton, usePaused } from './ui';

type Layout = { cw: number; m: number; u: number; d: number; dur: number };

function computeLayout(): Layout {
  const t = typeof document === 'undefined' ? 1280 : document.documentElement.clientWidth || window.innerWidth;
  const cw = Math.round(Math.max(170, Math.min(250, 0.2 * t)));
  const m = Math.max(420, Math.min(0.5 * t, 760 + 0.85 * Math.max(0, t - 1920)));
  const u = Math.min(62, Math.max(30, (180 * Math.atan((0.62 * t) / m)) / Math.PI));
  const c = (2 * Math.atan((cw + 26) / 2 / m) * 180) / Math.PI;
  const d = Math.max(12 * c, 2 * u + 30);
  return { cw, m, u, d, dur: (d / 4.2) * 1000 };
}

const START = 0.5;

function angleAt(layout: Layout, index: number, time: number) {
  const count = heroCards.length;
  const progress = (((time / layout.dur + START + index / count) % 1) + 1) % 1;
  return layout.d / 2 - layout.d * progress;
}

function opacityAt(layout: Layout, angle: number) {
  const a = Math.abs(angle);
  if (a <= layout.u) return 1;
  if (a >= layout.u + 14) return 0;
  return (layout.u + 14 - a) / 14;
}

export function Hero() {
  const [layout, setLayout] = useState<Layout>(() => computeLayout());
  const viewRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<Array<HTMLDivElement | null>>([]);
  const paused = usePaused();
  const pausedRef = useRef(paused);
  const hoverRef = useRef(false);
  const visibleRef = useRef(true);
  const tiltRef = useRef({ x: -2, y: 0, tx: -2, ty: 0 });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const onResize = () => setLayout(computeLayout());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    observer.observe(view);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches) return;
    const onMove = (event: PointerEvent) => {
      const qx = (event.clientX / window.innerWidth - 0.5) * 2;
      const qy = (event.clientY / window.innerHeight - 0.5) * 2;
      tiltRef.current.tx = -3 - 3 * qy;
      tiltRef.current.ty = -6 * qx;
    };
    if (window.matchMedia('(hover: hover)').matches) {
      window.addEventListener('pointermove', onMove, { passive: true });
      return () => window.removeEventListener('pointermove', onMove);
    }
  }, []);

  useEffect(() => {
    const ring = ringRef.current;
    if (!ring) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let time = layout.dur * START;
    let speed = 1;
    const targetSpeed = () => (pausedRef.current || !visibleRef.current ? 0 : hoverRef.current ? 0.25 : 1);

    const apply = () => {
      const tilt = tiltRef.current;
      ring.style.transform = `translateZ(${layout.m - 330}px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`;
      cardsRef.current.forEach((card, index) => {
        if (!card) return;
        const angle = angleAt(layout, index, time);
        card.style.transform = `rotateY(${angle}deg) translateZ(${-layout.m}px)`;
        card.style.opacity = String(opacityAt(layout, angle));
      });
    };

    apply();

    const tick = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(64, now - last);
      last = now;
      const target = targetSpeed();
      speed += (target - speed) * 0.1;
      if (!reduced) time += dt * speed;

      const tilt = tiltRef.current;
      tilt.x += (tilt.tx - tilt.x) * 0.06;
      tilt.y += (tilt.ty - tilt.y) * 0.06;
      apply();
      raf = requestAnimationFrame(tick);
    };

    if (!reduced) raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [layout]);

  const ringHeight = layout.cw * 1.32 + 100;

  return (
    <section id="top" className="anc-hero">
      <div className="anc-hero-text">
        <h1 className="anc-hero-title">
          Every family has a story <span className="anc-gradient">worth sharing.</span>
        </h1>
        <p className="anc-hero-lead">
          Photos sit on phones. Stories stay in your head. Voices fade. This is where families share the
          moments that matter.
        </p>
        <div className="anc-hero-ctas">
          <a className="anc-btn-primary anc-btn-shadow" href="/signup">
            Share Your Story
            <span className="anc-arrow-tile" aria-hidden="true">
              →
            </span>
          </a>
          <a className="anc-btn-outline" href="#how">
            See how it works
          </a>
        </div>
      </div>

      <div
        ref={viewRef}
        className="anc-ring-view"
        style={
          {
            height: ringHeight,
            perspectiveOrigin: `50% ${layout.cw * 0.66 + 24}px`,
            ['--cw' as string]: `${layout.cw}px`,
          } as React.CSSProperties
        }
        data-ready="true"
        onPointerEnter={() => {
          hoverRef.current = true;
        }}
        onPointerLeave={() => {
          hoverRef.current = false;
        }}
      >
        <PauseButton />
        <div
          ref={ringRef}
          className="anc-ring"
          aria-hidden="true"
          style={{
            top: layout.cw * 0.66 + 24,
            transform: `translateZ(${layout.m - 330}px) rotateX(-2deg) rotateY(0deg)`,
          }}
        >
          {heroCards.map((card, index) => {
            const initialAngle = angleAt(layout, index, layout.dur * START);
            const size = {
              width: layout.cw,
              height: layout.cw * 1.32,
              left: -layout.cw / 2,
              top: (-layout.cw * 1.32) / 2,
            };
            return (
              <div
                key={index}
                ref={(el) => {
                  cardsRef.current[index] = el;
                }}
                className="anc-ring-card"
                style={
                  {
                    ...size,
                    ['--card' as string]: card.color,
                    ['--fg' as string]: card.fg,
                    transform: `rotateY(${initialAngle}deg) translateZ(${-layout.m}px)`,
                    opacity: opacityAt(layout, initialAngle),
                  } as React.CSSProperties
                }
              >
                {card.kind === 'photo' ? (
                  <div className="anc-photo-card">
                    <div className="anc-photo-inner">
                      <img className="anc-cover" src={card.src} alt="" draggable={false} loading={index < 4 ? 'eager' : 'lazy'} />
                      <div className="anc-chip-row">
                        <span className="anc-chip">
                          <span className="anc-chip-dot" />
                          <span>{card.label}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="anc-quote-card">
                    <div className="anc-quote-mark">“</div>
                    <div className="anc-quote-text">{card.text}</div>
                    <div className="anc-quote-by">
                      <span className="anc-quote-initial">{card.who.startsWith('Lord ') ? 'K' : card.who.charAt(0)}</span>
                      <span className="anc-quote-name">{card.who}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
