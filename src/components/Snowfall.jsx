import { useEffect, useRef } from 'react';

export default function Snowfall() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const flakes = [];
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let frame = 0;
    let lastTime = 0;
    let elapsed = 0;

    const makeFlake = (spread = false) => ({
      x: Math.random() * width,
      y: spread ? Math.random() * height : -4 - Math.random() * 20,
      size: 1.2 + Math.random() * 2.3,
      speed: 0.35 + Math.random() * 0.7,
      sway: 0.35 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.38 + Math.random() * 0.48,
    });

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      if (!flakes.length && width && height) {
        for (let index = 0; index < Math.min(60, Math.max(28, Math.round(width / 18))); index += 1) {
          flakes.push(makeFlake(true));
        }
      }
    };

    const animate = (time) => {
      const step = lastTime ? Math.min((time - lastTime) / 16.67, 2) : 1;
      lastTime = time;
      elapsed += step;
      context.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.y += flake.speed * step;
        flake.x += Math.sin(elapsed * 0.018 + flake.phase) * flake.sway * 0.12 * step;
        if (flake.y > height + 5) Object.assign(flake, makeFlake());
        if (flake.x < -5) flake.x = width + 4;
        if (flake.x > width + 5) flake.x = -4;
        context.beginPath();
        context.fillStyle = `rgba(255, 254, 250, ${flake.opacity})`;
        context.shadowColor = 'rgba(129, 48, 65, .35)';
        context.shadowBlur = 3;
        context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2);
        context.fill();
      }
      frame = window.requestAnimationFrame(animate);
    };

    resize();
    window.addEventListener('resize', resize);
    frame = window.requestAnimationFrame(animate);
    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(frame);
      flakes.length = 0;
    };
  }, []);

  return <canvas ref={canvasRef} className="page-snow" aria-hidden="true" />;
}
