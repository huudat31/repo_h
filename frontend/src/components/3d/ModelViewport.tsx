'use client';

import dynamic from 'next/dynamic';
import { Maximize, Minimize, Plus, Minus, RotateCcw, Rotate3D, Layers3, Grid2X2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PreviewKind } from './appliance-previews';
import type { ModelState } from './ModelCanvas';

const ModelCanvas = dynamic(() => import('./ModelCanvas'), { ssr: false });

const buttonClass = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-store-border-strong bg-white px-2.5 text-sm font-medium text-store-ink transition-colors duration-150 hover:border-store-primary/40 hover:bg-store-secondary/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-store-primary disabled:opacity-50 aria-pressed:border-store-primary aria-pressed:bg-store-secondary aria-pressed:text-store-primary';
const iconClass = 'h-4 w-4 shrink-0';

export default function ModelViewport({ productName, modelUrl, preview, image }: {
  productName: string;
  modelUrl?: string;
  preview?: PreviewKind;
  image?: string;
}) {
  const fullscreenHost = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [supportsFullscreen, setSupportsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [state, setState] = useState<ModelState>({ stage: 'loading' });
  const [command, setCommand] = useState<{ action: 'reset' | 'closer' | 'farther'; sequence: number }>({ action: 'reset', sequence: 0 });
  const [exploded, setExploded] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failedImage, setFailedImage] = useState<string>();
  const ready = state.stage === 'ready';
  const isIllustration = Boolean(preview && !modelUrl);

  useEffect(() => {
    setSupportsFullscreen(Boolean(document.fullscreenEnabled && fullscreenHost.current?.requestFullscreen));
    function handleFullscreen() {
      setFullscreen(document.fullscreenElement === fullscreenHost.current);
    }
    document.addEventListener('fullscreenchange', handleFullscreen);
    return () => document.removeEventListener('fullscreenchange', handleFullscreen);
  }, []);

  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === fullscreenHost.current) await document.exitFullscreen();
      else await fullscreenHost.current?.requestFullscreen();
    } catch {
      setFullscreenError(true);
    }
  }

  function view(action: typeof command.action) {
    setCommand((previous) => ({ action, sequence: previous.sequence + 1 }));
  }

  return (
    <div ref={fullscreenHost} className={`flex min-w-0 flex-col overflow-hidden border border-store-border bg-white ${fullscreen ? 'h-full w-full' : 'rounded-xl'}`}>
      <div className={`relative bg-store-subtle ${fullscreen ? 'min-h-0 flex-1' : 'aspect-[6/5] min-h-[320px] sm:aspect-[7/5] md:aspect-[8/5]'}`}>
        <ModelCanvas
          key={attempt}
          modelUrl={modelUrl}
          preview={preview}
          onState={setState}
          viewCommand={command}
          wireframe={wireframe}
          exploded={exploded}
          autoRotate={autoRotate}
        />
        {state.stage !== 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-auto bg-store-subtle p-5 text-center">
            {image && image !== failedImage && (
              <img src={image} alt={productName} width={320} height={240} decoding="async" onError={() => setFailedImage(image)} className="h-[50%] w-full object-contain mix-blend-multiply" />
            )}
            {state.stage === 'loading' ? (
              <div className="space-y-2 text-sm font-medium text-store-ink" role="status">
                <p>Đang tải mô hình 3D{state.progress !== undefined ? ` (${state.progress}%)` : '…'}</p>
                <progress aria-label="Tiến độ tải mô hình" value={state.progress} max={100} className="h-2 max-w-full accent-store-primary" />
              </div>
            ) : (
              <>
                <p role="status" className="max-w-sm text-sm font-medium leading-relaxed text-store-muted">
                  {state.stage === 'unsupported'
                    ? 'Thiết bị hoặc trình duyệt không hỗ trợ WebGL 2 để xem mô hình 3D.'
                    : 'Chưa mở được mô hình 3D.'}
                </p>
                {state.stage === 'error' && <button type="button" onClick={() => { setState({ stage: 'loading' }); setAttempt((count) => count + 1); }} className={buttonClass}>Tải lại mô hình</button>}
              </>
            )}
          </div>
        )}
      </div>
      <div className="border-t border-store-border px-3 py-3 sm:px-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Điều khiển góc nhìn 3D">
          <button type="button" className={buttonClass} disabled={!ready} onClick={() => view('closer')} aria-label="Phóng to"><Plus className={iconClass} aria-hidden="true" /></button>
          <button type="button" className={buttonClass} disabled={!ready} onClick={() => view('farther')} aria-label="Thu nhỏ"><Minus className={iconClass} aria-hidden="true" /></button>
          <button type="button" className={buttonClass} disabled={!ready} onClick={() => view('reset')} aria-label="Đặt lại góc nhìn"><RotateCcw className={iconClass} aria-hidden="true" /></button>
          <button type="button" className={buttonClass} disabled={!ready} aria-pressed={autoRotate} onClick={() => setAutoRotate(!autoRotate)}><Rotate3D className={iconClass} aria-hidden="true" />Tự xoay</button>
          {isIllustration && <button type="button" className={buttonClass} disabled={!ready} aria-pressed={exploded} onClick={() => setExploded(!exploded)}><Layers3 className={iconClass} aria-hidden="true" />Tách lớp</button>}
          <button type="button" className={buttonClass} disabled={!ready} aria-pressed={wireframe} onClick={() => setWireframe(!wireframe)}><Grid2X2 className={iconClass} aria-hidden="true" />Khung lưới</button>
          {supportsFullscreen && <button type="button" className={buttonClass} disabled={!ready && !fullscreen} aria-label={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'} aria-pressed={fullscreen} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize className={iconClass} aria-hidden="true" /> : <Maximize className={iconClass} aria-hidden="true" />}
          </button>}
        </div>
        {isIllustration && <p className="mt-2 text-xs font-semibold text-store-ink">Mô hình minh họa cho loại thiết bị</p>}
        {ready && <p className="mt-1 text-xs leading-5 text-store-muted">Kéo để xoay, cuộn hoặc chụm hai ngón tay để thu phóng.</p>}
        {fullscreenError && <p className="mt-2 text-sm text-store-muted" role="status">Không mở được chế độ toàn màn hình.</p>}
      </div>
    </div>
  );
}
