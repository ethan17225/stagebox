import { useEffect, useRef, type MutableRefObject } from 'react';
import { getFireStreakSpec } from '@/components/round/fireStreakConfig';
import {
  confettiBurstRef,
  mascotPopRef,
  roundBurstRef,
} from '@/stage/stageSignals';
import type { AppPhase } from '@/types/game';

export interface StageFxCanvasProps {
  phase: AppPhase;
  streak: number;
  teamColors: string[];
  reducedMotion: boolean;
  particleCountRef: MutableRefObject<number>;
}

type ParticleKind = 'circle' | 'star' | 'diamond' | 'ribbon' | 'streak' | 'ember';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  kind: ParticleKind;
  flipPhase: number;
  flipSpeed: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

interface Callout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

const MAX_PARTICLES = 280;
const CELEBRATION_PALETTE = ['#12B76A', '#FFB800', '#2E6BFF', '#FF5A5F', '#FF9F1C', '#EC4899', '#FFFFFF'];

function drawStar(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function StageFxCanvas({
  phase,
  streak,
  teamColors,
  reducedMotion,
  particleCountRef,
}: StageFxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  const streakRef = useRef(streak);
  const colorsRef = useRef(teamColors);
  const reducedRef = useRef(reducedMotion);

  phaseRef.current = phase;
  streakRef.current = streak;
  colorsRef.current = teamColors;
  reducedRef.current = reducedMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const particles: Particle[] = [];
    const shockwaves: Shockwave[] = [];
    const callouts: Callout[] = [];
    const delayedWaveTimers: number[] = [];

    let lastRoundSeq = roundBurstRef.seq;
    let lastConfettiSeq = confettiBurstRef.triggerSeq;
    let lastMascotSeq = mascotPopRef.seq;
    let emberAccum = 0;

    const pushParticle = (p: Particle) => {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      particles.push(p);
    };

    const spawnCorrectBurst = (burstStreak: number, points: number) => {
      const cx = width * 0.5;
      const cy = height * 0.22;
      const fireSpec = getFireStreakSpec(burstStreak);
      const count = reducedRef.current
        ? 8
        : Math.min(48, 24 + burstStreak * 3);
      const palette =
        burstStreak >= 3
          ? [fireSpec.palette.outer, fireSpec.palette.mid, '#FFD447', '#12B76A', '#FFFFFF']
          : ['#12B76A', '#FFB800', '#34D399', '#FFE680', '#FFFFFF'];

      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = reducedRef.current
          ? 80 + Math.random() * 60
          : 150 + Math.random() * 340;
        const kinds: ParticleKind[] = ['star', 'diamond', 'circle'];
        pushParticle({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 5 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 10,
          color: palette[i % palette.length],
          alpha: 1,
          life: 0,
          maxLife: reducedRef.current ? 0.32 : 0.65 + Math.random() * 0.35,
          gravity: 420,
          drag: 0.94,
          kind: kinds[i % kinds.length],
          flipPhase: 0,
          flipSpeed: 0,
        });
      }

      shockwaves.push({
        x: cx,
        y: cy,
        radius: 18,
        maxRadius: reducedRef.current ? 90 : 170 + Math.min(90, burstStreak * 10),
        color: burstStreak >= 3 ? fireSpec.palette.mid : '#12B76A',
        life: 0,
        maxLife: reducedRef.current ? 0.28 : 0.46,
        lineWidth: 6,
      });

      let label = `+${Math.max(1, points)}`;
      let calloutColor = '#12B76A';
      if (burstStreak >= 10) {
        label = `UNSTOPPABLE! +${points}`;
        calloutColor = '#FF3B1F';
      } else if (burstStreak >= 7) {
        label = `INFERNO! +${points}`;
        calloutColor = '#FF5A1F';
      } else if (burstStreak >= 5) {
        label = `ON FIRE! +${points}`;
        calloutColor = '#FF7A00';
      } else if (burstStreak >= 3) {
        label = `HOT! +${points}`;
        calloutColor = '#FFB800';
      } else if (points > 1) {
        label = `+${points}!`;
        calloutColor = '#FFB800';
      }

      callouts.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy,
        vy: reducedRef.current ? -20 : -92,
        text: label,
        color: calloutColor,
        life: 0,
        maxLife: reducedRef.current ? 0.5 : 0.92,
        scale: burstStreak >= 5 ? 1.24 : 1.05,
      });
    };

    const spawnPassBurst = () => {
      if (reducedRef.current) return;
      const cx = width * 0.46;
      const cy = height * 0.42;
      const palette = ['#FF9F1C', '#FBF7EE', '#FFD447'];
      for (let i = 0; i < 14; i += 1) {
        pushParticle({
          x: cx + (Math.random() - 0.3) * 120,
          y: cy + (Math.random() - 0.5) * 160,
          vx: -(240 + Math.random() * 260),
          vy: (Math.random() - 0.5) * 90,
          size: 10 + Math.random() * 14,
          rot: 0,
          vRot: 0,
          color: palette[i % palette.length],
          alpha: 0.92,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.16,
          gravity: 0,
          drag: 0.96,
          kind: i % 3 === 0 ? 'circle' : 'streak',
          flipPhase: 0,
          flipSpeed: 0,
        });
      }
    };

    const spawnAlphaBurst = (bonusPoints: number) => {
      const cx = width * 0.5;
      const cy = height * 0.25;
      const count = reducedRef.current ? 12 : 55;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.2;
        const speed = 180 + Math.random() * 380;
        pushParticle({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 120,
          size: 6 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 11,
          color: CELEBRATION_PALETTE[i % CELEBRATION_PALETTE.length],
          alpha: 1,
          life: 0,
          maxLife: reducedRef.current ? 0.38 : 1.05 + Math.random() * 0.4,
          gravity: 340,
          drag: 0.96,
          kind: i % 2 === 0 ? 'star' : 'diamond',
          flipPhase: 0,
          flipSpeed: 0,
        });
      }
      callouts.push({
        x: cx,
        y: cy,
        vy: reducedRef.current ? -16 : -70,
        text: `A→Z BONUS! +${bonusPoints}`,
        color: '#FFB800',
        life: 0,
        maxLife: 1.25,
        scale: 1.28,
      });
    };

    const launchConfettiWave = (waveCount: number) => {
      const palette =
        colorsRef.current.length > 0
          ? [...colorsRef.current, '#FFB800', '#FFFFFF']
          : CELEBRATION_PALETTE;
      const perSide = Math.floor(waveCount / 2);
      for (let side = 0; side < 2; side += 1) {
        const fromLeft = side === 0;
        const originX = fromLeft ? 24 : width - 24;
        const originY = height - 24;
        for (let i = 0; i < perSide; i += 1) {
          const baseAngle = fromLeft ? -Math.PI * 0.34 : -Math.PI * 0.66;
          const spread = (Math.random() - 0.5) * 0.72;
          const speed = 420 + Math.random() * 520;
          const kindRoll = i % 5;
          const kind: ParticleKind =
            kindRoll === 0 ? 'star' : kindRoll === 1 ? 'circle' : 'ribbon';
          pushParticle({
            x: originX,
            y: originY,
            vx: Math.cos(baseAngle + spread) * speed,
            vy: Math.sin(baseAngle + spread) * speed,
            size: kind === 'ribbon' ? 8 + Math.random() * 6 : 5 + Math.random() * 4,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 9,
            color: palette[i % palette.length],
            alpha: 1,
            life: 0,
            maxLife: 2.3 + Math.random() * 1.4,
            gravity: 540,
            drag: 0.985,
            kind,
            flipPhase: Math.random() * Math.PI * 2,
            flipSpeed: 4 + Math.random() * 6,
          });
        }
      }
    };

    const spawnConfettiCannons = () => {
      if (reducedRef.current) {
        launchConfettiWave(24);
        return;
      }
      launchConfettiWave(84);
      const t = window.setTimeout(() => {
        launchConfettiWave(76);
      }, 360);
      delayedWaveTimers.push(t);
    };

    const spawnMascotPop = (x: number, y: number, color: string) => {
      const count = reducedRef.current ? 5 : 14;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
        const speed = 90 + Math.random() * 190;
        pushParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 8,
          color: i % 3 === 0 ? '#FFD447' : i % 3 === 1 ? '#FFFFFF' : color,
          alpha: 1,
          life: 0,
          maxLife: reducedRef.current ? 0.28 : 0.55 + Math.random() * 0.22,
          gravity: 280,
          drag: 0.93,
          kind: i % 2 === 0 ? 'star' : 'circle',
          flipPhase: 0,
          flipSpeed: 0,
        });
      }
      shockwaves.push({
        x,
        y,
        radius: 16,
        maxRadius: 68,
        color,
        life: 0,
        maxLife: 0.34,
        lineWidth: 4,
      });
    };

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Poll signal refs without React re-renders
      if (roundBurstRef.seq !== lastRoundSeq) {
        lastRoundSeq = roundBurstRef.seq;
        if (roundBurstRef.kind === 'CORRECT') {
          spawnCorrectBurst(roundBurstRef.streak, roundBurstRef.points);
        } else if (roundBurstRef.kind === 'PASS') {
          spawnPassBurst();
        } else if (roundBurstRef.kind === 'ALPHA') {
          spawnAlphaBurst(roundBurstRef.points);
        }
      }

      if (confettiBurstRef.triggerSeq !== lastConfettiSeq) {
        lastConfettiSeq = confettiBurstRef.triggerSeq;
        spawnConfettiCannons();
      }

      if (mascotPopRef.seq !== lastMascotSeq) {
        lastMascotSeq = mascotPopRef.seq;
        spawnMascotPop(mascotPopRef.x, mascotPopRef.y, mascotPopRef.color);
      }

      // Edge-rail fire streak embers during active round
      if (
        phaseRef.current === 'ROUND_ACTIVE' &&
        streakRef.current >= 2 &&
        !reducedRef.current
      ) {
        const spec = getFireStreakSpec(streakRef.current);
        const rate = 6 + spec.tier * 6;
        emberAccum += dt * rate;
        while (emberAccum >= 1) {
          emberAccum -= 1;
          const onLeft = Math.random() < 0.5;
          const edgeBand = Math.min(110, width * 0.14);
          const x = onLeft
            ? 10 + Math.random() * edgeBand
            : width - 10 - Math.random() * edgeBand;
          const pal = [spec.palette.outer, spec.palette.mid, spec.palette.core];
          pushParticle({
            x,
            y: height + 10,
            vx: (Math.random() - 0.5) * 44,
            vy: -(110 + Math.random() * 140 + spec.tier * 28),
            size: 3.5 + Math.random() * (3 + spec.tier),
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 4,
            color: pal[Math.floor(Math.random() * pal.length)],
            alpha: 0.9,
            life: 0,
            maxLife: 1.0 + Math.random() * 0.85,
            gravity: -28,
            drag: 0.99,
            kind: 'ember',
            flipPhase: Math.random() * Math.PI * 2,
            flipSpeed: 3.5,
          });
        }
      } else {
        emberAccum = 0;
      }

      ctx.clearRect(0, 0, width, height);

      // Update & draw shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
        const s = shockwaves[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          shockwaves.splice(i, 1);
          continue;
        }
        const t = s.life / s.maxLife;
        const ease = 1 - (1 - t) * (1 - t);
        const r = s.radius + (s.maxRadius - s.radius) * ease;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.lineWidth * (1 - t * 0.65);
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Update & draw particles
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.gravity * dt;
        if (p.kind === 'ember') {
          p.flipPhase += p.flipSpeed * dt;
          p.vx += Math.sin(p.flipPhase) * 28 * dt;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        const lifeT = p.life / p.maxLife;
        const alpha = p.alpha * (lifeT > 0.7 ? Math.max(0, 1 - (lifeT - 0.7) / 0.3) : 1);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.kind === 'star') {
          drawStar(ctx, p.size);
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#1B1A24';
          ctx.stroke();
        } else if (p.kind === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.72, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.72, 0);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#1B1A24';
          ctx.stroke();
        } else if (p.kind === 'ribbon') {
          p.flipPhase += p.flipSpeed * dt;
          const sx = Math.max(0.2, Math.abs(Math.cos(p.flipPhase)));
          ctx.scale(sx, 1);
          ctx.fillRect(-p.size * 0.55, -p.size * 0.28, p.size * 1.1, p.size * 0.56);
          ctx.lineWidth = 1.1;
          ctx.strokeStyle = 'rgba(27,26,36,0.5)';
          ctx.strokeRect(-p.size * 0.55, -p.size * 0.28, p.size * 1.1, p.size * 0.56);
        } else if (p.kind === 'streak') {
          ctx.fillRect(-p.size * 1.1, -2.5, p.size * 2.2, 5);
        } else if (p.kind === 'ember') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.58, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#1B1A24';
          ctx.stroke();
        }
        ctx.restore();
      }

      // Update & draw comic callouts
      for (let i = callouts.length - 1; i >= 0; i -= 1) {
        const c = callouts[i];
        c.life += dt;
        if (c.life >= c.maxLife) {
          callouts.splice(i, 1);
          continue;
        }
        const t = c.life / c.maxLife;
        c.y += c.vy * dt;
        c.vy *= Math.pow(0.95, dt * 60);
        const popScale = t < 0.16 ? 0.5 + (t / 0.16) * 0.68 : 1.18 - Math.min(0.18, (t - 0.16) * 0.5);
        const alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(c.x, c.y);
        ctx.scale(c.scale * popScale, c.scale * popScale);
        ctx.font = '800 32px "Bricolage Grotesque", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1B1A24';
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
      }

      particleCountRef.current = particles.length + shockwaves.length + callouts.length;
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      for (const t of delayedWaveTimers) window.clearTimeout(t);
      particleCountRef.current = 0;
    };
  }, [particleCountRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[25]"
      data-testid="stage-fx-canvas"
    />
  );
}
