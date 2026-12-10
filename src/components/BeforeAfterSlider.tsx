'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Columns2,
  Download,
  Eye,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl?: string;
  afterLabel?: string;
  roomName: string;
}

type CompareMode = 'split' | 'after' | 'side-by-side' | 'before';

export default function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  afterLabel,
  roomName,
}: BeforeAfterSliderProps) {
  const [sliderPos, setSliderPos] = useState(52);
  const [mode, setMode] = useState<CompareMode>('split');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingSliderRef = useRef(false);
  const panningRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Reset zoom/pan when switching rooms or photos
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [beforeUrl, afterUrl]);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const applyZoom = useCallback((nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    if (clamped <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSliderPos(52);
  };

  const updateSliderFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(2, Math.min(98, pct)));
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent) => {
    // In split mode at 100% zoom, dragging anywhere slides the before/after divider
    if (afterUrl && mode === 'split' && zoom === 1) {
      draggingSliderRef.current = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      updateSliderFromClientX(e.clientX);
      return;
    }

    // When zoomed in (>100%), dragging pans the photo smoothly
    if (zoom > 1) {
      panningRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handleSliderHandleDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    draggingSliderRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (draggingSliderRef.current) {
      updateSliderFromClientX(e.clientX);
      return;
    }
    if (panningRef.current.active && zoom > 1) {
      const dx = e.clientX - panningRef.current.startX;
      const dy = e.clientY - panningRef.current.startY;
      const maxOffset = (zoom - 1) * 320;
      setPan({
        x: Math.max(-maxOffset, Math.min(maxOffset, panningRef.current.origX + dx)),
        y: Math.max(-maxOffset, Math.min(maxOffset, panningRef.current.origY + dy)),
      });
    }
  };

  const handleStagePointerUp = () => {
    draggingSliderRef.current = false;
    panningRef.current.active = false;
  };

  const handleWheelZoom = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey && zoom === 1) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    applyZoom(zoom + delta);
  };

  const handleDownload = () => {
    const target = afterUrl || beforeUrl;
    if (!target) return;
    const link = document.createElement('a');
    link.href = target;
    const safeName = roomName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const safeStyle = (afterLabel || 'original').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `${safeName}-${safeStyle}.png`;
    link.click();
  };

  const imageTransformStyle: React.CSSProperties = {
    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
    transformOrigin: 'center center',
    transition: panningRef.current.active ? 'none' : 'transform 140ms ease-out',
  };

  const renderViewerBody = (fullscreenMode: boolean) => (
    <div
      className={`flex flex-col gap-3 ${
        fullscreenMode ? 'h-full w-full' : 'h-full'
      }`}
    >
      {/* Top Viewer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#12151b]/95 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b0d10] p-1 border border-white/6">
          <button
            type="button"
            onClick={() => setMode('split')}
            disabled={!afterUrl}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              mode === 'split' && afterUrl
                ? 'bg-[#d4af7a] text-[#0b0d10]'
                : 'text-neutral-400 hover:text-white disabled:opacity-40'
            }`}
          >
            <MoveHorizontal className="h-3.5 w-3.5" />
            Before / After Slider
          </button>
          <button
            type="button"
            onClick={() => setMode('after')}
            disabled={!afterUrl}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              mode === 'after' && afterUrl
                ? 'bg-[#d4af7a] text-[#0b0d10]'
                : 'text-neutral-400 hover:text-white disabled:opacity-40'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Staged Only
          </button>
          <button
            type="button"
            onClick={() => setMode('side-by-side')}
            disabled={!afterUrl}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              mode === 'side-by-side' && afterUrl
                ? 'bg-[#d4af7a] text-[#0b0d10]'
                : 'text-neutral-400 hover:text-white disabled:opacity-40'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Side-by-Side
          </button>
          <button
            type="button"
            onClick={() => setMode('before')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              mode === 'before' || !afterUrl
                ? 'bg-white/15 text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Original Photo
          </button>
        </div>

        {/* Zoom + Fullscreen + Download Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#0b0d10] p-0.5">
            <button
              type="button"
              onClick={() => applyZoom(zoom - 0.5)}
              disabled={zoom <= 1}
              title="Zoom Out"
              className="rounded-md p-1 text-neutral-300 hover:bg-white/10 hover:text-white disabled:opacity-35 transition"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyZoom(zoom < 2 ? 2 : 1)}
              title="Click to toggle 200% zoom"
              className="px-2 py-0.5 text-[11px] font-semibold text-[#eed4aa] hover:text-white min-w-[46px] text-center"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => applyZoom(zoom + 0.5)}
              disabled={zoom >= 3}
              title="Zoom In"
              className="rounded-md p-1 text-neutral-300 hover:bg-white/10 hover:text-white disabled:opacity-35 transition"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={handleResetView}
                title="Reset Zoom & Pan"
                className="rounded-md p-1 text-neutral-400 hover:bg-white/10 hover:text-white transition"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            title={fullscreenMode ? 'Exit Fullscreen (Esc)' : 'Expand Fullscreen'}
            className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:border-[#d4af7a]/50 hover:text-white transition"
          >
            {fullscreenMode ? (
              <Minimize2 className="h-3.5 w-3.5 text-[#d4af7a]" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-[#d4af7a]" />
            )}
            <span className="hidden sm:inline">{fullscreenMode ? 'Close' : 'Expand'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-[#d4af7a]/50 hover:bg-[#d4af7a]/10 hover:text-white transition"
          >
            <Download className="h-3.5 w-3.5 text-[#d4af7a]" />
            Download {afterUrl ? 'Staged' : 'Original'}
          </button>
        </div>
      </div>

      {/* Main Image Stage */}
      {mode === 'side-by-side' && afterUrl ? (
        <div
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onWheel={handleWheelZoom}
          className={`grid flex-1 min-h-[380px] grid-cols-1 md:grid-cols-2 gap-3 select-none ${
            zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0d1015] flex items-center justify-center">
            <img
              src={beforeUrl}
              alt="Original Unstaged Property"
              style={imageTransformStyle}
              className={`${
                fullscreenMode ? 'max-h-[82vh]' : 'max-h-[540px]'
              } w-full object-contain pointer-events-none`}
            />
            <span className="absolute left-3 top-3 rounded-full bg-black/70 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-neutral-200 border border-white/10">
              Original Property Photo
            </span>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-[#d4af7a]/30 bg-[#0d1015] flex items-center justify-center">
            <img
              src={afterUrl}
              alt="Virtually Staged Property"
              style={imageTransformStyle}
              className={`${
                fullscreenMode ? 'max-h-[82vh]' : 'max-h-[540px]'
              } w-full object-contain pointer-events-none`}
            />
            <span className="absolute right-3 top-3 rounded-full bg-[#d4af7a] px-3 py-1 text-[11px] font-semibold text-[#0b0d10] shadow-lg">
              Staged · {afterLabel}
            </span>
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onWheel={handleWheelZoom}
          className={`relative flex-1 min-h-[400px] overflow-hidden rounded-2xl border border-white/10 bg-[#0d1015] select-none flex items-center justify-center ${
            zoom > 1
              ? 'cursor-grab active:cursor-grabbing'
              : afterUrl && mode === 'split'
                ? 'cursor-ew-resize'
                : ''
          }`}
        >
          {!afterUrl || mode === 'before' ? (
            <>
              <img
                src={beforeUrl}
                alt={roomName}
                style={imageTransformStyle}
                className={`${
                  fullscreenMode ? 'max-h-[82vh]' : 'max-h-[560px]'
                } w-full object-contain pointer-events-none`}
              />
              <span className="absolute left-4 top-4 rounded-full bg-black/70 backdrop-blur-md px-3 py-1 text-xs font-medium text-neutral-200 border border-white/15">
                Original Unstaged Photo
              </span>
              {!afterUrl && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-[#d4af7a]/35 bg-[#12151b]/90 backdrop-blur-md px-4 py-1.5 text-xs text-[#e7cda3] shadow-xl">
                  Select styles, trend chips, or upload an example image →
                </div>
              )}
            </>
          ) : mode === 'after' ? (
            <>
              <img
                src={afterUrl}
                alt={`Staged ${roomName}`}
                style={imageTransformStyle}
                className={`${
                  fullscreenMode ? 'max-h-[82vh]' : 'max-h-[560px]'
                } w-full object-contain pointer-events-none`}
              />
              <span className="absolute right-4 top-4 rounded-full bg-[#d4af7a] px-3.5 py-1 text-xs font-semibold text-[#0b0d10] shadow-lg">
                Staged · {afterLabel}
              </span>
            </>
          ) : (
            /* Split Slider View (supports synchronized zoom + drag-handle slide!) */
            <div className="relative h-full w-full flex items-center justify-center">
              <img
                src={afterUrl}
                alt={`Staged ${roomName}`}
                style={imageTransformStyle}
                className={`${
                  fullscreenMode ? 'max-h-[82vh]' : 'max-h-[560px]'
                } w-full object-contain pointer-events-none`}
              />

              <div
                className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
              >
                <img
                  src={beforeUrl}
                  alt={`Original ${roomName}`}
                  style={imageTransformStyle}
                  className={`${
                    fullscreenMode ? 'max-h-[82vh]' : 'max-h-[560px]'
                  } w-full object-contain`}
                />
              </div>

              {/* Interactive Vertical Divider Handle */}
              <div
                onPointerDown={handleSliderHandleDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerUp}
                className="absolute inset-y-0 z-10 w-6 -ml-3 flex items-center justify-center cursor-ew-resize"
                style={{ left: `${sliderPos}%` }}
              >
                <div className="h-full w-0.5 bg-[#d4af7a] shadow-[0_0_12px_rgba(212,175,122,0.8)]" />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#d4af7a] bg-[#12151b] text-[#d4af7a] shadow-xl">
                  <MoveHorizontal className="h-4 w-4" />
                </div>
              </div>

              <span className="absolute left-4 top-4 rounded-full bg-black/75 backdrop-blur-md px-3 py-1 text-xs font-medium text-white border border-white/15 pointer-events-none">
                Before (Original)
              </span>
              <span className="absolute right-4 top-4 rounded-full bg-[#d4af7a] px-3.5 py-1 text-xs font-semibold text-[#0b0d10] shadow-lg pointer-events-none">
                After · {afterLabel}
              </span>
            </div>
          )}

          {zoom > 1 && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/15 bg-black/80 px-3 py-1 text-[10px] text-neutral-300">
              Zoom {Math.round(zoom * 100)}% · Drag image to pan{mode === 'split' && afterUrl ? ' · Drag center ⇄ handle to compare' : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {renderViewerBody(false)}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-md p-4 sm:p-6">
          <div className="h-full w-full max-w-[1600px]">{renderViewerBody(true)}</div>
        </div>
      )}
    </>
  );
}
