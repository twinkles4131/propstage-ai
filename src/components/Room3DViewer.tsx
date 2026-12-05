'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  Compass,
  Eye,
  Grid3X3,
  Loader2,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

interface Room3DViewerProps {
  imageUrl: string;
  styleLabel: string;
  aiDepthMapUrl?: string;
  aiPanoramaUrl?: string;
  onGenerateAiAsset: (mode: 'depth' | 'panorama') => Promise<void>;
  isGeneratingAsset: 'depth' | 'panorama' | null;
}

/**
 * Generates a pure, distortion-free piecewise-planar architectural room depth map
 * ("Tour Into the Picture" 5-plane interior box: flat back wall, flat left/right walls,
 * flat floor, and flat ceiling). Zero luminance noise so straight lines like window
 * mullions, cabinets, and doors stay 100% straight and never wave or bend.
 */
function buildPlanarRoomDepthDataUrl(): string {
  const w = 256;
  const h = 144;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;

  // Back-wall normalized bounding box (matches standard 16mm real-estate wide-angle framing)
  const x1 = 0.22;
  const x2 = 0.78;
  const y1 = 0.20;
  const y2 = 0.66;

  for (let y = 0; y < h; y++) {
    const ny = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const nx = x / (w - 1);

      const leftPlane = nx < x1 ? (x1 - nx) / x1 : 0;
      const rightPlane = nx > x2 ? (nx - x2) / (1 - x2) : 0;
      const ceilPlane = ny < y1 ? (y1 - ny) / y1 : 0;
      const floorPlane = ny > y2 ? (ny - y2) / (1 - y2) : 0;

      // Clean piecewise-planar room frustum (0 = flat back wall, 1 = nearest camera edge)
      const depth = Math.max(leftPlane, rightPlane, ceilPlane, floorPlane);
      const val = Math.round(Math.max(0, Math.min(1, depth)) * 255);
      const idx = (y * w + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Subtle corner bevel smoothing (3px) only so plane junctions look clean without warping straight lines
  const smoothCanvas = document.createElement('canvas');
  smoothCanvas.width = w;
  smoothCanvas.height = h;
  const sctx = smoothCanvas.getContext('2d');
  if (sctx) {
    sctx.filter = 'blur(3px)';
    sctx.drawImage(canvas, 0, 0);
    return smoothCanvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/png');
}

/**
 * Smoothly blends an AI-generated depth map with the planar room prior so
 * foreground furniture has subtle relief without introducing wavy edges on straight walls/windows.
 */
async function buildStabilizedAiDepthDataUrl(
  planarUrl: string,
  aiDepthUrl: string
): Promise<string> {
  const load = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = src;
    });

  try {
    const [pImg, aImg] = await Promise.all([load(planarUrl), load(aiDepthUrl)]);
    const w = 256;
    const h = 144;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return planarUrl;

    ctx.drawImage(pImg, 0, 0, w, h);
    ctx.globalAlpha = 0.42;
    ctx.filter = 'blur(8px)';
    ctx.drawImage(aImg, 0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    return canvas.toDataURL('image/png');
  } catch {
    return planarUrl;
  }
}

/**
 * Builds a clean ambient wrapped backdrop for 360° preview before Gemini AI 360° outpainting.
 */
function buildPreviewPanoramaDataUrl(sourceImg: HTMLImageElement): string {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Soft neutral room-tone ambient fill (no mirrored duplicate windows!)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#2a2824');
  bgGrad.addColorStop(0.5, '#1d1b18');
  bgGrad.addColorStop(1, '#141210');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft ambient blur halo behind the primary room frame
  ctx.save();
  ctx.filter = 'blur(42px) brightness(0.65)';
  ctx.drawImage(sourceImg, 0, 0, w, h);
  ctx.restore();

  // Sharp wide primary room view centered cleanly
  const cw = Math.round(w * 0.54);
  const ch = Math.round(h * 0.68);
  const cx = Math.round((w - cw) / 2);
  const cy = Math.round((h - ch) / 2);
  ctx.drawImage(sourceImg, cx, cy, cw, ch);

  return canvas.toDataURL('image/jpeg', 0.92);
}

export default function Room3DViewer({
  imageUrl,
  styleLabel,
  aiDepthMapUrl,
  aiPanoramaUrl,
  onGenerateAiAsset,
  isGeneratingAsset,
}: Room3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [mode3D, setMode3D] = useState<'depth-mesh' | 'panorama-360'>('depth-mesh');
  const [depthStrength, setDepthStrength] = useState(0.55);
  const [wireframe, setWireframe] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [showDepthThumb, setShowDepthThumb] = useState(false);
  const [activeDepthUrl, setActiveDepthUrl] = useState<string>('');

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const autoOrbitRef = useRef(autoOrbit);
  autoOrbitRef.current = autoOrbit;

  // Compute planar distortion-free depth map (or stabilized AI blend when AI depth is generated)
  useEffect(() => {
    if (!imageUrl) return;
    let cancelled = false;
    const planar = buildPlanarRoomDepthDataUrl();

    if (aiDepthMapUrl) {
      buildStabilizedAiDepthDataUrl(planar, aiDepthMapUrl).then((blended) => {
        if (!cancelled) setActiveDepthUrl(blended);
      });
    } else {
      setActiveDepthUrl(planar);
    }

    return () => {
      cancelled = true;
    };
  }, [imageUrl, aiDepthMapUrl]);

  // Live update displacement & wireframe
  useEffect(() => {
    if (materialRef.current && mode3D === 'depth-mesh') {
      materialRef.current.displacementScale = depthStrength;
      materialRef.current.displacementBias = -depthStrength * 0.5;
      materialRef.current.wireframe = wireframe;
      materialRef.current.needsUpdate = true;
    }
  }, [depthStrength, wireframe, mode3D]);

  // Three.js Scene lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container || !imageUrl) return;

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090b0f');

    const camera = new THREE.PerspectiveCamera(
      mode3D === 'panorama-360' ? 68 : 42,
      width / height,
      0.1,
      100
    );
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controlsRef.current = controls;

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');
    let disposed = false;
    let animId = 0;

    if (mode3D === 'depth-mesh') {
      // Balanced framing: shows the whole room (ceiling, lamps, sofa/bed, coffee table, floor)
      // while staying safely inside the overscanned planar room shell
      camera.position.set(0, 0, 5.15);
      controls.enablePan = false;
      controls.minDistance = 3.4;
      controls.maxDistance = 5.45;
      controls.minAzimuthAngle = -0.18;
      controls.maxAzimuthAngle = 0.18;
      controls.minPolarAngle = Math.PI / 2 - 0.12;
      controls.maxPolarAngle = Math.PI / 2 + 0.12;

      const ambient = new THREE.AmbientLight(0xffffff, 2.95);
      scene.add(ambient);

      textureLoader.load(imageUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        if (disposed) return;

        const imgAspect =
          tex.image && tex.image.width && tex.image.height
            ? tex.image.width / tex.image.height
            : 16 / 9;

        // Calculate exact frustum coverage at z = 5.15 with modest 10% overscan for clean panning
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const visibleH = 2 * Math.tan(fovRad / 2) * 5.15;
        const visibleW = visibleH * (width / height);

        let planeH = visibleH * 1.1;
        let planeW = planeH * imgAspect;
        if (planeW < visibleW * 1.1) {
          planeW = visibleW * 1.1;
          planeH = planeW / imgAspect;
        }

        const geo = new THREE.PlaneGeometry(planeW, planeH, 160, 110);
        const dispTex = activeDepthUrl ? textureLoader.load(activeDepthUrl) : null;

        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          displacementMap: dispTex,
          displacementScale: depthStrength,
          displacementBias: -depthStrength * 0.5,
          roughness: 1.0,
          metalness: 0.0,
          wireframe,
        });
        materialRef.current = mat;

        const mesh = new THREE.Mesh(geo, mat);
        scene.add(mesh);
      });
    } else {
      // 360° Inside-Room Panorama Sphere
      camera.position.set(0, 0, 0.1);
      controls.enableZoom = true;
      controls.enablePan = false;
      controls.rotateSpeed = -0.35;

      const sphereGeo = new THREE.SphereGeometry(20, 72, 48);
      sphereGeo.scale(-1, 1, 1);

      const applyPanoTexture = (panoDataUrl: string) => {
        if (disposed) return;
        const tex = textureLoader.load(panoDataUrl);
        tex.colorSpace = THREE.SRGBColorSpace;
        const sphereMat = new THREE.MeshBasicMaterial({ map: tex });
        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
        scene.add(sphere);
      };

      if (aiPanoramaUrl) {
        applyPanoTexture(aiPanoramaUrl);
      } else {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const fallbackPano = buildPreviewPanoramaDataUrl(img);
          applyPanoTexture(fallbackPano);
        };
        img.src = imageUrl;
      }
    }

    let userInteracting = false;
    const onStart = () => {
      userInteracting = true;
    };
    const onEnd = () => {
      userInteracting = false;
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);

    const clock = new THREE.Clock();
    const animate = () => {
      if (disposed) return;
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (autoOrbitRef.current && !userInteracting) {
        if (mode3D === 'depth-mesh') {
          camera.position.x = Math.sin(t * 0.45) * 0.48;
          camera.position.y = Math.cos(t * 0.32) * 0.12;
          camera.position.z = 5.05 + Math.sin(t * 0.28) * 0.18;
          camera.lookAt(0, 0, 0);
        } else {
          camera.position.x = Math.sin(t * 0.16) * 0.1;
          camera.position.z = Math.cos(t * 0.16) * 0.1;
          controls.update();
        }
      } else {
        controls.update();
      }

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container || disposed) return;
      const nw = container.clientWidth || 900;
      const nh = container.clientHeight || 520;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      controls.dispose();
      renderer.dispose();
      materialRef.current = null;
    };
  }, [imageUrl, activeDepthUrl, aiPanoramaUrl, mode3D]);

  const jumpCameraAngle = (preset: 'center' | 'left' | 'right' | 'closeup') => {
    setAutoOrbit(false);
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl || mode3D !== 'depth-mesh') return;
    ctrl.target.set(0, 0, 0);
    if (preset === 'center') cam.position.set(0, 0, 5.15);
    if (preset === 'left') cam.position.set(-0.68, 0.05, 4.95);
    if (preset === 'right') cam.position.set(0.68, 0.05, 4.95);
    if (preset === 'closeup') cam.position.set(0, -0.04, 4.15);
    ctrl.update();
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* 3D Studio Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#12151b]/95 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#0b0d10] p-1 border border-white/6">
            <button
              onClick={() => setMode3D('depth-mesh')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                mode3D === 'depth-mesh'
                  ? 'bg-[#d4af7a] text-[#0b0d10]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D Spatial Parallax
            </button>
            <button
              onClick={() => setMode3D('panorama-360')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                mode3D === 'panorama-360'
                  ? 'bg-[#d4af7a] text-[#0b0d10]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              360° Inside Room
            </button>
          </div>

          {mode3D === 'depth-mesh' && (
            <>
              <div className="flex items-center gap-2 rounded-lg border border-white/8 bg-[#0b0d10] px-2.5 py-1">
                <span className="text-[11px] text-neutral-400">Room Depth</span>
                <input
                  type="range"
                  min={0}
                  max={1.15}
                  step={0.05}
                  value={depthStrength}
                  onChange={(e) => setDepthStrength(parseFloat(e.target.value))}
                  className="w-20 accent-[#d4af7a] cursor-pointer"
                />
              </div>

              <button
                onClick={() => setWireframe((w) => !w)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition ${
                  wireframe
                    ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#e6c896]'
                    : 'border-white/10 bg-[#0b0d10] text-neutral-300 hover:text-white'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                Mesh
              </button>

              <button
                onClick={() => setShowDepthThumb((s) => !s)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition ${
                  showDepthThumb
                    ? 'border-[#d4af7a] bg-[#d4af7a]/15 text-[#e6c896]'
                    : 'border-white/10 bg-[#0b0d10] text-neutral-300 hover:text-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Depth Map
              </button>
            </>
          )}

          <button
            onClick={() => setAutoOrbit((a) => !a)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition ${
              autoOrbit
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-white/10 bg-[#0b0d10] text-neutral-300 hover:text-white'
            }`}
          >
            {autoOrbit ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            Auto-Orbit
          </button>
        </div>

        <div className="flex items-center gap-2">
          {mode3D === 'depth-mesh' ? (
            <button
              onClick={() => onGenerateAiAsset('depth')}
              disabled={isGeneratingAsset !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af7a]/45 bg-[#d4af7a]/15 px-3 py-1.5 text-xs font-medium text-[#eed4aa] hover:bg-[#d4af7a]/25 disabled:opacity-50 transition"
            >
              {isGeneratingAsset === 'depth' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Computing AI Depth...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#d4af7a]" />
                  {aiDepthMapUrl ? 'Re-compute AI Depth Map' : 'Enhance with Gemini AI Depth'}
                </>
              )}
            </button>
          ) : (
            <button
              onClick={() => onGenerateAiAsset('panorama')}
              disabled={isGeneratingAsset !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af7a]/45 bg-[#d4af7a]/15 px-3 py-1.5 text-xs font-medium text-[#eed4aa] hover:bg-[#d4af7a]/25 disabled:opacity-50 transition"
            >
              {isGeneratingAsset === 'panorama' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Outpainting 360° Room...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#d4af7a]" />
                  {aiPanoramaUrl ? 'Regenerate 360° AI Panorama' : 'Generate True 360° Room (Gemini)'}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main WebGL Viewport */}
      <div className="relative flex-1 min-h-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#090b0f]">
        <div ref={mountRef} className="h-full w-full min-h-[460px] cursor-grab active:cursor-grabbing" />

        <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/12 bg-black/70 backdrop-blur-md px-3 py-1 text-xs text-neutral-200">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>
            Three.js {mode3D === 'depth-mesh' ? 'Planar Architectural 3D' : '360° Panorama'} ·{' '}
            {styleLabel}
          </span>
          {mode3D === 'depth-mesh' && aiDepthMapUrl && (
            <span className="rounded bg-[#d4af7a]/25 px-1.5 py-0.5 text-[10px] text-[#e6c896]">
              AI Depth Blended
            </span>
          )}
          {mode3D === 'panorama-360' && aiPanoramaUrl && (
            <span className="rounded bg-[#d4af7a]/25 px-1.5 py-0.5 text-[10px] text-[#e6c896]">
              AI 360° Outpaint Active
            </span>
          )}
        </div>

        {showDepthThumb && activeDepthUrl && mode3D === 'depth-mesh' && (
          <div className="absolute right-4 top-4 overflow-hidden rounded-xl border border-white/20 bg-black/80 shadow-2xl">
            <img src={activeDepthUrl} alt="Depth Map" className="h-28 w-44 object-cover" />
            <div className="px-2 py-1 text-[10px] text-center text-neutral-300 bg-black/90">
              {aiDepthMapUrl ? 'Planar + Gemini AI Depth' : 'Planar Architectural Depth'}
            </div>
          </div>
        )}

        {mode3D === 'depth-mesh' && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-white/12 bg-[#12151b]/90 backdrop-blur-md px-3 py-1.5 shadow-2xl">
            <span className="text-[11px] text-neutral-400 mr-1">Camera:</span>
            {(
              [
                ['center', 'Wide Center'],
                ['left', 'Left Angle'],
                ['right', 'Right Angle'],
                ['closeup', 'Step Closer'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => jumpCameraAngle(id)}
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium text-neutral-200 hover:bg-[#d4af7a] hover:text-[#0b0d10] transition"
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => {
                jumpCameraAngle('center');
                setAutoOrbit(true);
              }}
              title="Reset Auto-Orbit"
              className="ml-1 rounded-full p-1 text-neutral-400 hover:text-white transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {mode3D === 'panorama-360' && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-white/12 bg-[#12151b]/90 backdrop-blur-md px-4 py-1.5 text-xs text-neutral-300">
            Drag anywhere to look around 360° · Click &ldquo;Generate True 360° Room&rdquo; for full surround
          </div>
        )}
      </div>
    </div>
  );
}
