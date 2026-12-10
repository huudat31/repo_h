'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Rotate3D,
  ArrowLeft,
  ShoppingCart,
  Sparkles,
  Zap,
  Cpu,
  Layers,
  ShieldCheck,
  Compass,
} from 'lucide-react';
import VirtualShowroom3D from '@/components/3d/VirtualShowroom3D';
import { getCart } from '@/lib/cart-store';

export default function ShowroomPage() {
  const [cartCount, setCartCount] = React.useState(0);

  React.useEffect(() => {
    const update = () => {
      const c = getCart();
      setCartCount(c.reduce((sum, item) => sum + item.quantity, 0));
    };
    update();
    window.addEventListener('cart_updated', update);
    return () => window.removeEventListener('cart_updated', update);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Top Cyber Navigation Bar */}
      <header className="h-16 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl px-4 lg:px-8 flex items-center justify-between z-30 sticky top-0">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-cyan-400 transition px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>VỀ TRANG CHỦ</span>
          </Link>

          <div className="h-4 w-px bg-slate-800 hidden sm:block" />

          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_10px_#22d3ee]" />
            <h1 className="text-sm font-black tracking-wider font-mono text-white">
              VIRTUAL 3D SHOWROOM EXPERIENCE
            </h1>
          </div>
        </div>

        {/* Live Tech Badges */}
        <div className="hidden lg:flex items-center gap-3 text-[11px] font-mono">
          <div className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-cyan-500/30 text-cyan-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            <span>THREE.JS WEBGL RENDERER</span>
          </div>
          <div className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-purple-500/30 text-purple-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            <span>PBR MATERIALS 60 FPS</span>
          </div>
        </div>

        {/* Cart Quick Link */}
        <div className="flex items-center gap-3">
          <Link
            href="/cart"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 transition"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="hidden sm:inline">Giỏ Hàng</span>
            {cartCount > 0 && (
              <span className="px-1.5 py-0.2 bg-white text-blue-900 rounded-full font-black text-[10px]">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Main 3D Canvas Area */}
      <main className="flex-1 relative flex flex-col p-2 sm:p-4">
        <div className="w-full flex-1 min-h-[calc(100vh-100px)]">
          <VirtualShowroom3D />
        </div>
      </main>
    </div>
  );
}
