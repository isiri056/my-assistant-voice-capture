import React, { useEffect, useRef, useState } from 'react';

export type OrbState = 'idle' | 'listening' | 'processing' | 'responding';

interface VoiceOrbProps {
  state?: OrbState;
  size?: number;
}

export const VoiceOrb: React.FC<VoiceOrbProps> = ({ state = 'idle', size = 260 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const stateRef = useRef<OrbState>(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let animId = 0;
    let t = 0;

    const particles = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2,
      radius: 0.56 + (i % 5) * 0.06,
      speed: 0.004 + (i % 4) * 0.002,
      size: 1.2 + (i % 3) * 0.7,
      alpha: 0.35 + (i % 4) * 0.15,
    }));

    const render = () => {
      const current = stateRef.current;
      const speedMul =
        current === 'processing' ? 2.2 : current === 'listening' ? 1.6 : current === 'responding' ? 1.4 : 0.8;
      t += 0.018 * speedMul;

      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * 0.31;

      const breathe =
        current === 'listening'
          ? Math.sin(t * 2.4) * 8 + Math.cos(t * 3.8) * 4
          : current === 'responding'
          ? Math.sin(t * 2.0) * 6
          : Math.sin(t) * 3.5;

      const r = baseR + breathe;

      // Outer ambient halo
      const halo = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.65);
      halo.addColorStop(0, 'rgba(164, 173, 138, 0.32)');
      halo.addColorStop(0.45, 'rgba(120, 132, 90, 0.16)');
      halo.addColorStop(0.75, 'rgba(214, 184, 122, 0.08)');
      halo.addColorStop(1, 'rgba(18, 21, 15, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // Rhythmic wave rings for listening / responding
      if (current === 'listening' || current === 'responding' || current === 'processing') {
        const ringCount = current === 'responding' ? 3 : 2;
        for (let i = 0; i < ringCount; i++) {
          const phase = (t * 0.6 + i / ringCount) % 1;
          const ringR = r * (1.02 + phase * 0.45);
          const alpha = (1 - phase) * 0.35;
          ctx.strokeStyle =
            i % 2 === 0
              ? `rgba(164, 173, 138, ${alpha.toFixed(3)})`
              : `rgba(214, 184, 122, ${(alpha * 0.8).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Main spherical orb with fluid distortion
      ctx.save();
      ctx.beginPath();
      const points = 72;
      for (let i = 0; i <= points; i++) {
        const a = (i / points) * Math.PI * 2;
        const distortAmp =
          current === 'listening' ? 4.2 : current === 'responding' ? 3.2 : current === 'processing' ? 2.5 : 1.4;
        const wave =
          Math.sin(a * 3 + t * 1.7) * distortAmp +
          Math.cos(a * 5 - t * 1.2) * (distortAmp * 0.5);
        const px = cx + Math.cos(a) * (r + wave);
        const py = cy + Math.sin(a) * (r + wave);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const sphereGrad = ctx.createRadialGradient(
        cx - r * 0.32,
        cy - r * 0.32,
        r * 0.1,
        cx + r * 0.15,
        cy + r * 0.2,
        r * 1.15
      );
      sphereGrad.addColorStop(0, '#F2EEE4');
      sphereGrad.addColorStop(0.25, '#A4AD8A');
      sphereGrad.addColorStop(0.6, '#5D6844');
      sphereGrad.addColorStop(0.88, '#24291E');
      sphereGrad.addColorStop(1, '#141710');
      ctx.fillStyle = sphereGrad;
      ctx.fill();

      // Subtle golden rim light
      ctx.strokeStyle = 'rgba(214, 184, 122, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Orbiting particles
      particles.forEach((p, idx) => {
        p.angle += p.speed * speedMul;
        const orbitR = r * (p.radius + 0.55);
        const px = cx + Math.cos(p.angle) * orbitR;
        const py = cy + Math.sin(p.angle * 1.1 + idx) * (orbitR * 0.72);
        ctx.fillStyle =
          idx % 3 === 0
            ? `rgba(214, 184, 122, ${p.alpha})`
            : `rgba(242, 238, 228, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [size]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: ny * -12, y: nx * 12 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      style={{
        width: size,
        height: size,
        transform: `perspective(700px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
      }}
      className="relative flex items-center justify-center transition-transform duration-200 ease-out select-none"
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="block" />
    </div>
  );
};
