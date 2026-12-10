'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Compass, RotateCcw, Trash2, Upload } from 'lucide-react';

interface Room3DViewerProps {
  imageUrl: string;
  styleLabel: string;
  original360Url?: string;
  onUploadOriginal360: (file: File) => Promise<void>;
  onRemoveOriginal360: () => void;
}

/**
 * Clean vertical-preserving planar 3D relief map strictly within the real room photograph.
 * Keeps vertical architectural edges straight and never invents fake walls or doors.
 */
function buildVerticalPreservingRoomDepthDataUrl(): string {
  const w = 256;
  const h = 144;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;

  const x1 = 0.25;
  const x2 = 0.75;

  const rawProfile = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const nx = x / (w - 1);
    if (nx < x1) {
      rawProfile[x] = (x1 - nx) / x1;
    } else if (nx > x2) {
      rawProfile[x] = (nx - x2) / (1 - x2);
    } else {
      rawProfile[x] = 0;
    }
  }

  const smoothProfile = new Float32Array(w);
  const radius = 10;
  for (let x = 0; x < w; x++) {
    let sum = 0;
    let count = 0;
    for (let k = -radius; k <= radius; k++) {
      const sx = Math.max(0, Math.min(w - 1, x + k));
      sum += rawProfile[sx];
      count++;
    }
    smoothProfile[x] = sum / count;
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const val = Math.round(smoothProfile[x] * 255);
      const idx = (y * w + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

export default function Room3DViewer({
  imageUrl,
  styleLabel,
  original360Url,
  onUploadOriginal360,
  onRemoveOriginal360,
}: Room3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const upload360InputRef = useRef<HTMLInputElement | null>(null);

  const [mode3D, setMode3D] = useState<'spatial' | 'panorama-360'>('spatial');
  const [depthDataUrl, setDepthDataUrl] = useState<string>('');

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    if (!original360Url && mode3D === 'panorama-360') {
      setMode3D('spatial');
    }
  }, [original360Url, mode3D]);

  useEffect(() => {
    if (!imageUrl) return;
    setDepthDataUrl(buildVerticalPreservingRoomDepthDataUrl());
  }, [imageUrl]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !imageUrl) return;

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090b0f');

    const is360Mode = mode3D === 'panorama-360' && Boolean(original360Url);

    const camera = new THREE.PerspectiveCamera(
      is360Mode ? 58 : 34,
      width / height,
      0.1,
      100
    );
    camera.position.set(0, 0, is360Mode ? 0.01 : 5.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;

    if (is360Mode) {
      controls.enableZoom = true;
      controls.enablePan = false;
      controls.rotateSpeed = -0.35;
      controls.minDistance = 0.01;
      controls.maxDistance = 0.25;
      controls.target.set(0, 0, -0.01);
    } else {
      controls.enableZoom = true;
      controls.enablePan = false;
      controls.minDistance = 4.1;
      controls.maxDistance = 5.45;
      controls.minAzimuthAngle = -0.14;
      controls.maxAzimuthAngle = 0.14;
      controls.minPolarAngle = Math.PI / 2 - 0.08;
      controls.maxPolarAngle = Math.PI / 2 + 0.08;
      controls.target.set(0, 0, 0);
    }
    controls.update();
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 1.35));

    const texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin('anonymous');

    let meshObj: THREE.Object3D | null = null;
    const disposables: Array<{ dispose: () => void }> = [];
    let cancelled = false;

    const targetTextureUrl = is360Mode && original360Url ? original360Url : imageUrl;

    texLoader.load(targetTextureUrl, (colorTex) => {
      if (cancelled) {
        colorTex.dispose();
        return;
      }
      colorTex.colorSpace = THREE.SRGBColorSpace;
      colorTex.minFilter = THREE.LinearFilter;
      colorTex.magFilter = THREE.LinearFilter;
      disposables.push(colorTex);

      if (is360Mode) {
        const sphereGeo = new THREE.SphereGeometry(20, 80, 56);
        sphereGeo.scale(-1, 1, 1);
        const sphereMat = new THREE.MeshBasicMaterial({ map: colorTex });
        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
        disposables.push(sphereGeo, sphereMat);
        meshObj = sphere;
        scene.add(sphere);
      } else {
        const imgAspect =
          colorTex.image && colorTex.image.width && colorTex.image.height
            ? colorTex.image.width / colorTex.image.height
            : 16 / 9;

        const planeHeight = 3.85;
        const planeWidth = planeHeight * imgAspect;
        const geo = new THREE.PlaneGeometry(planeWidth, planeHeight, 128, 72);

        const mat = new THREE.MeshStandardMaterial({
          map: colorTex,
          roughness: 1,
          metalness: 0,
          displacementScale: 0.35,
          displacementBias: -0.175,
        });

        if (depthDataUrl) {
          texLoader.load(depthDataUrl, (dTex) => {
            if (cancelled) {
              dTex.dispose();
              return;
            }
            mat.displacementMap = dTex;
            mat.needsUpdate = true;
            disposables.push(dTex);
          });
        }

        disposables.push(geo, mat);
        const plane = new THREE.Mesh(geo, mat);
        meshObj = plane;
        scene.add(plane);
      }
    });

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      if (meshObj) scene.remove(meshObj);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [imageUrl, depthDataUrl, original360Url, mode3D]);

  const jumpCameraAngle = (preset: 'center' | 'left' | 'right' | 'closeup') => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl || mode3D !== 'spatial') return;
    ctrl.target.set(0, 0, 0);
    if (preset === 'center') cam.position.set(0, 0, 5.2);
    if (preset === 'left') cam.position.set(-0.58, 0.04, 5.02);
    if (preset === 'right') cam.position.set(0.58, 0.04, 5.02);
    if (preset === 'closeup') cam.position.set(0, -0.02, 4.4);
    ctrl.update();
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <input
        ref={upload360InputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onUploadOriginal360(f).then(() => setMode3D('panorama-360'));
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Clean, Agent-Focused Top Bar (No technical Mesh / Depth Map clutter) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#12151b]/95 px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-[#0b0d10] p-1 border border-white/6">
          <button
            type="button"
            onClick={() => setMode3D('spatial')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
              mode3D === 'spatial'
                ? 'bg-[#d4af7a] text-[#0b0d10]'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            3D Room View
          </button>

          {original360Url ? (
            <button
              type="button"
              onClick={() => setMode3D('panorama-360')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
                mode3D === 'panorama-360'
                  ? 'bg-[#d4af7a] text-[#0b0d10]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              Original 360° View
            </button>
          ) : (
            <button
              type="button"
              onClick={() => upload360InputRef.current?.click()}
              title="Have a real 360° camera photo (Ricoh Theta / Insta360)? Upload it here."
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium text-neutral-300 hover:text-white transition"
            >
              <Upload className="h-3.5 w-3.5 text-[#d4af7a]" />
              Upload Real 360° Photo
            </button>
          )}
        </div>

        {original360Url ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => upload360InputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs text-neutral-200 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5 text-[#d4af7a]" />
              Replace 360°
            </button>
            <button
              type="button"
              onClick={onRemoveOriginal360}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove 360°
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-neutral-400">
            Drag to look around · Upload a real 360° photo anytime for full surround view
          </span>
        )}
      </div>

      <div className="relative flex-1 min-h-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#090b0f]">
        <div
          ref={mountRef}
          className="h-full w-full min-h-[460px] cursor-grab active:cursor-grabbing"
        />

        <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/12 bg-black/70 backdrop-blur-md px-3 py-1 text-xs text-neutral-200">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span>
            {mode3D === 'panorama-360' && original360Url
              ? `Original 360° Panorama · ${styleLabel}`
              : `3D Room View · ${styleLabel}`}
          </span>
        </div>

        {mode3D === 'spatial' && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-white/12 bg-[#12151b]/90 backdrop-blur-md px-3 py-1.5 shadow-2xl">
            <span className="text-[11px] text-neutral-400 mr-1">Angle:</span>
            {(
              [
                ['center', 'Wide Center'],
                ['left', 'Left'],
                ['right', 'Right'],
                ['closeup', 'Closer'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => jumpCameraAngle(id)}
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium text-neutral-200 hover:bg-[#d4af7a] hover:text-[#0b0d10] transition"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => jumpCameraAngle('center')}
              title="Reset View"
              className="ml-1 rounded-full p-1 text-neutral-400 hover:text-white transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {mode3D === 'panorama-360' && original360Url && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-white/12 bg-[#12151b]/90 backdrop-blur-md px-4 py-1.5 text-xs text-neutral-300">
            Drag anywhere to look around your uploaded 360° panorama · Scroll to zoom
          </div>
        )}
      </div>
    </div>
  );
}
