import React, { useEffect, useRef, useState } from 'react';

export type OrbState = 'idle' | 'listening' | 'processing' | 'responding';

interface VoiceOrbProps {
  state?: OrbState;
  size?: number;
  audioLevel?: number;
}

const FILAMENT_COLORS = [
  { r: 52, g: 211, b: 153 },  // #34d399
  { r: 16, g: 185, b: 129 },  // #10b981
  { r: 134, g: 239, b: 172 }, // #86efac
  { r: 74, g: 222, b: 128 },  // #4ade80
  { r: 236, g: 253, b: 245 }, // #ecfdf5
  { r: 22, g: 101, b: 52 },   // #166534
];

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  state = 'idle',
  size = 280,
  audioLevel = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<OrbState>(state);
  const audioRef = useRef<number>(audioLevel);
  const hoverRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    audioRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let animId = 0;
    let t = 0;

    // 22 3D-projected orbital filaments
    const filaments = Array.from({ length: 22 }, (_, i) => ({
      tiltX: (i / 22) * Math.PI + (i % 3) * 0.27,
      tiltY: (i * 0.6180339887) * Math.PI * 2,
      speed: (0.35 + (i % 5) * 0.14) * (i % 2 === 0 ? 1 : -1),
      phase: (i / 22) * Math.PI * 2,
      width: 0.8 + (i % 5) * 0.42,
      opacity: 0.14 + (i % 4) * 0.09,
      radiusScale: 0.88 + (i % 4) * 0.06,
      color: FILAMENT_COLORS[i % FILAMENT_COLORS.length],
    }));

    // 6 escaping outer energy wisps
    const wisps = Array.from({ length: 6 }, (_, i) => ({
      angle: (i / 6) * Math.PI * 2,
      speed: 0.25 + (i % 3) * 0.12,
      curl: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 3) * 0.2),
      opacity: 0.16 + (i % 3) * 0.06,
    }));

    // 30 orbiting micro-particles
    const particles = Array.from({ length: 30 }, (_, i) => ({
      orbitTilt: (i / 30) * Math.PI,
      angle: (i / 30) * Math.PI * 2,
      speed: 0.4 + (i % 6) * 0.18,
      radiusScale: 0.72 + (i % 5) * 0.09,
      size: 0.9 + (i % 3) * 0.65,
      alpha: 0.35 + (i % 4) * 0.15,
    }));

    const render = () => {
      const current = stateRef.current;
      const lvl = Math.max(0, Math.min(1, audioRef.current));
      const hoverBoost = hoverRef.current.active ? 1.35 : 1.0;

      const speedMul =
        (current === 'processing'
          ? 2.35
          : current === 'listening'
          ? 1.55 + lvl * 1.1
          : current === 'responding'
          ? 1.45
          : 0.75) * hoverBoost;

      t += 0.016 * speedMul;

      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const cx = size / 2 + hoverRef.current.x * 4;
      const cy = size / 2 + hoverRef.current.y * 4;
      const baseR = size * 0.31;
      const expand =
        current === 'listening'
          ? 1 + lvl * 0.16 + Math.sin(t * 2.2) * 0.03
          : current === 'processing'
          ? 0.94 + Math.sin(t * 3.0) * 0.025
          : current === 'responding'
          ? 1 + Math.sin(t * 2.1) * 0.045
          : 1 + Math.sin(t * 1.1) * 0.025;
      const r = baseR * expand;

      // 1. Soft outer emerald-olive ambient glow (transparent edges)
      const outerGlow = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 1.55);
      outerGlow.addColorStop(0, 'rgba(52, 211, 153, 0.24)');
      outerGlow.addColorStop(0.42, 'rgba(16, 185, 129, 0.12)');
      outerGlow.addColorStop(0.75, 'rgba(22, 101, 52, 0.05)');
      outerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // 2. Luminous Inner Plasma Core with subtle horizontal wave distortion
      const coreR = r * (current === 'processing' ? 0.36 : 0.42);
      ctx.save();
      ctx.beginPath();
      const corePts = 48;
      for (let i = 0; i <= corePts; i++) {
        const a = (i / corePts) * Math.PI * 2;
        const distort =
          Math.sin(a * 3 + t * 2.5) * (coreR * 0.08) +
          Math.cos(a * 5 - t * 1.8) * (coreR * 0.04);
        const px = cx + Math.cos(a) * (coreR + distort);
        const py = cy + Math.sin(a) * (coreR + distort * 0.7);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 1.1);
      coreGrad.addColorStop(0, 'rgba(236, 253, 245, 0.92)');
      coreGrad.addColorStop(0.32, 'rgba(134, 239, 172, 0.65)');
      coreGrad.addColorStop(0.7, 'rgba(16, 185, 129, 0.25)');
      coreGrad.addColorStop(1, 'rgba(22, 101, 52, 0)');
      ctx.fillStyle = coreGrad;
      ctx.fill();
      ctx.restore();

      // 3. Swirling 3D Spherical Energy Filaments
      const steps = 54;
      for (let f = 0; f < filaments.length; f++) {
        const fil = filaments[f];
        const rotY = fil.tiltY + t * fil.speed;
        const rotX = fil.tiltX + Math.sin(t * 0.4 + fil.phase) * 0.25;
        const cosX = Math.cos(rotX);
        const sinX = Math.sin(rotX);
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);

        const filR = r * fil.radiusScale;
        const { r: cr, g: cg, b: cb } = fil.color;
        const dynAlpha = Math.min(
          0.65,
          fil.opacity * (current === 'listening' ? 1.25 + lvl * 0.4 : 1)
        );

        ctx.save();
        ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${dynAlpha.toFixed(3)})`;
        ctx.lineWidth = fil.width;
        ctx.shadowColor = `rgba(${cr}, ${cg}, ${cb}, 0.75)`;
        ctx.shadowBlur = 10;
        ctx.beginPath();

        // Draw an arc (~240 deg) wrapping around the 3D sphere
        const arcSpan = Math.PI * 1.35;
        const startA = fil.phase + t * fil.speed * 1.3;
        for (let s = 0; s <= steps; s++) {
          const theta = startA + (s / steps) * arcSpan;
          const ripple =
            current === 'listening'
              ? Math.sin(theta * 4 + t * 3) * (2.5 + lvl * 5)
              : current === 'responding'
              ? Math.sin(theta * 3 - t * 2.5) * 2.5
              : Math.sin(theta * 2 + t) * 1.2;

          const rr = filR + ripple;
          const x0 = Math.cos(theta) * rr;
          const y0 = Math.sin(theta) * rr;
          const z0 = Math.sin(theta * 2 + t * 0.7) * (rr * 0.14);

          // Rotate around X then Y
          const y1 = y0 * cosX - z0 * sinX;
          const z1 = y0 * sinX + z0 * cosX;
          const x2 = x0 * cosY + z1 * sinY;

          const px = cx + x2;
          const py = cy + y1;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 4. Escaping Energy Wisps curling just beyond the sphere edge
      for (let w = 0; w < wisps.length; w++) {
        const wisp = wisps[w];
        const baseA = wisp.angle + t * wisp.speed;
        const startR = r * 0.94;
        const endR = r * (1.22 + Math.sin(t * 1.5 + w) * 0.08);
        const x1 = cx + Math.cos(baseA) * startR;
        const y1 = cy + Math.sin(baseA) * startR;
        const ctrlA = baseA + wisp.curl * 0.35;
        const ctrlR = (startR + endR) * 0.55;
        const cx1 = cx + Math.cos(ctrlA) * ctrlR;
        const cy1 = cy + Math.sin(ctrlA) * ctrlR;
        const x2 = cx + Math.cos(baseA + wisp.curl * 0.6) * endR;
        const y2 = cy + Math.sin(baseA + wisp.curl * 0.6) * endR;

        const wGrad = ctx.createLinearGradient(x1, y1, x2, y2);
        wGrad.addColorStop(0, `rgba(134, 239, 172, ${wisp.opacity.toFixed(3)})`);
        wGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');

        ctx.strokeStyle = wGrad;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(cx1, cy1, x2, y2);
        ctx.stroke();
      }

      // 5. Rhythmic radial waves for responding / listening
      if (current === 'responding' || current === 'listening') {
        const waveCount = 2;
        for (let i = 0; i < waveCount; i++) {
          const phase = (t * 0.55 + i / waveCount) % 1;
          const waveR = r * (0.95 + phase * 0.42);
          const alpha = (1 - phase) * 0.25;
          ctx.strokeStyle = `rgba(134, 239, 172, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 6. Fine Orbiting Micro-Particles
      for (let p = 0; p < particles.length; p++) {
        const pt = particles[p];
        const a = pt.angle + t * pt.speed;
        const pr = r * pt.radiusScale;
        const px = cx + Math.cos(a) * pr;
        const py = cy + Math.sin(a) * pr * Math.cos(pt.orbitTilt);
        ctx.fillStyle = `rgba(236, 253, 245, ${pt.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [size]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    hoverRef.current = { active: true, x: nx, y: ny };
    setTilt({ x: nx * 5, y: ny * 5 });
  };

  const handleMouseLeave = () => {
    hoverRef.current = { active: false, x: 0, y: 0 };
    setTilt({ x: 0, y: 0 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        width: size,
        height: size,
        transform: `perspective(700px) rotateX(${-tilt.y}deg) rotateY(${tilt.x}deg)`,
        transition: 'transform 0.25s ease-out',
      }}
      className="relative flex items-center justify-center select-none"
      aria-label={`AI Voice Orb (${state})`}
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="block pointer-events-none"
      />
    </div>
  );
};
