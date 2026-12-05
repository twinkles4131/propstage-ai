# PropStage AI — Virtual Staging, Squarish 3D View, Floor Plan AI & Voiced 360° Walkthroughs

**Live Demo (Google Cloud Run):** https://propstage-ai-178190414191.asia-southeast1.run.app

A full-stack Next.js 15 + Three.js + Google Gemini & Veo AI studio built for property agents across **Residential (`HDB`, `Condo`, `Landed`, `Others`)**, **Commercial (`Office`, `Retail`, `F&B`, `Shophouse`, `Medical`, `Others`)**, **Industrial (`B1`, `B2`, `Warehouse`, `R&D`, `Showroom`, `Others`)**, and **Custom (`Others`)** properties.

## Key Features

1. **Multi-Sector Virtual Staging** (`gemini-3-pro-image-preview` / `gemini-2.5-flash-image`)
   - **Category & Sub-Category Dropdowns**: Tailored space types and interior presets for Residential, Commercial, Industrial, and custom property types.
   - **3-Way Styling**: Select from curated dropdown presets, type custom staging instructions, or upload an inspiration/reference photo for multimodal style transfer.
   - **Strict Architectural & Orientation Lock**: Preserves original walls, windows, wardrobes, flooring, and exact left/right orientation.
   - **Interactive Before / After Split Slider**, Side-by-Side view, and HD download.

2. **Floor Plan Upload + Gemini AI Room & Toilet Detector** (`gemini-3-flash-preview`)
   - Upload a property floor plan to automatically extract room/zone counts, toilet counts, and ordered photo upload slots (with inline slot renaming and space-type dropdowns).
   - Dedicated **Facilities & Exterior** photo uploader with editable labels.

3. **Distortion-Free Three.js 3D Room View**
   - **Architectural 3D Stage**: Vertical-preserving planar 3D parallax mesh keeping window mullions, wardrobes, and cabinets completely straight.
   - **Squarish 360° Inside Room**: True 6-face `THREE.BoxGeometry` 3D room with 90° corners, color-matched walls/entry door, and optional Gemini AI Rear Wall generation.

4. **All Rooms 360° Video Compiler + AI Voiceover Narration** (`gemini-2.5-flash-preview-tts` + `veo-3.1-generate-preview`)
   - Compiles **Floor Plan Intro → Ordered Checked Spaces (Side-by-Side Before/After + Calm Slow Squarish 360°) → Facilities Finale** (`16:9` Portal or `9:16` Reels/TikTok).
   - **AI Voiceover Narration Studio**: Choose **Female** (*Kore*, *Aoede*, *Zephyr*) or **Male** (*Charon*, *Fenrir*, *Puck*) voices, speaking tones, **3 Gemini LLM address-aware script suggestions**, or type your own script — automatically muxed into the exported video via WebAudio.

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and click **Connect API Key** in the top-right corner to enter your `GEMINI_API_KEY` (or set `GEMINI_API_KEY` in `.env.local`).

## Deploy to Google Cloud Run

```bash
./deploy.sh justbuildlah26sin-6557 asia-southeast1
```
