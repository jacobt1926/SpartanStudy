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
