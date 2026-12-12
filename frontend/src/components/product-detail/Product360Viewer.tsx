'use client';

import dynamic from 'next/dynamic';
import { useState, useRef } from 'react';
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import { getProductModelUrl } from '@/components/3d/model-url';

const Product3DCanvasViewer = dynamic(() => import('@/components/3d/Product3DCanvasViewer'), {
  ssr: false,
  loading: () => <p role="status" className="p-10 text-center text-sm text-store-muted">Đang mở mô hình 3D…</p>,
});

type Mode = 'gallery' | '360' | '3d' | 'video';

function videoEmbed(url?: string | null) {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    let id: string | null = null;
    if (parsed.hostname === 'youtu.be') id = parsed.pathname.slice(1);
    else if (['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(parsed.hostname)) {
      id = parsed.pathname.startsWith('/embed/') ? parsed.pathname.slice('/embed/'.length) : parsed.searchParams.get('v');
    }
    if (id && id !== 'dQw4w9WgXcQ' && /^[\w-]{11}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
  } catch {
    return undefined;
  }
  return undefined;
}

export default function Product360Viewer({ images, media360Urls = [], videoUrl, model3dUrl, productName }: {
  images: string[];
  media360Urls?: string[];
  videoUrl?: string | null;
  model3dUrl?: string | null;
  productName: string;
}) {
  const [mode, setMode] = useState<Mode>('gallery');
  const [imageIndex, setImageIndex] = useState(0);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [failedImage, setFailedImage] = useState<string>();
  const start = useRef<number | null>(null);
  const frames = media360Urls;
  const embed = videoEmbed(videoUrl);
  const image = mode === '360' ? frames[currentFrame] : images[imageIndex];
  const modes: { value: Mode; title: string }[] = [{ value: 'gallery', title: 'Hình ảnh' }];
  if (frames.length > 1) modes.push({ value: '360', title: 'Ảnh 360°' });
  if (embed) modes.push({ value: 'video', title: 'Video' });
  const modelUrl = getProductModelUrl(model3dUrl);
  if (modelUrl) modes.push({ value: '3d', title: 'Mô hình 3D' });

  function moveFrame(step: number) {
    setCurrentFrame((frame) => (frame + step + frames.length) % frames.length);
  }

  return (
    <div className="space-y-3">
      {modes.length > 1 && (
        <nav aria-label="Nội dung đa phương tiện" className="flex flex-wrap gap-2">
          {modes.map(({ value, title }) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              aria-pressed={mode === value}
              className={`min-h-10 rounded-lg border px-3.5 py-1.5 text-sm font-semibold transition-colors duration-150 ${
                mode === value
                  ? 'border-store-primary bg-store-primary text-white'
                  : 'border-store-border bg-white text-store-ink hover:border-store-primary/40 hover:bg-store-secondary/60'
              }`}
            >
              {title}
            </button>
          ))}
        </nav>
      )}

      {mode === '3d' && modelUrl ? (
        <Product3DCanvasViewer modelUrl={modelUrl} productName={productName} image={images[0]} />
      ) : (
        <div className="relative grid aspect-[5/4] w-full place-items-center overflow-hidden rounded-2xl border border-store-border bg-store-subtle">
          {mode === 'video' && embed ? (
            <iframe src={embed} title={`Video về ${productName}`} allowFullScreen className="absolute inset-0 h-full w-full" />
          ) : image && failedImage !== image ? (
            <img
              src={image}
              alt={productName}
              draggable={false}
              onError={() => setFailedImage(image)}
              onPointerDown={(event) => { if (mode === '360') start.current = event.clientX; }}
              onPointerUp={(event) => {
                if (mode === '360' && start.current !== null) {
                  const delta = event.clientX - start.current;
                  if (Math.abs(delta) > 20) moveFrame(delta > 0 ? 1 : -1);
                  start.current = null;
                }
              }}
              className="absolute inset-0 h-full w-full object-contain p-5 mix-blend-multiply sm:p-7"
            />
          ) : (
            <p className="flex items-center gap-2 text-sm text-store-muted">
              <ImageOff className="h-5 w-5" aria-hidden="true" /> Chưa tải được hình ảnh
            </p>
          )}
          {mode === '360' && (
            <div className="absolute inset-x-3 bottom-3 flex justify-between">
              <button type="button" onClick={() => moveFrame(-1)} aria-label="Góc ảnh trước" className="grid h-11 w-11 place-items-center rounded-lg border border-store-border bg-white text-store-ink hover:bg-store-secondary">
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => moveFrame(1)} aria-label="Góc ảnh sau" className="grid h-11 w-11 place-items-center rounded-lg border border-store-border bg-white text-store-ink hover:bg-store-secondary">
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {mode === 'gallery' && images.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1" aria-label="Ảnh sản phẩm">
          {images.map((item, index) => (
            <button
              key={`${item}-${index}`}
              type="button"
              aria-label={`Ảnh ${index + 1}`}
              aria-pressed={imageIndex === index}
              onClick={() => setImageIndex(index)}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-store-subtle p-1 transition-colors ${
                imageIndex === index ? 'border-store-primary ring-2 ring-store-primary/20' : 'border-store-border hover:border-store-primary/40'
              }`}
            >
              <img src={item} alt="" className="h-full w-full object-contain mix-blend-multiply" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
