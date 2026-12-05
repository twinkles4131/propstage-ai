'use client';

import React, { useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiKey: string;
  hasServerKey: boolean;
  onSaveKey: (key: string) => void;
}

export default function ApiKeyModal({
  isOpen,
  onClose,
  apiKey,
  hasServerKey,
  onSaveKey,
}: ApiKeyModalProps) {
  const [draftKey, setDraftKey] = useState(apiKey);
  const [showSecret, setShowSecret] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(draftKey.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141820] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d4af7a]/15 text-[#d4af7a] border border-[#d4af7a]/30">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Google Gemini & Veo API Key</h2>
              <p className="text-xs text-neutral-400">
                Powers live AI room staging, 3D depth/panorama & Veo video tours
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/5 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {hasServerKey && !apiKey && (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              A server-side <code className="font-mono">GEMINI_API_KEY</code> is already active in{' '}
              <code className="font-mono">.env.local</code>. You can optionally override it below.
            </span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1.5">
              Gemini API Key
            </label>
            <div className="relative">
              <input
                type={showSecret ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full rounded-xl border border-white/12 bg-[#0b0d10] py-2.5 pl-3.5 pr-10 text-sm text-white placeholder:text-neutral-600 focus:border-[#d4af7a] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowSecret((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
              >
                {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
              Stored locally in your browser (<code className="text-neutral-300">localStorage</code>)
              and sent only to your local Next.js server routes for Gemini image restyling & Veo
              video generation.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2">
            {apiKey ? (
              <button
                type="button"
                onClick={() => {
                  setDraftKey('');
                  onSaveKey('');
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Saved Key
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af7a] px-4 py-2 text-xs font-semibold text-[#0b0d10] hover:bg-[#e3c293] transition"
              >
                <Check className="h-3.5 w-3.5" />
                Save API Key
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
