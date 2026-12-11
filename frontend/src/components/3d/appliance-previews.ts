import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type PreviewKind = 'vacuum' | 'washer' | 'laptop' | 'television' | 'fridge' | 'air-fryer';
type Position = [number, number, number];

export function createAppliancePreview(kind: PreviewKind) {
  const model = new Group();
  const parts: { mesh: Mesh; origin: Vector3; offset: Vector3 }[] = [];
  const dark = 0x293746;
  const steel = 0x8794a0;
  const polished = 0xbcc7cc;
  const glass = 0x172b3b;

  function add(geometry: BufferGeometry, color: number, position: Position, offset?: Position) {
    const material = new MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.2 });
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...position);
    model.add(mesh);
    if (offset) parts.push({ mesh, origin: mesh.position.clone(), offset: new Vector3(...offset) });
    return mesh;
  }

  switch (kind) {
    case 'vacuum': {
      add(new CylinderGeometry(1.2, 1.15, 0.32, 48), dark, [0, 0.2, 0]);
      add(new CylinderGeometry(1.13, 1.13, 0.045, 48), steel, [0, 0.37, 0], [0, 0.45, 0]);
      add(new CylinderGeometry(0.24, 0.25, 0.14, 24), dark, [0, 0.465, -0.37], [0, 0.82, 0]);
      for (const x of [-0.7, 0.7]) {
        add(new CylinderGeometry(0.2, 0.2, 0.11, 16), glass, [x, 0.09, 0.18]).rotation.z = Math.PI / 2;
      }
      add(new RoundedBoxGeometry(0.3, 0.14, 0.04, 2, 0.02), glass, [0, 0.22, 1.18]);
      break;
    }
    case 'washer': {
      add(new RoundedBoxGeometry(1.7, 2.1, 1.5, 3, 0.08), polished, [0, 1.05, 0]);
      add(new TorusGeometry(0.49, 0.09, 16, 44), steel, [0, 0.93, 0.77], [0, 0, 0.65]);
      add(new CircleGeometry(0.45, 44), glass, [0, 0.93, 0.79], [0, 0, 0.66]);
      add(new RoundedBoxGeometry(1.26, 0.19, 0.045, 2, 0.02), dark, [0, 1.82, 0.76]);
      add(new CylinderGeometry(0.07, 0.07, 0.07, 24), steel, [0.42, 1.82, 0.8]).rotation.x = Math.PI / 2;
      break;
    }
    case 'laptop': {
      add(new RoundedBoxGeometry(2.2, 0.13, 1.4, 3, 0.035), steel, [0, 0.065, 0]);
      add(new RoundedBoxGeometry(1.94, 0.025, 0.57, 2, 0.01), dark, [0, 0.145, -0.13], [0, 0.38, 0.12]);
      add(new RoundedBoxGeometry(0.61, 0.025, 0.32, 2, 0.01), polished, [0, 0.145, 0.45]);
      const lid = add(new RoundedBoxGeometry(2.2, 1.38, 0.075, 3, 0.025), dark, [0, 0.75, -0.67], [0, 0.52, -0.05]);
      const screen = new Mesh(new BoxGeometry(2.05, 1.24, 0.01), new MeshStandardMaterial({ color: 0x254963, roughness: 0.29 }));
      screen.position.z = 0.041;
      lid.add(screen);
      lid.rotation.x = -Math.PI / 9;
      break;
    }
    case 'television': {
      const panel = add(new RoundedBoxGeometry(2.65, 1.55, 0.08, 2, 0.025), dark, [0, 0.96, 0], [0, 0.42, 0.3]);
      const screen = new Mesh(new BoxGeometry(2.56, 1.46, 0.01), new MeshStandardMaterial({ color: glass, roughness: 0.28 }));
      screen.position.z = 0.044;
      panel.add(screen);
      for (const x of [-0.92, 0.92]) add(new BoxGeometry(0.075, 0.18, 0.57), steel, [x, 0.09, 0]);
      break;
    }
    case 'fridge': {
      add(new RoundedBoxGeometry(1.61, 2.53, 1.27, 3, 0.06), steel, [0, 1.265, 0]);
      for (const x of [-0.4, 0.4]) {
        const door = add(new RoundedBoxGeometry(0.78, 1.52, 0.13, 3, 0.035), polished, [x, 1.75, 0.64], [x * 0.3, 0.09, 0.52]);
        const handle = new Mesh(new RoundedBoxGeometry(0.045, 0.48, 0.045, 2, 0.02), new MeshStandardMaterial({ color: dark }));
        handle.position.set(x < 0 ? 0.28 : -0.28, -0.05, 0.075);
        door.add(handle);
      }
      add(new RoundedBoxGeometry(1.56, 0.93, 0.13, 3, 0.035), polished, [0, 0.5, 0.64], [0, 0, 0.6]);
      break;
    }
    case 'air-fryer': {
      add(new RoundedBoxGeometry(1.53, 1.59, 1.4, 4, 0.19), dark, [0, 0.8, 0]);
      add(new RoundedBoxGeometry(1.2, 0.92, 0.17, 4, 0.08), steel, [0, 0.55, 0.68], [0, 0, 0.62]);
      add(new RoundedBoxGeometry(0.22, 0.53, 0.18, 3, 0.06), dark, [0, 0.56, 0.82], [0, 0, 0.62]);
      add(new RoundedBoxGeometry(0.8, 0.29, 0.08, 3, 0.035), glass, [0, 1.36, 0.69], [0, 0.33, 0.16]);
      break;
    }
  }
  return { model, parts };
}
