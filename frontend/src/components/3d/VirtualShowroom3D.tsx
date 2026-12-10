'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Rotate3D,
  Sparkles,
  Maximize2,
  Minimize2,
  Layers,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Volume2,
  VolumeX,
  Zap,
  Check,
  Eye,
  Info,
  RefreshCw,
  Box,
} from 'lucide-react';
import { formatPrice } from '@/lib/formatters';
import { addToCart } from '@/lib/cart-store';

export interface ShowroomProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number;
  category: string;
  brand: string;
  image: string;
  themeColor: number;
  accentColor: number;
  specs: Record<string, string>;
  highlights: string[];
}

export const SHOWROOM_PRODUCTS: ShowroomProduct[] = [
  {
    id: 'p-robot',
    name: 'Robot Hút Bụi Ecovacs Deebot T30 Pro Omni',
    slug: 'robot-hut-bui-ecovacs-deebot-t30-pro-omni',
    price: 18990000,
    originalPrice: 22990000,
    category: 'Robot & Smart Home',
    brand: 'Ecovacs',
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
    themeColor: 0x06b6d4, // Cyan
    accentColor: 0x38bdf8,
    highlights: ['Lực hút 11.000 Pa Vô địch', 'Giặt giẻ nước nóng 70°C', 'Lidar 3D TrueDetect AI'],
    specs: {
      'Lực hút': '11.000 Pa',
      'Công nghệ': 'Lidar SLAM 3D',
      'Pin': '5.200 mAh (290 phút)',
      'Bảo hành': '24 tháng',
    },
  },
  {
    id: 'p-1',
    name: 'Máy Giặt Sấy Panasonic Inverter 10.5 kg',
    slug: 'may-giat-say-panasonic-inverter-10kg',
    price: 16490000,
    originalPrice: 19990000,
    category: 'Điện Lạnh Cao Cấp',
    brand: 'Panasonic',
    image: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=600&q=80',
    themeColor: 0x3b82f6, // Blue
    accentColor: 0x60a5fa,
    highlights: ['Tiết kiệm điện 3Di Inverter', 'Diệt khuẩn Blue Ag+ 99.9%', 'Sấy Hybrid Dry'],
    specs: {
      'Khối lượng': '10.5 kg Giặt / 6kg Sấy',
      'Inverter': 'Tiết kiệm 42% điện',
      'Tốc độ vắt': '1400 vòng/phút',
      'Bảo hành': 'Động cơ 12 năm',
    },
  },
  {
    id: 'p-rog',
    name: 'Laptop Gaming ASUS ROG Zephyrus G16 OLED',
    slug: 'laptop-asus-rog-zephyrus-g16-oled-2026',
    price: 68990000,
    originalPrice: 74990000,
    category: 'Gaming & Đồ Họa AI',
    brand: 'ASUS ROG',
    image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80',
    themeColor: 0xef4444, // Red ROG
    accentColor: 0xf87171,
    highlights: ['Intel Core Ultra 9 NPU AI', 'NVIDIA RTX 4080 12GB', 'OLED 2.5K 240Hz Nebula'],
    specs: {
      'CPU': 'Core Ultra 9 185H',
      'GPU': 'RTX 4080 12GB GDDR6',
      'Màn hình': '16.0" 240Hz OLED',
      'RAM / SSD': '32GB / 2TB SSD',
    },
  },
  {
    id: 'p-tivi',
    name: 'Tivi OLED Sony Bravia XR 65" 4K 120Hz',
    slug: 'tv-oled-sony-bravia-xr-65-inch-4k',
    price: 43900000,
    originalPrice: 49900000,
    category: 'Tivi & Âm Thanh',
    brand: 'Sony',
    image: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=600&q=80',
    themeColor: 0xa855f7, // Purple
    accentColor: 0xc084fc,
    highlights: ['OLED Đen Thuần Khiết', 'Cognitive Processor XR', 'Acoustic Surface Sound 50W'],
    specs: {
      'Kích thước': '65 inch 4K OLED',
      'Tần số quét': '120 Hz HDMI 2.1 VRR',
      'Âm thanh': 'Màn hình phát âm thanh 50W',
      'Bảo hành': '24 tháng tận nhà',
    },
  },
  {
    id: 'p-fridge',
    name: 'Tủ Lạnh Panasonic Prime+ 540L 6 Cánh',
    slug: 'tu-lanh-panasonic-inverter-540l-prime-plus',
    price: 52900000,
    originalPrice: 58900000,
    category: 'Điện Lạnh Cao Cấp',
    brand: 'Panasonic',
    image: 'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=600&q=80',
    themeColor: 0x10b981, // Emerald
    accentColor: 0x34d399,
    highlights: ['Đông mềm Prime Fresh -3°C', 'Nanoe-X Khử mùi diệt khuẩn', 'Cửa kính gương bóng'],
    specs: {
      'Dung tích': '540 Lít (6 cửa)',
      'Làm lạnh': 'Panorama đa chiều',
      'Khử khuẩn': 'Nanoe-X thế hệ mới',
      'Bảo hành': 'Máy nén 12 năm',
    },
  },
  {
    id: 'p-2',
    name: 'Nồi Chiên Không Dầu Philips XXL 7.2L Rapid Air',
    slug: 'noi-chien-khong-dau-philips-xxl-7-2l',
    price: 4290000,
    originalPrice: 5690000,
    category: 'Gia Dụng Thông Minh',
    brand: 'Philips',
    image: 'https://images.unsplash.com/photo-1585515320310-259814833e62?auto=format&fit=crop&w=600&q=80',
    themeColor: 0xf59e0b, // Amber Gold
    accentColor: 0xfbbf24,
    highlights: ['Giảm 90% chất béo thừa', 'Rapid Air xoáy nhiệt 360°', 'Dung tích 7.2 Lít'],
    specs: {
      'Dung tích': '7.2 Lít (Gà nguyên con)',
      'Công suất': '2000 W siêu tốc',
      'Bảng điều khiển': 'Cảm ứng LED 16 chế độ',
      'Bảo hành': '24 tháng toàn cầu',
    },
  },
];

export default function VirtualShowroom3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExploded, setIsExploded] = useState(false);
  const [isWireframe, setIsWireframe] = useState(false);
  const [isAutoRotate, setIsAutoRotate] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [addedCart, setAddedCart] = useState(false);

  // Three.js References
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const productContainerRef = useRef<THREE.Group | null>(null);
  const materialsRef = useRef<THREE.Material[]>([]);
  const explodedPartsRef = useRef<{
    mesh: THREE.Object3D;
    origY: number;
    explodeY: number;
    origZ?: number;
    explodeZ?: number;
    origRotY?: number;
    explodeRotY?: number;
  }[]>([]);

  // Orbit state ref
  const orbitRef = useRef({
    theta: 0.6,
    phi: 0.35,
    radius: 5.5,
    isDragging: false,
    prevX: 0,
    prevY: 0,
  });

  // Synthesized Cyber Web Audio API Sounds
  const playCyberSound = (type: 'beep' | 'swoosh' | 'buy' | 'explode') => {
    if (!isAudioEnabled) return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'beep') {
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      } else if (type === 'swoosh') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.22);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
        osc.start();
        osc.stop(ctx.currentTime + 0.28);
      } else if (type === 'explode') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } else if (type === 'buy') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08);
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16);
        osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.24);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38);
        osc.start();
        osc.stop(ctx.currentTime + 0.38);
      }
    } catch {}
  };

  // Build the 3D model for the selected product inside productContainer
  const buildProductModel = (index: number, containerGroup: THREE.Group, wireframe: boolean) => {
    // Clear old children
    while (containerGroup.children.length > 0) {
      containerGroup.remove(containerGroup.children[0]);
    }
    explodedPartsRef.current = [];
    materialsRef.current = [];

    const prod = SHOWROOM_PRODUCTS[index];

    // MODEL 0: Ecovacs Deebot T30 Pro Omni (Robot vacuum)
    if (index === 0) {
      // Main disc chassis
      const chassisGeo = new THREE.CylinderGeometry(1.35, 1.35, 0.38, 48);
      const chassisMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        metalness: 0.85,
        roughness: 0.2,
        clearcoat: 1.0,
        wireframe,
      });
      materialsRef.current.push(chassisMat);
      const chassis = new THREE.Mesh(chassisGeo, chassisMat);
      chassis.position.y = 0.2;
      containerGroup.add(chassis);

      // Cyan Bumper Light Ring
      const bumperGeo = new THREE.TorusGeometry(1.36, 0.035, 16, 48);
      const bumperMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.9,
      });
      const bumper = new THREE.Mesh(bumperGeo, bumperMat);
      bumper.rotation.x = Math.PI / 2;
      bumper.position.y = 0.2;
      containerGroup.add(bumper);

      // Lidar Turret (Explodable)
      const turretGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 32);
      const turretMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.9,
        wireframe,
      });
      materialsRef.current.push(turretMat);
      const turret = new THREE.Mesh(turretGeo, turretMat);
      turret.position.y = 0.52;
      containerGroup.add(turret);

      // Spinning Lidar Sensor Cap
      const capGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.12, 24);
      const capMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.72;
      containerGroup.add(cap);

      // Dual Spinning Side Brushes
      const brushArmGeo = new THREE.BoxGeometry(0.65, 0.02, 0.05);
      const brushMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
      const brushL = new THREE.Mesh(brushArmGeo, brushMat);
      brushL.position.set(-1.0, 0.02, 0.6);
      brushL.rotation.y = 0.5;
      containerGroup.add(brushL);

      const brushR = new THREE.Mesh(brushArmGeo, brushMat);
      brushR.position.set(1.0, 0.02, 0.6);
      brushR.rotation.y = -0.5;
      containerGroup.add(brushR);

      explodedPartsRef.current.push({
        mesh: turret,
        origY: 0.52,
        explodeY: 1.5,
      });
      explodedPartsRef.current.push({
        mesh: cap,
        origY: 0.72,
        explodeY: 1.9,
      });
    }
    // MODEL 1: Panasonic Inverter Washer-Dryer 10.5kg
    else if (index === 1) {
      // Washer Body Cube
      const bodyGeo = new THREE.BoxGeometry(1.8, 2.2, 1.6);
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: 0x334155,
        metalness: 0.9,
        roughness: 0.22,
        clearcoat: 0.8,
        wireframe,
      });
      materialsRef.current.push(bodyMat);
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.3;
      containerGroup.add(body);

      // Drum Outer Bezel
      const drumRingGeo = new THREE.TorusGeometry(0.58, 0.09, 16, 48);
      const drumRingMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.7,
        metalness: 0.95,
      });
      const drumRing = new THREE.Mesh(drumRingGeo, drumRingMat);
      drumRing.position.set(0, 0.2, 0.82);
      containerGroup.add(drumRing);

      // Drum Glass Door (Explodable forward)
      const glassGeo = new THREE.CircleGeometry(0.52, 32);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        transmission: 0.92,
        opacity: 0.95,
        transparent: true,
        roughness: 0.08,
      });
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.set(0, 0.2, 0.84);
      containerGroup.add(glass);

      // LED Top Touch Control Strip
      const ledGeo = new THREE.BoxGeometry(1.2, 0.2, 0.02);
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0, 1.15, 0.81);
      containerGroup.add(led);

      explodedPartsRef.current.push({
        mesh: drumRing,
        origY: 0.2,
        explodeY: 0.2,
        origZ: 0.82,
        explodeZ: 1.8,
      });
      explodedPartsRef.current.push({
        mesh: glass,
        origY: 0.2,
        explodeY: 0.2,
        origZ: 0.84,
        explodeZ: 1.82,
      });
    }
    // MODEL 2: ASUS ROG Zephyrus G16 OLED
    else if (index === 2) {
      // Base Keyboard Chassis
      const lapBaseGeo = new THREE.BoxGeometry(2.1, 0.1, 1.45);
      const lapBaseMat = new THREE.MeshPhysicalMaterial({
        color: 0x18181b,
        metalness: 0.95,
        roughness: 0.15,
        wireframe,
      });
      materialsRef.current.push(lapBaseMat);
      const lapBase = new THREE.Mesh(lapBaseGeo, lapBaseMat);
      lapBase.position.y = 0.05;
      containerGroup.add(lapBase);

      // Glowing RGB Keyboard Deck
      const kbdGeo = new THREE.BoxGeometry(1.7, 0.02, 0.8);
      const kbdMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.9,
      });
      const kbd = new THREE.Mesh(kbdGeo, kbdMat);
      kbd.position.set(0, 0.11, -0.05);
      containerGroup.add(kbd);

      // 16" OLED Display Lid (Angled at 115 degrees)
      const screenGeo = new THREE.BoxGeometry(2.1, 1.35, 0.06);
      const screenMat = new THREE.MeshPhysicalMaterial({
        color: 0x050505,
        emissive: 0xef4444,
        emissiveIntensity: 0.45,
        metalness: 0.9,
        wireframe,
      });
      materialsRef.current.push(screenMat);
      const screen = new THREE.Mesh(screenGeo, screenMat);
      screen.position.set(0, 0.72, -0.7);
      screen.rotation.x = -Math.PI / 7;
      containerGroup.add(screen);

      explodedPartsRef.current.push({
        mesh: screen,
        origY: 0.72,
        explodeY: 1.6,
        origZ: -0.7,
        explodeZ: -0.3,
      });
      explodedPartsRef.current.push({
        mesh: kbd,
        origY: 0.11,
        explodeY: 0.75,
      });
    }
    // MODEL 3: Sony Bravia XR 65" OLED 4K
    else if (index === 3) {
      // Ultra-slim 65" OLED Screen
      const tvGeo = new THREE.BoxGeometry(2.8, 1.6, 0.05);
      const tvMat = new THREE.MeshPhysicalMaterial({
        color: 0x09090b,
        emissive: 0xa855f7,
        emissiveIntensity: 0.35,
        metalness: 0.95,
        roughness: 0.05,
        clearcoat: 1.0,
        wireframe,
      });
      materialsRef.current.push(tvMat);
      const tv = new THREE.Mesh(tvGeo, tvMat);
      tv.position.y = 0.7;
      containerGroup.add(tv);

      // Ambient Bias Backglow Plane
      const glowGeo = new THREE.BoxGeometry(2.6, 1.4, 0.01);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.35,
      });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.set(0, 0.7, -0.06);
      containerGroup.add(glow);

      // TV Stand Feet
      const footGeo = new THREE.BoxGeometry(0.06, 0.15, 0.55);
      const footMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.95 });
      const footL = new THREE.Mesh(footGeo, footMat);
      footL.position.set(-1.1, -0.05, 0);
      containerGroup.add(footL);

      const footR = new THREE.Mesh(footGeo, footMat);
      footR.position.set(1.1, -0.05, 0);
      containerGroup.add(footR);

      explodedPartsRef.current.push({
        mesh: tv,
        origY: 0.7,
        explodeY: 1.5,
        origZ: 0,
        explodeZ: 0.6,
      });
    }
    // MODEL 4: Panasonic Prime+ 540L (Refrigerators)
    else if (index === 4) {
      // Main Cabinet
      const fridgeGeo = new THREE.BoxGeometry(1.6, 2.7, 1.4);
      const fridgeMat = new THREE.MeshPhysicalMaterial({
        color: 0x1f2937,
        metalness: 0.9,
        roughness: 0.2,
        clearcoat: 0.9,
        wireframe,
      });
      materialsRef.current.push(fridgeMat);
      const fridge = new THREE.Mesh(fridgeGeo, fridgeMat);
      fridge.position.y = 0.55;
      containerGroup.add(fridge);

      // French Double Door Left
      const doorLGeo = new THREE.BoxGeometry(0.76, 1.4, 0.08);
      const doorMat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        metalness: 0.95,
        roughness: 0.1,
        wireframe,
      });
      materialsRef.current.push(doorMat);
      const doorL = new THREE.Mesh(doorLGeo, doorMat);
      doorL.position.set(-0.4, 1.05, 0.74);
      containerGroup.add(doorL);

      // French Double Door Right
      const doorR = new THREE.Mesh(doorLGeo, doorMat);
      doorR.position.set(0.4, 1.05, 0.74);
      containerGroup.add(doorR);

      // LED Touch Temperature Screen
      const ledGeo = new THREE.BoxGeometry(0.16, 0.45, 0.02);
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0.25, 1.05, 0.79);
      containerGroup.add(led);

      explodedPartsRef.current.push({
        mesh: doorL,
        origY: 1.05,
        explodeY: 1.05,
        origZ: 0.74,
        explodeZ: 1.4,
      });
      explodedPartsRef.current.push({
        mesh: doorR,
        origY: 1.05,
        explodeY: 1.05,
        origZ: 0.74,
        explodeZ: 1.4,
      });
    }
    // MODEL 5: Philips Airfryer XXL 7.2L Rapid Air
    else {
      // Main Aerodynamic Cylinder Chamber
      const fryerGeo = new THREE.CylinderGeometry(0.9, 1.1, 1.5, 36);
      const fryerMat = new THREE.MeshPhysicalMaterial({
        color: 0x18181b,
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 1.0,
        wireframe,
      });
      materialsRef.current.push(fryerMat);
      const fryer = new THREE.Mesh(fryerGeo, fryerMat);
      fryer.position.y = 0.35;
      containerGroup.add(fryer);

      // Rose Gold / Copper Trim Ring
      const trimGeo = new THREE.TorusGeometry(0.98, 0.045, 16, 36);
      const trimMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        metalness: 0.95,
        roughness: 0.2,
      });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.45;
      containerGroup.add(trim);

      // Glowing Top Digital Touch Screen
      const topScreenGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.05, 32);
      const topScreenMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const topScreen = new THREE.Mesh(topScreenGeo, topScreenMat);
      topScreen.position.y = 1.12;
      containerGroup.add(topScreen);

      // Fryer Basket Handle
      const handleGeo = new THREE.BoxGeometry(0.15, 0.45, 0.35);
      const handleMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.8 });
      const handle = new THREE.Mesh(handleGeo, handleMat);
      handle.position.set(0, -0.05, 1.05);
      containerGroup.add(handle);

      explodedPartsRef.current.push({
        mesh: topScreen,
        origY: 1.12,
        explodeY: 1.85,
      });
      explodedPartsRef.current.push({
        mesh: handle,
        origY: -0.05,
        explodeY: -0.05,
        origZ: 1.05,
        explodeZ: 1.85,
      });
    }
  };

  useEffect(() => {
    if (!mountRef.current) return;
    const mount = mountRef.current;
    const width = mount.clientWidth || 1000;
    const height = mount.clientHeight || 700;

    // 1. Scene & Atmosphere
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera Setup
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    cameraRef.current = camera;

    // 3. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    rendererRef.current = renderer;
    mount.appendChild(renderer.domElement);

    // 4. Vibrant Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0x38bdf8, 3.2); // Cyan Key Light
    dirLight1.position.set(6, 8, 7);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xa855f7, 2.8); // Purple Fill Light
    dirLight2.position.set(-6, -4, 5);
    scene.add(dirLight2);

    const spotLight = new THREE.SpotLight(0xffffff, 4.0); // Top spotlight onto stage
    spotLight.position.set(0, 10, 0);
    spotLight.angle = Math.PI / 4;
    spotLight.penumbra = 0.5;
    scene.add(spotLight);

    // 5. Showroom Stage & Neon Rings
    // Pedestal Base
    const baseGeo = new THREE.CylinderGeometry(2.4, 2.6, 0.4, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.95,
      roughness: 0.2,
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = -1.5;
    scene.add(base);

    // Glowing Neon Ring around Base
    const ringGeo = new THREE.TorusGeometry(2.45, 0.05, 16, 60);
    const ringMat = new THREE.MeshBasicMaterial({ color: SHOWROOM_PRODUCTS[selectedIndex].themeColor });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.3;
    scene.add(ring);

    // Glowing Grid Floor
    const grid = new THREE.GridHelper(30, 30, 0x0284c7, 0x1e293b);
    grid.position.y = -1.52;
    scene.add(grid);

    // Ceiling Holographic Halo
    const haloGeo = new THREE.TorusGeometry(6, 0.04, 16, 80);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 5.5;
    scene.add(halo);

    // Floating Cyber Particles
    const particleCount = 260;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePositions[i] = (Math.random() - 0.5) * 16;
      particlePositions[i + 1] = (Math.random() - 0.5) * 10;
      particlePositions[i + 2] = (Math.random() - 0.5) * 14;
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

    // 6. Product Container
    const productGroup = new THREE.Group();
    productContainerRef.current = productGroup;
    scene.add(productGroup);

    // Build initial model
    buildProductModel(selectedIndex, productGroup, isWireframe);

    // 7. Mouse Orbit Drag Setup
    let isMouseDown = false;

    const onMouseDown = (e: MouseEvent) => {
      isMouseDown = true;
      orbitRef.current.isDragging = true;
      orbitRef.current.prevX = e.clientX;
      orbitRef.current.prevY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isMouseDown) return;
      const dx = e.clientX - orbitRef.current.prevX;
      const dy = e.clientY - orbitRef.current.prevY;
      orbitRef.current.theta += dx * 0.008;
      orbitRef.current.phi = Math.max(-0.2, Math.min(0.9, orbitRef.current.phi - dy * 0.008));
      orbitRef.current.prevX = e.clientX;
      orbitRef.current.prevY = e.clientY;
    };

    const onMouseUp = () => {
      isMouseDown = false;
      orbitRef.current.isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRef.current.radius = Math.max(3.2, Math.min(8.5, orbitRef.current.radius + e.deltaY * 0.004));
    };

    mount.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    mount.addEventListener('wheel', onWheel, { passive: false });

    // 8. Animation Loop
    let animId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Auto-rotation when not dragging
      if (isAutoRotate && !orbitRef.current.isDragging) {
        orbitRef.current.theta += 0.004;
      }

      // Camera Position in Spherical Coordinates
      const r = orbitRef.current.radius;
      const theta = orbitRef.current.theta;
      const phi = orbitRef.current.phi;

      camera.position.x = r * Math.sin(theta) * Math.cos(phi);
      camera.position.y = r * Math.sin(phi) + 0.4;
      camera.position.z = r * Math.cos(theta) * Math.cos(phi);
      camera.lookAt(0, 0.2, 0);

      // Ceiling ring & particle animation
      halo.rotation.z += 0.002;
      particles.rotation.y = elapsed * 0.02;

      renderer.render(scene, camera);
    };
    animate();

    // 9. Resize Handling
    const handleResize = () => {
      if (!mount) return;
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      mount.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      mount.removeEventListener('wheel', onWheel);
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  // Update model when selectedIndex changes
  useEffect(() => {
    if (productContainerRef.current) {
      buildProductModel(selectedIndex, productContainerRef.current, isWireframe);
      setIsExploded(false);
    }
  }, [selectedIndex, isWireframe]);

  // Handle Exploded View Toggle
  const toggleExplodedView = () => {
    setIsExploded((prev) => {
      const next = !prev;
      playCyberSound('explode');
      explodedPartsRef.current.forEach((part) => {
        part.mesh.position.y = next ? part.explodeY : part.origY;
        if (part.origZ !== undefined && part.explodeZ !== undefined) {
          part.mesh.position.z = next ? part.explodeZ : part.origZ;
        }
      });
      return next;
    });
  };

  const toggleWireframe = () => {
    setIsWireframe((prev) => {
      const next = !prev;
      playCyberSound('beep');
      materialsRef.current.forEach((mat: any) => {
        if ('wireframe' in mat) mat.wireframe = next;
      });
      return next;
    });
  };

  const handleNextProduct = () => {
    setSelectedIndex((prev) => (prev + 1) % SHOWROOM_PRODUCTS.length);
    playCyberSound('swoosh');
  };

  const handlePrevProduct = () => {
    setSelectedIndex((prev) => (prev - 1 + SHOWROOM_PRODUCTS.length) % SHOWROOM_PRODUCTS.length);
    playCyberSound('swoosh');
  };

  const resetCamera = () => {
    orbitRef.current.theta = 0.6;
    orbitRef.current.phi = 0.35;
    orbitRef.current.radius = 5.5;
    playCyberSound('beep');
  };

  const handleAddToCart = () => {
    const prod = SHOWROOM_PRODUCTS[selectedIndex];
    addToCart({
      id: prod.id,
      name: prod.name,
      slug: prod.slug,
      price: prod.price,
      image: prod.image,
      specs: prod.specs,
    });
    playCyberSound('buy');
    setAddedCart(true);
    setTimeout(() => setAddedCart(false), 2200);
  };

  const current = SHOWROOM_PRODUCTS[selectedIndex];

  return (
    <div
      className={`relative w-full overflow-hidden select-none bg-slate-950 transition-all duration-500 ${
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen'
          : 'h-[650px] lg:h-[750px] rounded-3xl border border-cyan-500/30 shadow-[0_0_50px_rgba(6,182,212,0.15)]'
      }`}
    >
      {/* 1. DEDICATED THREE.JS CANVAS MOUNT */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing z-0"
      />

      {/* 2. TOP SPATIAL HUD OVERLAY */}
      <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between pointer-events-none">
        {/* Status indicator */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-cyan-500/40 text-xs font-mono text-cyan-300 flex items-center gap-2 backdrop-blur-md shadow-lg shadow-cyan-500/20">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#22d3ee]" />
            <span className="font-bold tracking-wide">3D VIRTUAL SHOWROOM [INTERACTIVE WEBGL]</span>
          </div>

          <button
            onClick={() => setIsAudioEnabled((a) => !a)}
            className="p-2 rounded-full bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-cyan-400 hover:border-cyan-500 transition backdrop-blur-md"
            title={isAudioEnabled ? 'Tắt âm thanh tương tác' : 'Bật hiệu ứng âm thanh 3D'}
          >
            {isAudioEnabled ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        {/* Top Controls: Wireframe, Exploded View, Reset Camera, Fullscreen */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={toggleWireframe}
            className={`p-2 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 backdrop-blur-md transition ${
              isWireframe
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30'
                : 'bg-slate-900/80 text-slate-300 border border-slate-700 hover:text-cyan-400'
            }`}
            title="Bật/Tắt chế độ khung lưới 3D Wireframe"
          >
            <Box className="w-4 h-4" />
          </button>

          <button
            onClick={resetCamera}
            className="p-2 rounded-xl bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-cyan-400 hover:border-cyan-500 transition backdrop-blur-md"
            title="Đặt lại góc nhìn máy quay"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={toggleExplodedView}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 backdrop-blur-md transition ${
              isExploded
                ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-black shadow-lg shadow-cyan-500/40'
                : 'bg-slate-900/80 text-cyan-400 border border-slate-700 hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isExploded ? 'THU GỌN LINH KIỆN' : 'BÓC TÁCH LINH KIỆN 3D'}</span>
          </button>

          <button
            onClick={() => setIsFullscreen((f) => !f)}
            className="p-2 rounded-xl bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white backdrop-blur-md transition"
            title={isFullscreen ? 'Thu nhỏ giao diện' : 'Toàn màn hình không gian 3D'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 3. SPATIAL PRODUCT FOCUS HUD (FLOATING IN 3D SPACE ON LEFT) */}
      <div className="absolute top-16 left-6 z-20 max-w-sm w-full pointer-events-auto animate-in fade-in slide-in-from-left duration-500">
        <div className="bg-slate-950/85 backdrop-blur-xl rounded-2xl border border-slate-800/80 p-5 shadow-2xl space-y-3.5 shadow-black/90">
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono text-cyan-400 mb-1">
              <span>{current.category}</span>
              <span className="font-extrabold uppercase px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30">
                {current.brand}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-white leading-snug">{current.name}</h2>
          </div>

          {/* Pricing Box */}
          <div className="flex items-baseline gap-3 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-xl font-black text-red-500 font-mono tracking-tight">
              {formatPrice(current.price)}
            </span>
            {current.originalPrice && (
              <span className="text-xs text-slate-500 line-through">
                {formatPrice(current.originalPrice)}
              </span>
            )}
          </div>

          {/* Key Highlights */}
          <div className="flex flex-wrap gap-1.5">
            {current.highlights.map((h, i) => (
              <span
                key={i}
                className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 text-cyan-300 border border-cyan-500/20 font-mono"
              >
                ✓ {h}
              </span>
            ))}
          </div>

          {/* Technical Specs Floating Pills */}
          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            {Object.entries(current.specs).map(([k, v]) => (
              <div key={k} className="p-2 rounded-lg bg-slate-900/80 border border-slate-800/80">
                <span className="text-slate-400 block text-[10px]">{k}</span>
                <span className="text-slate-200 font-bold truncate block">{v}</span>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleAddToCart}
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25 transition active:scale-95"
            >
              {addedCart ? (
                <>
                  <Check className="w-4 h-4 text-white" />
                  <span>Đã Thêm Vào Giỏ!</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-4 h-4" />
                  <span>Mua Sản Phẩm Này</span>
                </>
              )}
            </button>

            <a
              href={`/products/${current.slug}`}
              className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition"
              title="Xem thông số kỹ thuật chi tiết"
            >
              <Info className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      {/* 4. CINEMATIC PRODUCT SWITCHER ARROWS */}
      <div className="absolute top-1/2 -translate-y-1/2 left-4 z-20 pointer-events-auto">
        <button
          onClick={handlePrevProduct}
          className="p-3 rounded-full bg-slate-900/80 hover:bg-cyan-500 hover:text-slate-950 text-slate-300 border border-slate-700 transition backdrop-blur-md shadow-xl"
          title="Xem sản phẩm trước"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      </div>

      <div className="absolute top-1/2 -translate-y-1/2 right-4 z-20 pointer-events-auto">
        <button
          onClick={handleNextProduct}
          className="p-3 rounded-full bg-slate-900/80 hover:bg-cyan-500 hover:text-slate-950 text-slate-300 border border-slate-700 transition backdrop-blur-md shadow-xl"
          title="Xem sản phẩm kế tiếp"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* 5. BOTTOM 3D PRODUCT SELECTION DOCK */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-2xl w-full px-4">
        <div className="bg-slate-950/85 backdrop-blur-xl rounded-2xl border border-slate-800 p-2 shadow-2xl flex items-center justify-between gap-2 overflow-x-auto">
          {SHOWROOM_PRODUCTS.map((prod, idx) => {
            const isActive = idx === selectedIndex;
            return (
              <button
                key={prod.id}
                onClick={() => {
                  setSelectedIndex(idx);
                  playCyberSound('beep');
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl transition text-left shrink-0 ${
                  isActive
                    ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/20'
                    : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:bg-slate-800/80'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={prod.image} alt={prod.name} className="w-8 h-8 object-contain rounded" />
                <div className="hidden sm:block">
                  <div className="text-[11px] font-bold truncate max-w-[110px] text-white">
                    {prod.name}
                  </div>
                  <div className="text-[10px] text-red-400 font-mono">{formatPrice(prod.price)}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. HELPER HINT */}
      <div className="absolute bottom-4 right-4 z-10 pointer-events-none hidden md:flex items-center gap-1.5 text-[11px] font-mono text-slate-400 bg-slate-950/70 px-3 py-1.5 rounded-xl border border-slate-800 backdrop-blur-md">
        <Rotate3D className="w-3.5 h-3.5 text-cyan-400" />
        <span>Kéo chuột để xoay 360° • Cuộn chuột để thu phóng • Bấm nút để bóc tách 3D</span>
      </div>
    </div>
  );
}
