# PropStage AI — Virtual Staging, 3D Spatial View & 360° Video Tours

A production-ready Next.js 15 + Three.js + Google Gemini & Veo AI studio for property agents to upload listing photos and produce:

1. **3-Way Flexible Virtual Staging** (`gemini-3-pro-image-preview` / `gemini-2.5-flash-image`)
   - **Dropdown Presets**: 12 interior design styles with room-type-specific furniture placement and strict left/right orientation lock.
   - **Custom Style Text Prompt**: Type any bespoke furniture, lighting, or material direction.
   - **Upload Style Example Photo**: Upload a showflat or inspiration photo for multimodal style transfer while preserving exact walls, windows, and camera angle.
   - **Interactive Before / After Split Slider**, Side-by-Side comparison, and HD download.

2. **Interactive Three.js 3D Room View**
   - **Planar Architectural 3D Parallax**: Distortion-free 5-plane architectural room projection with optional Gemini AI Depth enhancement.
   - **360° Inside-Room Panorama**: Drag to look 360° around inside the room with Gemini 360° outpainting.

3. **Property Walkthrough Video Studio**
   - **Side-by-Side Before & After + 360° Inside-Room Walkthrough**: Records a combined 60fps showcase (Side-by-Side Before/After staging → full 360° inside-room spherical sweep) for a single room or across **all rooms** in the listing (`16:9` Portal or `9:16` Reels/TikTok).
   - **Google Veo AI Walkthrough**: Cloud image-to-video generation (`veo-3.1-generate-preview`).

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and click **Connect API Key** in the top-right corner (or set `GEMINI_API_KEY` in `.env.local`).

## Deploy to Google Cloud Run

```bash
gcloud run deploy propstage-ai \
  --source . \
  --project justbuildlah26sin-6557 \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --port 8080
```
