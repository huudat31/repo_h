'use client';

import { useEffect, useRef } from 'react';
import {
  Box3, Color, DirectionalLight, Group, HemisphereLight, InstancedMesh, Line, Mesh, MeshStandardMaterial, Points, Skeleton, SkinnedMesh,
  PerspectiveCamera, Scene, Sphere, Texture, TOUCH, Vector3, WebGLRenderer,
} from 'three';
import type { Material, Object3D, Texture as ThreeTexture } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createAppliancePreview } from './appliance-previews';
import type { PreviewKind } from './appliance-previews';

export type ModelState = { stage: 'loading'; progress?: number } | { stage: 'ready' | 'error' | 'unsupported' };
type ActivatedModel = ReturnType<typeof createAppliancePreview>;

type Props = {
  modelUrl?: string;
  preview?: PreviewKind;
  wireframe: boolean;
  exploded: boolean;
  autoRotate: boolean;
  viewCommand: { action: 'reset' | 'closer' | 'farther'; sequence: number };
  onState: (state: ModelState) => void;
};

function disposeObject(root: Object3D) {
  const materials = new Set<Material>();
  const textures = new Set<ThreeTexture>();
  const geometries = new Set<Mesh['geometry']>();
  const bitmaps = new Set<ImageBitmap>();
  const skeletons = new Set<Skeleton>();

  root.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Line || object instanceof Points)) return;
    if (object instanceof SkinnedMesh) skeletons.add(object.skeleton);
    if (object instanceof InstancedMesh) object.dispose();
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (!(value instanceof Texture)) continue;
        textures.add(value);
        if (typeof ImageBitmap !== 'undefined' && value.source.data instanceof ImageBitmap) bitmaps.add(value.source.data);
      }
    }
  });
  skeletons.forEach((skeleton) => skeleton.dispose());
  textures.forEach((texture) => texture.dispose());
  bitmaps.forEach((bitmap) => bitmap.close());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

export default function ModelCanvas({ modelUrl, preview, wireframe, exploded, autoRotate, viewCommand, onState }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<ActivatedModel>();
  const runtimeRef = useRef<{
    anchor: Group;
    controls: OrbitControls;
    camera: PerspectiveCamera;
    frameModel: () => void;
    requestFrame: () => void;
    usable: () => boolean;
  }>();
  const settingsRef = useRef({ wireframe, exploded, autoRotate });
  const stateCallback = useRef(onState);

  useEffect(() => { stateCallback.current = onState; }, [onState]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: WebGLRenderer;
    const canvas = document.createElement('canvas');
    try {
      const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' });
      if (!context) {
        stateCallback.current({ stage: 'unsupported' });
        return;
      }
      renderer = new WebGLRenderer({ canvas, context });
    } catch {
      stateCallback.current({ stage: 'unsupported' });
      return;
    }

    renderer.domElement.className = 'block h-full w-full touch-none';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    scene.background = new Color('#edf2f7');
    scene.add(new HemisphereLight(0xffffff, 0x7d8ea3, 2.1));
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 5, 4);
    scene.add(key);
    const fill = new DirectionalLight(0xd7e8fa, 1.05);
    fill.position.set(-4, 3, -3);
    scene.add(fill);

    const camera = new PerspectiveCamera(36, 1, 0.01, 1000);
    const modelRoot = new Group();
    scene.add(modelRoot);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.enablePan = false;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI * 0.70;
    controls.autoRotateSpeed = 1.3;
    controls.touches.TWO = TOUCH.DOLLY_ROTATE;

    let visible = true;
    let current = true;
    let raf = 0;
    let lastTime = 0;
    const scale = new Vector3();
    const cameraDirection = new Vector3(0.95, 0.53, 1.4).normalize();

    function requestFrame() {
      if (!raf && visible && current && !document.hidden) raf = requestAnimationFrame(render);
    }

    function render(now: number) {
      raf = 0;
      const seconds = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60;
      lastTime = now;
      const currentSettings = settingsRef.current;
      let settling = false;
      const parts = activeRef.current?.parts ?? [];

      for (const part of parts) {
        const end = scale.copy(part.origin).addScaledVector(part.offset, currentSettings.exploded ? 1 : 0);
        if (part.mesh.position.distanceToSquared(end) > 0.000005) {
          part.mesh.position.lerp(end, 1 - Math.exp(-seconds * 16));
          settling = true;
        } else {
          part.mesh.position.copy(end);
        }
      }

      controls.autoRotate = currentSettings.autoRotate;
      const moving = controls.update(seconds);
      renderer.render(scene, camera);
      if (moving || settling || currentSettings.autoRotate) requestFrame();
    }

    function frameModel() {
      const active = activeRef.current;
      if (!active) return;
      const bounds = new Box3().setFromObject(active.model);
      const sphere = bounds.getBoundingSphere(new Sphere());
      const radius = Math.max(sphere.radius, 0.2);
      const halfVertical = camera.fov * Math.PI / 360;
      const halfHorizontal = Math.atan(Math.tan(halfVertical) * camera.aspect);
      const halfAngle = Math.min(halfVertical, halfHorizontal);
      const distance = radius * 1.35 / Math.sin(halfAngle);

      controls.target.copy(sphere.center);
      controls.minDistance = radius * 1.25;
      controls.maxDistance = distance * 2.2;
      camera.near = Math.max(0.001, radius / 250);
      camera.far = distance * 8;
      camera.position.copy(sphere.center).addScaledVector(cameraDirection, distance);
      camera.updateProjectionMatrix();
      controls.update();
      requestFrame();
    }

    let previousAspect = 0;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (!previousAspect || Math.abs(previousAspect - camera.aspect) > 0.35) frameModel();
      previousAspect = camera.aspect;
      requestFrame();
    });
    resize.observe(host);

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) requestFrame();
    });
    intersection.observe(host);

    function contextLost(event: Event) {
      event.preventDefault();
      current = false;
      cancelAnimationFrame(raf);
      stateCallback.current({ stage: 'error' });
    }

    controls.addEventListener('change', requestFrame);
    document.addEventListener('visibilitychange', requestFrame);
    renderer.domElement.addEventListener('webglcontextlost', contextLost);
    runtimeRef.current = { anchor: modelRoot, controls, camera, frameModel, requestFrame, usable: () => current };
    requestFrame();

    return () => {
      current = false;
      cancelAnimationFrame(raf);
      intersection.disconnect();
      resize.disconnect();
      document.removeEventListener('visibilitychange', requestFrame);
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      controls.removeEventListener('change', requestFrame);
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      runtimeRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime?.usable()) return;
    const activeRuntime = runtime;
    const request = new AbortController();
    stateCallback.current({ stage: 'loading' });

    function attach(stage: ActivatedModel) {
      if (request.signal.aborted || !activeRuntime.usable()) {
        disposeObject(stage.model);
        return;
      }
      activeRef.current = stage;
      activeRuntime.anchor.add(stage.model);
      stage.model.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (material instanceof MeshStandardMaterial) {
            material.wireframe = settingsRef.current.wireframe;
            material.needsUpdate = true;
          }
        }
      });
      activeRuntime.frameModel();
      stateCallback.current({ stage: 'ready' });
    }

    if (!modelUrl && preview) attach(createAppliancePreview(preview));
    if (modelUrl) {
      void loadModel(modelUrl, request.signal, (progress) => {
        if (activeRuntime.usable()) stateCallback.current({ stage: 'loading', progress });
      })
        .then((model) => attach({ model, parts: [] }))
        .catch(() => {
          if (!request.signal.aborted) stateCallback.current({ stage: 'error' });
        });
    }

    return () => {
      request.abort();
      const active = activeRef.current;
      if (active) {
        runtime.anchor.remove(active.model);
        disposeObject(active.model);
        activeRef.current = undefined;
      }
    };
  }, [modelUrl, preview]);

  useEffect(() => {
    settingsRef.current = { wireframe, exploded, autoRotate };
    activeRef.current?.model.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if ('wireframe' in material && material.wireframe !== wireframe) {
          material.wireframe = wireframe;
          material.needsUpdate = true;
        }
      }
    });
    runtimeRef.current?.requestFrame();
  }, [wireframe, exploded, autoRotate]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime || !activeRef.current || !viewCommand.sequence) return;
    if (viewCommand.action === 'reset') {
      runtime.frameModel();
      return;
    }
    const { camera, controls } = runtime;
    const direction = new Vector3().subVectors(camera.position, controls.target);
    const distance = direction.length() * (viewCommand.action === 'closer' ? 0.8 : 1.25);
    direction.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, distance)));
    camera.position.copy(controls.target).add(direction);
    controls.update();
    runtime.requestFrame();
  }, [viewCommand]);

  return <div ref={hostRef} className="absolute inset-0" />;
}

async function loadModel(url: string, signal: AbortSignal, onProgress: (percent: number) => void) {
  const resolved = new URL(url, window.location.href);
  const timeout = AbortSignal.timeout(15_000);
  const response = await fetch(resolved, { signal: AbortSignal.any([signal, timeout]), credentials: 'omit' });
  if (!response.ok) throw new Error('Model request failed');
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const size = Number(response.headers.get('content-length'));
  if (size && response.body) {
    const [progress, payload] = response.body.tee();
    const reader = progress.getReader();
    let loaded = 0;
    const update = async () => {
      try {
        for (;;) {
          const next = await reader.read();
          if (next.done) break;
          loaded += next.value.byteLength;
          if (!signal.aborted) onProgress(Math.min(99, Math.floor((loaded / size) * 100)));
        }
      } catch {
        // The payload reader reports an interrupted request to the caller.
      } finally {
        reader.releaseLock();
      }
    };
    const [buffer] = await Promise.all([new Response(payload).arrayBuffer(), update()]);
    return (await new GLTFLoader().parseAsync(buffer, new URL('.', resolved).href)).scene;
  }
  const buffer = await response.arrayBuffer();
  return (await new GLTFLoader().parseAsync(buffer, new URL('.', resolved).href)).scene;
}
