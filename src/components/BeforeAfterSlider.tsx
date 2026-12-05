'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Columns2, Download, Eye, MoveHorizontal, Sparkles } from 'lucide-react';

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateSliderFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(2, Math.min(98, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!afterUrl || mode !== 'split') return;
    draggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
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

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Top Viewer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#12151b]/90 px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-[#0b0d10] p-1 border border-white/6">
          <button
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

        <button
          onClick={handleDownload}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-[#d4af7a]/50 hover:bg-[#d4af7a]/10 hover:text-white transition"
        >
          <Download className="h-3.5 w-3.5 text-[#d4af7a]" />
          Download {afterUrl ? 'Staged Photo' : 'Original'}
        </button>
      </div>

      {/* Main Image Stage */}
      {mode === 'side-by-side' && afterUrl ? (
        <div className="grid flex-1 min-h-[380px] grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0d1015] flex items-center justify-center">
            <img
              src={beforeUrl}
              alt="Original Unstaged Property"
              className="max-h-[540px] w-full object-contain"
            />
            <span className="absolute left-3 top-3 rounded-full bg-black/70 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-neutral-200 border border-white/10">
              Original Property Photo
            </span>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-[#d4af7a]/30 bg-[#0d1015] flex items-center justify-center">
            <img
              src={afterUrl}
              alt="Virtually Staged Property"
              className="max-h-[540px] w-full object-contain"
            />
            <span className="absolute right-3 top-3 rounded-full bg-[#d4af7a] px-3 py-1 text-[11px] font-semibold text-[#0b0d10] shadow-lg">
              Staged · {afterLabel}
            </span>
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className={`relative flex-1 min-h-[400px] overflow-hidden rounded-2xl border border-white/10 bg-[#0d1015] select-none flex items-center justify-center ${
            afterUrl && mode === 'split' ? 'cursor-ew-resize' : ''
          }`}
        >
          {/* Base Layer */}
          {!afterUrl || mode === 'before' ? (
            <>
              <img
                src={beforeUrl}
                alt={roomName}
                className="max-h-[560px] w-full object-contain pointer-events-none"
              />
              <span className="absolute left-4 top-4 rounded-full bg-black/70 backdrop-blur-md px-3 py-1 text-xs font-medium text-neutral-200 border border-white/15">
                Original Unstaged Photo
              </span>
              {!afterUrl && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-[#d4af7a]/35 bg-[#12151b]/90 backdrop-blur-md px-4 py-1.5 text-xs text-[#e7cda3] shadow-xl">
                  Select a style from the dropdown, type a custom style, or upload an example image →
                </div>
              )}
            </>
          ) : mode === 'after' ? (
            <>
              <img
                src={afterUrl}
                alt={`Staged ${roomName}`}
                className="max-h-[560px] w-full object-contain pointer-events-none"
              />
              <span className="absolute right-4 top-4 rounded-full bg-[#d4af7a] px-3.5 py-1 text-xs font-semibold text-[#0b0d10] shadow-lg">
                Staged · {afterLabel}
              </span>
            </>
          ) : (
            /* Split Slider View */
            <div className="relative h-full w-full flex items-center justify-center">
              {/* Full Staged Image underneath */}
              <img
                src={afterUrl}
                alt={`Staged ${roomName}`}
                className="max-h-[560px] w-full object-contain pointer-events-none"
              />

              {/* Clipped Original Image on top */}
              <div
                className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
              >
                <img
                  src={beforeUrl}
                  alt={`Original ${roomName}`}
                  className="max-h-[560px] w-full object-contain"
                />
              </div>

              {/* Vertical Divider Handle */}
              <div
                className="absolute inset-y-0 z-10 w-0.5 bg-[#d4af7a] shadow-[0_0_12px_rgba(212,175,122,0.8)] pointer-events-none"
                style={{ left: `${sliderPos}%` }}
              >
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
        </div>
      )}
    </div>
  );
}
