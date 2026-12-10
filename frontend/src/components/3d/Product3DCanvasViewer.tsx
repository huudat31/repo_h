'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Rotate3D, Box, Palette, RefreshCw, ZoomIn, Eye } from 'lucide-react';

interface Product3DCanvasViewerProps {
  productName: string;
}

const COLOR_PRESETS = [
  { name: 'Titan Tối Giản', hex: 0x1e293b, display: 'bg-slate-800' },
  { name: 'Bạc Ánh Kim', hex: 0xd1d5db, display: 'bg-gray-300' },
  { name: 'Xanh Cyber', hex: 0x0284c7, display: 'bg-sky-600' },
  { name: 'Vàng Kim Sang Trọng', hex: 0xd97706, display: 'bg-amber-600' },
];

export default function Product3DCanvasViewer({ productName }: Product3DCanvasViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [activeColor, setActiveColor] = useState(COLOR_PRESETS[0]);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const mainMaterialRef = useRef<THREE.MeshPhysicalMaterial | null>(null);

  useEffect(() => {
    if (!mountRef.current) return;
    const container = mountRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(3.2, 2.0, 4.5);
    cameraRef.current = camera;

    // 2. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    // 3. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 3.0);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 1.5);
    fillLight.position.set(-5, -2, -3);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 2.0);
    rimLight.position.set(0, 5, -5);
    scene.add(rimLight);

    // 4. Construct 3D Gadget / Smart Appliance Mesh
    const group = new THREE.Group();
    modelGroupRef.current = group;
    scene.add(group);

    // Main Chassis Body (Rounded box with bevel)
    const bodyGeo = new THREE.BoxGeometry(2.0, 2.5, 1.4);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: activeColor.hex,
      metalness: 0.85,
      roughness: 0.2,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
      wireframe,
    });
    mainMaterialRef.current = bodyMat;
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // Front Glass Display Panel
    const panelGeo = new THREE.PlaneGeometry(1.6, 2.0);
    const panelMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.2,
      roughness: 0.05,
      transmission: 0.4,
      transparent: true,
      opacity: 0.95,
      reflectivity: 1.0,
    });
    const panelMesh = new THREE.Mesh(panelGeo, panelMat);
    panelMesh.position.set(0, 0, 0.71);
    group.add(panelMesh);

    // Glowing Holographic Display Ring / Dial
    const dialGeo = new THREE.TorusGeometry(0.45, 0.04, 16, 64);
    const dialMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.position.set(0, 0.3, 0.72);
    group.add(dialMesh);

    // Chrome Top Dial / Cap
    const capGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.2, 32);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.1,
    });
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.set(0, 1.35, 0);
    group.add(capMesh);

    // Bottom Base Stand (Brushed dark metal)
    const baseGeo = new THREE.CylinderGeometry(1.2, 1.3, 0.15, 40);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.9,
      roughness: 0.3,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(0, -1.32, 0);
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // Gentle floor reflection grid
    const grid = new THREE.GridHelper(8, 16, 0x0284c7, 0x1e293b);
    grid.position.y = -1.4;
    scene.add(grid);

    // 5. Mouse Orbit Interaction
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    let spherical = { radius: 6.0, theta: 0.7, phi: 1.2 };

    const updateCameraPosition = () => {
      camera.position.x = spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
      camera.position.y = spherical.radius * Math.cos(spherical.phi);
      camera.position.z = spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);
      camera.lookAt(0, 0, 0);
    };
    updateCameraPosition();

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - previousMousePosition.x;
      const deltaY = e.clientY - previousMousePosition.y;

      spherical.theta -= deltaX * 0.01;
      spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi - deltaY * 0.01));
      updateCameraPosition();

      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => (isDragging = false);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      spherical.radius = Math.max(3.5, Math.min(10.0, spherical.radius + e.deltaY * 0.005));
      updateCameraPosition();
    };

    container.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    container.addEventListener('wheel', onWheel, { passive: false });

    // 6. Animation Loop
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);

      if (autoRotate && !isDragging) {
        spherical.theta += 0.006;
        updateCameraPosition();
        dialMesh.rotation.z += 0.02;
      }

      renderer.render(scene, camera);
    };
    animate();

    // 7. Resize handling
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      container.removeEventListener('wheel', onWheel);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [autoRotate]);

  // Update color
  const handleColorChange = (preset: typeof COLOR_PRESETS[0]) => {
    setActiveColor(preset);
    if (mainMaterialRef.current) {
      mainMaterialRef.current.color.setHex(preset.hex);
    }
  };

  // Update wireframe
  const toggleWireframe = () => {
    const next = !wireframe;
    setWireframe(next);
    if (mainMaterialRef.current) {
      mainMaterialRef.current.wireframe = next;
    }
  };

  return (
    <div className="relative w-full h-[450px] bg-slate-950 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden select-none flex flex-col justify-between">
      {/* Top HUD Badges */}
      <div className="p-4 z-10 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2">
          <div className="px-3 py-1 bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 rounded-full text-xs font-mono font-bold flex items-center gap-1.5 backdrop-blur-md">
            <Rotate3D className="w-3.5 h-3.5 animate-spin" />
            <span>3D WEBGL INTERACTIVE MODEL</span>
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-400 bg-slate-900/80 px-2.5 py-1 rounded-lg border border-slate-700">
          Lăn chuột để Zoom • Kéo để xoay 360°
        </div>
      </div>

      {/* Target Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Bottom Controls Bar */}
      <div className="p-4 z-10 flex flex-wrap items-center justify-between gap-3 bg-slate-950/70 backdrop-blur-md border-t border-slate-800">
        {/* Color Presets */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
            <Palette className="w-3 h-3 text-cyan-400" /> Màu vỏ 3D:
          </span>
          <div className="flex gap-1.5">
            {COLOR_PRESETS.map((p) => (
              <button
                key={p.name}
                onClick={() => handleColorChange(p)}
                className={`w-6 h-6 rounded-full border-2 transition ${p.display} ${
                  activeColor.name === p.name ? 'border-cyan-400 ring-2 ring-cyan-400/50 scale-110' : 'border-slate-700'
                }`}
                title={p.name}
              />
            ))}
          </div>
        </div>

        {/* Feature Toggles */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleWireframe}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition ${
              wireframe
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{wireframe ? 'LƯỚI 3D: BẬT' : 'KHUNG DÂY 3D'}</span>
          </button>

          <button
            onClick={() => setAutoRotate((r) => !r)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition ${
              autoRotate
                ? 'bg-blue-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{autoRotate ? 'TỰ XOAY' : 'DỪNG'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
