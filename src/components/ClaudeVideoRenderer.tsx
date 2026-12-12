/**
 * ClaudeVideoRenderer
 *
 * Plays a Stage-4 ClaudeComposition on an HTML5 Canvas in real time, and
 * records it via MediaRecorder (video/webm) to save directly into the brand's
 * Media Library.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClaudeComposition, CompositionScene } from '../services/videoPipelineApi';
import { mediaApi } from '../services/mediaLibrary';
import { Button } from './ui';
import { Play, Pause, RotateCcw, Film, Loader2, CheckCircle2 } from 'lucide-react';

interface Props {
  brandId: string;
  title: string;
  composition: ClaudeComposition;
  onRendered: (result: { videoUrl: string; mediaAssetId: string }) => void;
  onError: (message: string) => void;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

const wrapLines = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] => {
  const words = (text || '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
};

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const drawFrame = (
  ctx: CanvasRenderingContext2D,
  comp: ClaudeComposition,
  scene: CompositionScene,
  sceneProgress: number,
  globalProgress: number,
  images: Map<string, HTMLImageElement>
) => {
  const { width, height } = comp;
  const ease = easeOutCubic(Math.min(1, sceneProgress * 1.4));

  // 1. Background gradient
  const [c1, c2] = Array.isArray(scene.bgGradient) && scene.bgGradient.length >= 2
    ? scene.bgGradient
    : ['#0f172a', '#1e1b4b'];
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow
  const accent = scene.accentColor || '#6366f1';
  ctx.save();
  ctx.globalAlpha = 0.22;
  const rad = ctx.createRadialGradient(width * 0.5, height * 0.38, 20, width * 0.5, height * 0.38, width * 0.65);
  rad.addColorStop(0, accent);
  rad.addColorStop(1, 'transparent');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Transition offset
  ctx.save();
  if (scene.transition === 'slide_left' && sceneProgress < 0.15) {
    const p = 1 - sceneProgress / 0.15;
    ctx.translate(width * 0.25 * p, 0);
    ctx.globalAlpha = 1 - p * 0.8;
  } else if (scene.transition === 'slide_up' && sceneProgress < 0.15) {
    const p = 1 - sceneProgress / 0.15;
    ctx.translate(0, height * 0.15 * p);
    ctx.globalAlpha = 1 - p * 0.8;
  } else if (sceneProgress < 0.12) {
    ctx.globalAlpha = sceneProgress / 0.12;
  }

  const isPortrait = height > width;
  const padX = Math.round(width * 0.08);

  // 2. Badge pill
  let topCursor = Math.round(height * 0.08);
  if (scene.badge) {
    ctx.font = `600 ${Math.round(width * 0.026)}px Inter, system-ui, sans-serif`;
    const bw = ctx.measureText(scene.badge).width + 36;
    const bh = Math.round(width * 0.052);
    const bx = (width - bw) / 2;
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, bx, topCursor, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.badge, width / 2, topCursor + bh / 2);
    topCursor += bh + Math.round(height * 0.025);
  }

  // 3. Headline & Subtext
  const hasScreen = Boolean(scene.screenImageUrl);
  const textCenterY = hasScreen ? topCursor + Math.round(height * 0.04) : Math.round(height * 0.38);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const headlineSize = Math.round(width * (isPortrait ? 0.064 : 0.046));
  ctx.font = `700 ${headlineSize}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#ffffff';
  const hLines = wrapLines(ctx, scene.headline || '', width - padX * 2);
  let y = textCenterY + (1 - ease) * 24;
  for (const line of hLines) {
    ctx.fillText(line, width / 2, y);
    y += headlineSize * 1.18;
  }

  if (scene.subtext) {
    y += 12;
    const subSize = Math.round(width * (isPortrait ? 0.036 : 0.026));
    ctx.font = `400 ${subSize}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    const sLines = wrapLines(ctx, scene.subtext, width - padX * 2.4);
    for (const line of sLines) {
      ctx.fillText(line, width / 2, y);
      y += subSize * 1.3;
    }
  }

  // 4. Figma Screen / Device Frame
  if (hasScreen) {
    const frameTop = Math.max(y + 28, Math.round(height * 0.34));
    const frameH = height - frameTop - Math.round(height * 0.08);
    const frameW = Math.min(width - padX * 2, Math.round(frameH * 0.85));
    const frameX = (width - frameW) / 2;

    // Motion transform inside frame
    let scale = 1;
    let panX = 0;
    let floatY = 0;
    if (scene.motion === 'zoom_in') scale = 1 + 0.08 * sceneProgress;
    else if (scene.motion === 'zoom_out') scale = 1.08 - 0.08 * sceneProgress;
    else if (scene.motion === 'pan_left') panX = -18 * sceneProgress;
    else if (scene.motion === 'pan_right') panX = 18 * sceneProgress;
    else if (scene.motion === 'float_up') floatY = (1 - ease) * 32;

    ctx.save();
    ctx.translate(0, floatY);

    // Shadow
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = '#0b1120';
    drawRoundedRect(ctx, frameX, frameTop, frameW, frameH, 24);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Frame border
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, frameX, frameTop, frameW, frameH, 24);
    ctx.stroke();

    // Browser header dots if browser_frame
    let contentTop = frameTop + 10;
    if (scene.layout === 'browser_frame') {
      contentTop = frameTop + 34;
      ['#ef4444', '#f59e0b', '#10b981'].forEach((dotColor, i) => {
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(frameX + 20 + i * 16, frameTop + 17, 5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Clip and draw Figma screen image
    const img = scene.screenImageUrl ? images.get(scene.screenImageUrl) : undefined;
    ctx.save();
    drawRoundedRect(ctx, frameX + 8, contentTop, frameW - 16, frameH - (contentTop - frameTop) - 8, 16);
    ctx.clip();

    if (img && img.complete && img.naturalWidth > 0) {
      const targetW = frameW - 16;
      const targetH = frameH - (contentTop - frameTop) - 8;
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const boxRatio = targetW / targetH;
      let dw = targetW;
      let dh = targetH;
      if (imgRatio > boxRatio) {
        dh = targetW / imgRatio;
      } else {
        dw = targetH * imgRatio;
      }
      dw *= scale;
      dh *= scale;
      const dx = frameX + 8 + (targetW - dw) / 2 + panX;
      const dy = contentTop + (targetH - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(frameX + 8, contentTop, frameW - 16, frameH - (contentTop - frameTop) - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = `500 ${Math.round(width * 0.025)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Figma Screen Frame', frameX + frameW / 2, contentTop + (frameH - (contentTop - frameTop)) / 2);
    }
    ctx.restore();
    ctx.restore();
  }

  ctx.restore();

  // 5. Bottom progress bar
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, height - 6, width, 6);
  ctx.fillStyle = accent;
  ctx.fillRect(0, height - 6, width * Math.min(1, Math.max(0, globalProgress)), 6);
};

export const ClaudeVideoRenderer: React.FC<Props> = ({
  brandId,
  title,
  composition,
  onRendered,
  onError
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [savedUrl, setSavedUrl] = useState<string | null>(null);
  const imagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const rafRef = useRef<number | null>(null);

  const totalSeconds = useMemo(() => {
    const sum = (composition.scenes || []).reduce((acc, s) => acc + Math.max(1, Number(s.durationSeconds) || 3), 0);
    return Math.max(1, sum);
  }, [composition]);

  // Preload Figma screen images with crossOrigin='anonymous'
  useEffect(() => {
    const map = new Map<string, HTMLImageElement>();
    for (const scene of composition.scenes || []) {
      if (scene.screenImageUrl && !map.has(scene.screenImageUrl)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = scene.screenImageUrl;
        map.set(scene.screenImageUrl, img);
      }
    }
    imagesRef.current = map;
  }, [composition]);

  const renderAtTime = useCallback((elapsedSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !composition.scenes?.length) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cursor = 0;
    let activeScene = composition.scenes[0];
    let sceneElapsed = 0;
    for (const s of composition.scenes) {
      const dur = Math.max(1, Number(s.durationSeconds) || 3);
      if (elapsedSec <= cursor + dur || s === composition.scenes[composition.scenes.length - 1]) {
        activeScene = s;
        sceneElapsed = Math.max(0, elapsedSec - cursor);
        break;
      }
      cursor += dur;
    }

    const dur = Math.max(1, Number(activeScene.durationSeconds) || 3);
    drawFrame(
      ctx,
      composition,
      activeScene,
      Math.min(1, sceneElapsed / dur),
      Math.min(1, elapsedSec / totalSeconds),
      imagesRef.current
    );
  }, [composition, totalSeconds]);

  // Draw initial frame
  useEffect(() => {
    renderAtTime(0);
    setProgress(0);
    setPlaying(false);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [renderAtTime]);

  // Playback loop
  useEffect(() => {
    if (!playing || recording) return;
    const startMs = performance.now() - progress * totalSeconds * 1000;

    const tick = (now: number) => {
      const elapsed = (now - startMs) / 1000;
      if (elapsed >= totalSeconds) {
        renderAtTime(totalSeconds);
        setProgress(1);
        setPlaying(false);
        return;
      }
      renderAtTime(elapsed);
      setProgress(elapsed / totalSeconds);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, recording, totalSeconds, renderAtTime]);

  const togglePlay = () => {
    if (progress >= 1) setProgress(0);
    setPlaying(p => !p);
  };

  const restart = () => {
    setPlaying(false);
    setProgress(0);
    renderAtTime(0);
  };

  const recordAndSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      onError('Your browser does not support MediaRecorder canvas video export.');
      return;
    }

    setPlaying(false);
    setRecording(true);
    setSavedUrl(null);

    try {
      const stream = canvas.captureStream(composition.fps || 30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const donePromise = new Promise<Blob>(resolve => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start(100);
      const startMs = performance.now();

      await new Promise<void>(resolve => {
        const step = (now: number) => {
          const elapsed = (now - startMs) / 1000;
          if (elapsed >= totalSeconds) {
            renderAtTime(totalSeconds);
            setProgress(1);
            resolve();
            return;
          }
          renderAtTime(elapsed);
          setProgress(elapsed / totalSeconds);
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      const blob = await donePromise;

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to encode video blob.'));
        reader.readAsDataURL(blob);
      });

      const uploaded = await mediaApi.upload({
        brandId,
        dataUrl,
        title: `${title || 'Claude Video'} (${composition.scenes.length} scenes)`,
        source: 'claude-pipeline'
      });

      setSavedUrl(uploaded.asset.url);
      onRendered({ videoUrl: uploaded.asset.url, mediaAssetId: uploaded.asset.id });
    } catch (err: any) {
      onError(err?.message || 'Failed to render and save video.');
    } finally {
      setRecording(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-center rounded-xl border border-zinc-200 bg-zinc-950 p-3">
        <canvas
          ref={canvasRef}
          width={composition.width}
          height={composition.height}
          className="max-h-[420px] w-auto rounded-lg object-contain shadow-lg"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={togglePlay} disabled={recording}>
            {playing ? <Pause className="mr-1.5 h-3.5 w-3.5" /> : <Play className="mr-1.5 h-3.5 w-3.5" />}
            {playing ? 'Pause' : 'Preview'}
          </Button>
          <Button size="sm" variant="ghost" onClick={restart} disabled={recording}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Restart
          </Button>
          <span className="text-xs text-zinc-500">
            {Math.round(progress * totalSeconds)}s / {Math.round(totalSeconds)}s
          </span>
        </div>

        <Button size="sm" variant="accent" onClick={recordAndSave} disabled={recording}>
          {recording ? (
            <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Rendering WebM…</>
          ) : (
            <><Film className="mr-1.5 h-3.5 w-3.5" /> Render &amp; Save Video</>
          )}
        </Button>
      </div>

      {savedUrl && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Video rendered and saved to Media Library.</span>
        </div>
      )}
    </div>
  );
};
