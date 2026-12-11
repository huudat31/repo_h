'use client';

import ModelViewport from './ModelViewport';

export default function Product3DCanvasViewer(props: { modelUrl: string; productName: string; image?: string }) {
  return <ModelViewport key={props.modelUrl} {...props} />;
}
