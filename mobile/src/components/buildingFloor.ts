import * as THREE from "three";

export type FloorUnit = {
  room: string;
  use: string;
  rings: number[][][];
};

const COLOR_CIRCULATION = 0x91b8ad;
const COLOR_ACADEMIC = 0xc1e3d7;
const COLOR_DEFAULT = 0xeeeada;
const COLOR_WALL = 0x30574f;
const COLOR_FEATURED = 0x25ef89;
const COLOR_SELECTED = 0xffd166;
const EMISSIVE_FEATURED = 0x0b5d33;
const EMISSIVE_SELECTED = 0x4a3908;

export function addSectionDetails(
  floor: THREE.Group,
  slab: number[][][],
  [x, z]: readonly [number, number],
) {
  // Floor geometry is local XY, rotated into the scene's XZ plane.
  const shapes = slab.map((ring) =>
    new THREE.Shape(ring.map(([u, v]) => new THREE.Vector2(u, v))),
  );
  const base = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shapes, { depth: 0.3, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0x637971 }),
  );
  base.position.z = -0.28;
  floor.add(base);

  // A fixed-size locator in model units stays inside the smaller B335 alcove.
  const pin = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 32),
    new THREE.MeshBasicMaterial({ color: 0x073c30 }),
  );
  pin.position.set(x, -z, 0.48);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.37, 0.58, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  ring.position.z = 0.01;
  pin.add(ring);
  floor.add(pin);
}

function roomBaseColor(use: string) {
  if (use === "Circulation") return COLOR_CIRCULATION;
  if (use === "Classroom" || use === "Conference" || use === "Meeting Room") {
    return COLOR_ACADEMIC;
  }
  return COLOR_DEFAULT;
}

/**
 * Builds an interactive 3D floorplan group from extruded room polygons and perimeter walls.
 * Featured spaces stay mint green while inspecting other rooms.
 */
export function createBuildingFloor(
  name: string,
  units: readonly FloorUnit[],
  options?: { featuredRooms?: readonly string[] },
) {
  const floor = new THREE.Group();
  floor.name = name;
  floor.rotation.x = -Math.PI / 2;

  const featuredRooms = new Set(options?.featuredRooms);
  const walls: number[] = [];

  const rooms = units.map(({ room, use, rings }) => {
    const [outline, ...holes] = rings.map((ring) =>
      ring.map(([x, y]) => new THREE.Vector2(x, y)),
    );
    const shape = new THREE.Shape(outline);
    shape.holes = holes.map((points) => new THREE.Path(points));

    const color = roomBaseColor(use);
    const tile = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color }),
    );
    tile.name = `${floor.name}-${room}`;
    tile.userData = { room, use, color };
    floor.add(tile);

    for (const ring of rings) {
      ring.forEach(([x, y], i) => {
        const [u, v] = ring[(i + 1) % ring.length];
        walls.push(
          x,
          y,
          0,
          u,
          v,
          0,
          u,
          v,
          1.65,
          x,
          y,
          0,
          u,
          v,
          1.65,
          x,
          y,
          1.65,
        );
      });
    }

    return tile;
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(walls, 3));
  floor.add(
    new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: COLOR_WALL,
        side: THREE.DoubleSide,
      }),
    ),
  );

  function highlight(room?: string) {
    for (const tile of rooms) {
      const tileRoom = tile.userData.room as string;
      const isFeatured = featuredRooms.has(tileRoom);
      const isSelected = Boolean(room && tileRoom === room);

      if (isFeatured || (!featuredRooms.size && isSelected)) {
        tile.material.color.setHex(COLOR_FEATURED);
        tile.material.emissive.setHex(EMISSIVE_FEATURED);
      } else if (isSelected) {
        tile.material.color.setHex(COLOR_SELECTED);
        tile.material.emissive.setHex(EMISSIVE_SELECTED);
      } else {
        tile.material.color.setHex(tile.userData.color as number);
        tile.material.emissive.setHex(0x000000);
      }
    }
  }

  highlight();

  return { floor, rooms, highlight };
}
