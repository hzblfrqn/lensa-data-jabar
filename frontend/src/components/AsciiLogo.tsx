"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";

interface HalftoneCell {
  x: number;
  y: number;
  baseRadius: number;
  r: number;
  g: number;
  b: number;
  a: number;
}

const CANVAS_SIZE = 288;
const GRID_STEP = 4.6;
const LENS_RADIUS = 38;
const LENS_FEATHER = 28;

// Crop margin transparan secara simetris agar seluruh logo + tulisan "LENSA DATA JABAR" (bbox 412..1640, 193..1856 pada 2048x2048) tampil utuh
const SRC_CROP_X = 128;
const SRC_CROP_Y = 128;
const SRC_CROP_SIZE = 1792;

export default function AsciiLogo() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenImgRef = useRef<HTMLCanvasElement | null>(null);
  const revealCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cellsRef = useRef<HalftoneCell[]>([]);
  const rafRef = useRef<number | null>(null);

  const stateRef = useRef({
    hovered: false,
    hoverProgress: 0,
    targetX: CANVAS_SIZE / 2,
    targetY: CANVAS_SIZE / 2,
    currentX: CANVAS_SIZE / 2,
    currentY: CANVAS_SIZE / 2,
    ready: false,
  });

  const [isReady, setIsReady] = useState(false);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const offscreen = offscreenImgRef.current;
    if (!canvas || !offscreen) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const s = stateRef.current;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    const p = s.hoverProgress;

    // Saat diam (tidak hover): tampilkan logo asli HD penuh
    if (p <= 0.002) {
      ctx.drawImage(offscreen, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.restore();
      return;
    }

    // 1. Gambar logo asli HD di luar kursor, dan pudarkan secara radial lembut tepat di bawah kursor
    ctx.save();
    const revealCanvas = revealCanvasRef.current;
    const rCtx = revealCanvas?.getContext("2d");
    if (revealCanvas && rCtx) {
      rCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rCtx.globalCompositeOperation = "source-over";
      rCtx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      rCtx.drawImage(offscreen, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      rCtx.globalCompositeOperation = "destination-out";

      const grad = rCtx.createRadialGradient(
        s.currentX,
        s.currentY,
        LENS_RADIUS * 0.55,
        s.currentX,
        s.currentY,
        LENS_RADIUS + LENS_FEATHER
      );
      grad.addColorStop(0, `rgba(0, 0, 0, ${p})`);
      grad.addColorStop(0.55, `rgba(0, 0, 0, ${p * 0.85})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      rCtx.fillStyle = grad;
      rCtx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      ctx.drawImage(revealCanvas, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
    ctx.restore();

    // 2. Gambar grid Halftone 45° HD tepat di area kursor (dengan transisi mengecil mulus ke tepi)
    const cells = cellsRef.current;
    const innerR = LENS_RADIUS * 0.65;
    const outerR = LENS_RADIUS + LENS_FEATHER * 1.1;

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const dx = cell.x - s.currentX;
      const dy = cell.y - s.currentY;
      const dist = Math.hypot(dx, dy);

      // Faktor visibilitas dot: 1 di dalam pusat kursor, 0 di luar area hover
      let lensMask = 0;
      if (dist <= innerR) {
        lensMask = 1;
      } else if (dist < outerR) {
        const t = 1 - (dist - innerR) / (outerR - innerR);
        lensMask = t * t * (3 - 2 * t);
      }

      const factor = lensMask * p;
      if (factor <= 0.03) continue;

      const radius = cell.baseRadius * (0.25 + 0.75 * factor);
      if (radius <= 0.25) continue;

      const alpha = Math.min(1, cell.a * factor);
      ctx.fillStyle = `rgba(${cell.r}, ${cell.g}, ${cell.b}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(cell.x, cell.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }, []);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;

    const tick = () => {
      const s = stateRef.current;
      const targetProgress = s.hovered ? 1 : 0;

      s.hoverProgress += (targetProgress - s.hoverProgress) * 0.14;
      s.currentX += (s.targetX - s.currentX) * 0.18;
      s.currentY += (s.targetY - s.currentY) * 0.18;

      if (Math.abs(targetProgress - s.hoverProgress) < 0.002) {
        s.hoverProgress = targetProgress;
      }

      drawFrame();

      const stillMoving =
        Math.abs(targetProgress - s.hoverProgress) > 0.002 ||
        (s.hovered &&
          (Math.abs(s.targetX - s.currentX) > 0.3 ||
            Math.abs(s.targetY - s.currentY) > 0.3));

      if (stillMoving) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [drawFrame]);

  useEffect(() => {
    let cancelled = false;
    const img = new window.Image();
    img.src = "/logo.png";

    img.onload = () => {
      if (cancelled) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = Math.round(CANVAS_SIZE * dpr);
      canvas.height = Math.round(CANVAS_SIZE * dpr);

      // Siapkan offscreen canvas HD untuk rendering logo asli
      const offscreen = document.createElement("canvas");
      offscreen.width = Math.round(CANVAS_SIZE * dpr);
      offscreen.height = Math.round(CANVAS_SIZE * dpr);
      const offCtx = offscreen.getContext("2d");
      if (!offCtx) return;

      offCtx.imageSmoothingEnabled = true;
      offCtx.imageSmoothingQuality = "high";
      offCtx.drawImage(
        img,
        SRC_CROP_X,
        SRC_CROP_Y,
        SRC_CROP_SIZE,
        SRC_CROP_SIZE,
        0,
        0,
        offscreen.width,
        offscreen.height
      );
      offscreenImgRef.current = offscreen;

      const revealCanvas = document.createElement("canvas");
      revealCanvas.width = Math.round(CANVAS_SIZE * dpr);
      revealCanvas.height = Math.round(CANVAS_SIZE * dpr);
      revealCanvasRef.current = revealCanvas;

      // Sample pixel pada resolusi 1x untuk membangun grid halftone 45 derajat
      const sampleCanvas = document.createElement("canvas");
      sampleCanvas.width = CANVAS_SIZE;
      sampleCanvas.height = CANVAS_SIZE;
      const sampleCtx = sampleCanvas.getContext("2d");
      if (!sampleCtx) return;

      sampleCtx.imageSmoothingEnabled = true;
      sampleCtx.imageSmoothingQuality = "high";
      sampleCtx.drawImage(
        img,
        SRC_CROP_X,
        SRC_CROP_Y,
        SRC_CROP_SIZE,
        SRC_CROP_SIZE,
        0,
        0,
        CANVAS_SIZE,
        CANVAS_SIZE
      );
      const { data } = sampleCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Bangun grid 45 derajat (diamond halftone matrix)
      const cells: HalftoneCell[] = [];
      const cx = CANVAS_SIZE / 2;
      const cy = CANVAS_SIZE / 2;
      const cos45 = Math.SQRT1_2;
      const sin45 = Math.SQRT1_2;
      const halfSpan = CANVAS_SIZE * 0.78;

      for (let gy = -halfSpan; gy <= halfSpan; gy += GRID_STEP) {
        for (let gx = -halfSpan; gx <= halfSpan; gx += GRID_STEP) {
          const x = cx + gx * cos45 - gy * sin45;
          const y = cy + gx * sin45 + gy * cos45;

          if (x < 1 || x >= CANVAS_SIZE - 1 || y < 1 || y >= CANVAS_SIZE - 1) {
            continue;
          }

          // Average sampling 3x3 untuk anti-aliasing halus pada garis tipis
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let aSum = 0;
          let count = 0;

          const px = Math.round(x);
          const py = Math.round(y);

          for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              const sx = px + ox;
              const sy = py + oy;
              if (sx < 0 || sx >= CANVAS_SIZE || sy < 0 || sy >= CANVAS_SIZE) {
                continue;
              }
              const idx = (sy * CANVAS_SIZE + sx) * 4;
              const a = data[idx + 3];
              aSum += a;
              if (a > 0) {
                rSum += data[idx] * a;
                gSum += data[idx + 1] * a;
                bSum += data[idx + 2] * a;
              }
              count++;
            }
          }

          const avgAlpha = aSum / count / 255;
          if (avgAlpha < 0.08) continue;

          const r = aSum > 0 ? Math.round(rSum / aSum) : 11;
          const g = aSum > 0 ? Math.round(gSum / aSum) : 37;
          const b = aSum > 0 ? Math.round(bSum / aSum) : 69;

          // Deteksi warna emas aksen (R tinggi, G sedang-tinggi, B rendah)
          const isAccent = r > 155 && g > 110 && r - b > 70;

          // Hitung ukuran dot proporsional terhadap densitas warna/opasitas
          const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const inkWeight = isAccent
            ? 0.92
            : Math.max(0.45, 1 - luminance * 0.55);
          const baseRadius =
            GRID_STEP * 0.47 * Math.pow(avgAlpha, 0.72) * inkWeight;

          cells.push({
            x,
            y,
            baseRadius,
            r,
            g,
            b,
            a: Math.min(1, avgAlpha * 1.1),
          });
        }
      }

      cellsRef.current = cells;
      stateRef.current.ready = true;
      setIsReady(true);
      drawFrame();
    };

    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [drawFrame]);

  const updatePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = CANVAS_SIZE / rect.width;
    const scaleY = CANVAS_SIZE / rect.height;
    stateRef.current.targetX = (e.clientX - rect.left) * scaleX;
    stateRef.current.targetY = (e.clientY - rect.top) * scaleY;
    stateRef.current.hovered = true;
    startLoop();
  };

  const handlePointerLeave = () => {
    stateRef.current.hovered = false;
    startLoop();
  };

  return (
    <div
      role="img"
      aria-label="Lensa Data Jabar"
      onPointerEnter={updatePointer}
      onPointerMove={updatePointer}
      onPointerLeave={handlePointerLeave}
      className="relative h-64 w-64 cursor-crosshair select-none sm:h-72 sm:w-72"
    >
      {/* Fallback sebelum canvas siap */}
      {!isReady && (
        <Image
          src="/logo.png"
          alt="Lensa Data Jabar"
          width={288}
          height={288}
          className="h-full w-full object-contain drop-shadow-sm"
          priority
        />
      )}

      <canvas
        ref={canvasRef}
        className={`h-full w-full drop-shadow-sm transition-opacity duration-300 ${
          isReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
