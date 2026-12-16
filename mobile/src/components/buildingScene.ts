import { createBuildingFloor, type FloorUnit } from "./buildingFloor";
import type { ExpoWebGLRenderingContext } from "expo-gl";
import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Three r180 checks navigator.userAgent synchronously in GLTFParser.
// React Native supplies navigator.product but may omit the user agent.
export function parseModel(bytes: ArrayBuffer) {
  const loader = new GLTFLoader();
  if (
    typeof navigator === "undefined" ||
    typeof navigator.userAgent === "string"
  ) {
    return loader.parseAsync(bytes, "");
  }
  const original = Object.getOwnPropertyDescriptor(navigator, "userAgent");
  Object.defineProperty(navigator, "userAgent", {
    value: "ReactNative",
    configurable: true,
  });
  try {
    return loader.parseAsync(bytes, "");
  } finally {
    if (original) Object.defineProperty(navigator, "userAgent", original);
    else Reflect.deleteProperty(navigator, "userAgent");
  }
}

export type BuildingFloorSpec = {
  id: string;
  label: string;
  spotFloor?: string;
  floorName: string;
  units: readonly FloorUnit[];
  featuredRooms?: readonly string[];
};

export type BuildingModelSpec = {
  key: string;
  title: string;
  asset: number;
  poster: number;
  markers: readonly string[];
  hiddenExteriorPrefixes?: readonly string[];
  floors: readonly BuildingFloorSpec[];
  baseHalfHeight: number;
  targetY: number;
  exteriorYaw: number;
  exteriorElevation: number;
  floorTarget?: readonly [number, number, number];
  floorZoom?: number;
  minZoom?: number;
  maxZoom?: number;
};

export type BuildingSceneOptions = {
  spotId?: string;
  spotIds?: readonly string[];
  transparent?: boolean;
  cameraHalfHeight?: number;
  fallbackWidth?: number;
  fallbackHeight?: number;
  initialCenterYRatio?: number;
  initialScale?: number;
};

export async function loadBuildingScene(
  gl: ExpoWebGLRenderingContext,
  signal: AbortSignal,
  spec: BuildingModelSpec,
  options: BuildingSceneOptions = {},
) {
  const asset = await Asset.fromModule(spec.asset).downloadAsync();
  if (!asset.localUri || signal.aborted) return;
  const bytes = await new File(asset.localUri).arrayBuffer();
  if (signal.aborted) return;
  const { scene } = await parseModel(bytes);
  if (signal.aborted) return;

  const transparent = options.transparent ?? false;
  const bufferWidth = gl.drawingBufferWidth || options.fallbackWidth || 1;
  const bufferHeight = gl.drawingBufferHeight || options.fallbackHeight || 1;
  // Expo owns the surface and its size. Three only needs the WebGL context.
  const canvas = {
    width: bufferWidth,
    height: bufferHeight,
    getContext: () => gl,
    addEventListener() {},
    removeEventListener() {},
  } as unknown as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: transparent });
  signal.addEventListener(
    "abort",
    () => {
      scene.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          for (const material of [node.material].flat()) material.dispose();
        }
      });
      renderer.dispose();
    },
    { once: true },
  );

  if (transparent) renderer.setClearColor(0x000000, 0);
  else renderer.setClearColor(0x10261f);

  const exterior = new THREE.Group();
  exterior.add(...scene.children);
  scene.add(exterior);

  if (spec.hiddenExteriorPrefixes?.length) {
    exterior.traverse((node) => {
      if (
        spec.hiddenExteriorPrefixes?.some((prefix) =>
          node.name.startsWith(prefix),
        )
      ) {
        node.visible = false;
      }
    });
  }

  const sun = new THREE.DirectionalLight(0xfff6e5, 2.1);
  sun.position.set(80, 110, 60);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x9dbab2, 1.65));

  const markerObjects = spec.markers.map((name) => {
    const marker = scene.getObjectByName(name);
    if (!marker) throw new Error(`Missing ${spec.title} marker: ${name}`);
    const glow = new THREE.PointLight(0x36ff85, 125, 18);
    glow.position.y = 5;
    marker.add(glow);
    return { name, marker, glow };
  });

  function setSpot(spotIds?: string | readonly string[]) {
    const requested =
      typeof spotIds === "string" ? [spotIds] : (spotIds ?? []);
    const matched = markerObjects.filter((entry) =>
      requested.includes(entry.name),
    );
    const active = matched.length > 0 ? matched : markerObjects.slice(0, 1);
    const activeSet = new Set(active.map((entry) => entry.name));
    for (const entry of markerObjects) {
      const isActive = activeSet.has(entry.name);
      entry.marker.visible = isActive;
      entry.glow.intensity = isActive ? 125 : 0;
    }
  }
  setSpot(options.spotIds ?? options.spotId);

  const floorSpecs = new Map(spec.floors.map((f) => [f.id, f]));
  const loadedFloors = new Map<string, ReturnType<typeof createBuildingFloor>>();
  let activeFloorId: string | null = null;

  const baseHalfHeight = options.cameraHalfHeight ?? spec.baseHalfHeight;
  const aspect = bufferWidth / Math.max(1, bufferHeight);
  const camera = new THREE.OrthographicCamera(
    -baseHalfHeight * aspect,
    baseHalfHeight * aspect,
    baseHalfHeight,
    -baseHalfHeight,
    1,
    500,
  );
  const minZoom = spec.minZoom ?? 0.85;
  const maxZoom = spec.maxZoom ?? 2.5;
  const exteriorTarget = new THREE.Vector3(0, spec.targetY, 0);
  const floorTarget = new THREE.Vector3(
    ...(spec.floorTarget ?? [0, spec.targetY, 0]),
  );

  let yaw = 0,
    elevation = 0,
    zoom = 1,
    centerYRatio = options.initialCenterYRatio ?? 0.5,
    frameScale = options.initialScale ?? 1;

  function activeTarget() {
    return activeFloorId ? floorTarget : exteriorTarget;
  }

  function applyFrustum() {
    const safeScale = Math.max(0.1, frameScale);
    const halfHeight = baseHalfHeight / safeScale;
    const halfWidth = halfHeight * aspect;
    // Place camera target at centerYRatio of the viewport height.
    // Dividing offsetY by zoom keeps the model centered at centerYRatio across pinch-zooms.
    const ndcCenterY = 1 - 2 * centerYRatio;
    const offsetY = -(ndcCenterY * halfHeight) / zoom;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight + offsetY;
    camera.bottom = -halfHeight + offsetY;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }

  function draw() {
    if (signal.aborted) return;
    const target = activeTarget();
    const radius = 200 * Math.cos(elevation);
    camera.position.set(
      target.x + radius * Math.cos(yaw),
      target.y + 200 * Math.sin(elevation),
      target.z + radius * Math.sin(yaw),
    );
    camera.lookAt(target);
    applyFrustum();
    renderer.render(scene, camera);
    gl.endFrameEXP();
  }

  function reset() {
    if (activeFloorId) {
      yaw = Math.PI / 2;
      elevation = 1.24;
      zoom = spec.floorZoom ?? 1.32;
    } else {
      yaw = spec.exteriorYaw;
      elevation = spec.exteriorElevation;
      zoom = 1;
    }
    draw();
  }

  reset();

  return {
    reset,
    setSpot(spotIds?: string | readonly string[]) {
      setSpot(spotIds);
      draw();
    },
    showFloor(floorId: string | null, room?: string) {
      activeFloorId = floorId;
      exterior.visible = floorId === null;
      for (const [id, plan] of loadedFloors) {
        plan.floor.visible = id === floorId;
      }
      if (floorId !== null) {
        const floorSpec = floorSpecs.get(floorId);
        if (floorSpec) {
          let plan = loadedFloors.get(floorId);
          if (!plan) {
            plan = createBuildingFloor(floorSpec.floorName, floorSpec.units, {
              featuredRooms: floorSpec.featuredRooms,
            });
            loadedFloors.set(floorId, plan);
            scene.add(plan.floor);
          }
          plan.floor.visible = true;
          plan.highlight(room);
        }
      }
      reset();
    },
    pickRoom(x: number, y: number): string | undefined {
      if (!activeFloorId) return;
      const plan = loadedFloors.get(activeFloorId);
      if (!plan?.floor.visible) return;
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const hit = ray.intersectObjects(plan.rooms, false)[0]?.object;
      const picked = hit?.userData.room as string | undefined;
      plan.highlight(picked);
      draw();
      return picked;
    },
    redraw: draw,
    setFraming(nextCenterYRatio: number, nextScale: number) {
      if (
        Math.abs(nextCenterYRatio - centerYRatio) < 0.0005 &&
        Math.abs(nextScale - frameScale) < 0.0005
      ) {
        return;
      }
      centerYRatio = nextCenterYRatio;
      frameScale = nextScale;
      draw();
    },
    move(dx: number, dy: number, factor = 1) {
      yaw += dx;
      elevation = THREE.MathUtils.clamp(elevation + dy, 0.22, 1.56);
      zoom = THREE.MathUtils.clamp(zoom * factor, minZoom, maxZoom);
      draw();
    },
  };
}
