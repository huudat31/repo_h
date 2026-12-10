'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Cpu, Sparkles, Orbit, Eye } from 'lucide-react';

export default function Hero3DScene() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [wireframeMode, setWireframeMode] = useState(false);
  const [isRotating, setIsRotating] = useState(true);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const meshGroupRef = useRef<THREE.Group | null>(null);
  const materialsRef = useRef<THREE.Material[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 7.5);

    // 2. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // 3. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0x38bdf8, 3.0); // Cyan
    dirLight1.position.set(5, 5, 5);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x818cf8, 2.5); // Indigo
    dirLight2.position.set(-5, -5, 2);
    scene.add(dirLight2);

    const pointLight = new THREE.PointLight(0xa855f7, 4, 10); // Purple glow
    pointLight.position.set(0, 0, 0);
    scene.add(pointLight);

    // 4. Mesh Group (Cybernetic Tech Core + Gimbal Rings)
    const group = new THREE.Group();
    meshGroupRef.current = group;
    scene.add(group);

    // Inner Icosahedron Core (Metallic & Faceted)
    const coreGeo = new THREE.IcosahedronGeometry(1.4, 1);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      metalness: 0.9,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      reflectivity: 0.9,
      wireframe: false,
    });
    materialsRef.current.push(coreMat);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    group.add(coreMesh);

    // Outer Torus Ring 1 (Horizontal Orbit)
    const ringGeo1 = new THREE.TorusGeometry(2.2, 0.04, 16, 100);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
      metalness: 0.9,
      roughness: 0.2,
    });
    materialsRef.current.push(ringMat1);
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 3;
    group.add(ring1);

    // Outer Torus Ring 2 (Vertical Orbit)
    const ringGeo2 = new THREE.TorusGeometry(2.5, 0.03, 16, 100);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.6,
      metalness: 0.9,
      roughness: 0.2,
    });
    materialsRef.current.push(ringMat2);
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.y = Math.PI / 4;
    ring2.rotation.x = -Math.PI / 6;
    group.add(ring2);

    // Floating Quantum Nodes on Orbit
    const nodeGeo = new THREE.SphereGeometry(0.12, 16, 16);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const node1 = new THREE.Mesh(nodeGeo, nodeMat);
    node1.position.set(2.2, 0, 0);
    ring1.add(node1);

    const node2 = new THREE.Mesh(nodeGeo, new THREE.MeshBasicMaterial({ color: 0xc084fc }));
    node2.position.set(-2.5, 0, 0);
    ring2.add(node2);

    // Particle Cloud (Cyber dust)
    const particleCount = 280;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePositions[i] = (Math.random() - 0.5) * 12;
      particlePositions[i + 1] = (Math.random() - 0.5) * 10;
      particlePositions[i + 2] = (Math.random() - 0.5) * 8;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      size: 0.05,
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.7,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // 5. Mouse Interaction & Parallax
    let targetRotationX = 0;
    let targetRotationY = 0;
    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const mouseX = ((e.clientX - rect.left) / width) * 2 - 1;
      const mouseY = -(((e.clientY - rect.top) / height) * 2 - 1);

      if (isDragging) {
        const deltaX = e.clientX - prevMouseX;
        const deltaY = e.clientY - prevMouseY;
        group.rotation.y += deltaX * 0.01;
        group.rotation.x += deltaY * 0.01;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
      } else {
        targetRotationY = mouseX * 0.4;
        targetRotationX = -mouseY * 0.4;
      }
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    // 6. Animation Loop
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Ambient auto-rotation
      if (isRotating && !isDragging) {
        coreMesh.rotation.y += 0.008;
        coreMesh.rotation.x += 0.004;
        ring1.rotation.z += 0.012;
        ring2.rotation.z -= 0.009;

        // Smooth parallax towards mouse target
        group.rotation.y += (targetRotationY - group.rotation.y) * 0.05;
        group.rotation.x += (targetRotationX - group.rotation.x) * 0.05;
      }

      // Gentle wave on particles
      particles.rotation.y = elapsedTime * 0.03;

      renderer.render(scene, camera);
    };

    animate();

    // 7. Handle Resize
    const handleResize = () => {
      if (!container) return;
      const newWidth = container.clientWidth;
      const newHeight = container.clientHeight;
      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [isRotating]);

  const toggleWireframe = () => {
    setWireframeMode((prev) => {
      const next = !prev;
      materialsRef.current.forEach((mat: any) => {
        if ('wireframe' in mat) mat.wireframe = next;
      });
      return next;
    });
  };

  return (
    <div className="relative w-full h-[450px] lg:h-[520px] rounded-3xl overflow-hidden bg-slate-950/80 border border-slate-800 shadow-[0_0_50px_rgba(59,130,246,0.15)] flex items-center justify-center group">
      {/* Three.js WebGL Target Canvas */}
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Cyber HUD Overlays */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2 pointer-events-none">
        <div className="px-3 py-1 rounded-full bg-blue-950/80 border border-blue-500/40 text-[11px] font-mono text-cyan-300 flex items-center gap-1.5 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          <span>WEBGL 3D ENGINE • 60 FPS</span>
        </div>
        <div className="hidden sm:flex px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700 text-[10px] font-mono text-slate-400">
          THREE.JS PBR SHADER
        </div>
      </div>

      <div className="absolute bottom-4 left-4 z-10 pointer-events-none text-[11px] text-slate-400 font-mono bg-slate-950/60 px-3 py-1.5 rounded-xl border border-slate-800 backdrop-blur-sm">
        💡 Kéo chuột để xoay mô hình 3D đa chiều
      </div>

      {/* Interactive Controls Overlay */}
      <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
        <button
          onClick={toggleWireframe}
          className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 backdrop-blur-md transition ${
            wireframeMode
              ? 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/30'
              : 'bg-slate-900/80 text-cyan-400 border border-slate-700 hover:bg-slate-800'
          }`}
          title="Chế độ hiển thị lưới Wireframe 3D"
        >
          <Orbit className="w-3.5 h-3.5" />
          <span>{wireframeMode ? 'LƯỚI: BẬT' : 'WIREFRAME'}</span>
        </button>

        <button
          onClick={() => setIsRotating((r) => !r)}
          className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 backdrop-blur-md transition ${
            isRotating
              ? 'bg-blue-600/90 text-white'
              : 'bg-slate-900/80 text-slate-300 border border-slate-700 hover:bg-slate-800'
          }`}
          title="Bật/Tắt tự động xoay"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isRotating ? 'TỰ XOAY' : 'TẠM DỪNG'}</span>
        </button>
      </div>
    </div>
  );
}
