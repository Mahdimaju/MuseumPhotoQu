import { describe, expect, it } from 'vitest';
import { createInitialMuseumData } from '@/lib/museum/seed';
import { MAX_ARTWORKS_PER_ROOM, type ExhibitionRoom } from '@/lib/museum/types';
import {
  CORRIDOR_CEILING_HEIGHT,
  buildMuseumLayout,
} from '@/lib/three/museum-layout';
import {
  resolveInitialProgressForRoomSlug,
  sampleCameraRail,
} from '@/lib/three/scroll-rail';

function toExhibitionRooms(): ExhibitionRoom[] {
  const seed = createInitialMuseumData('hash');
  return seed.rooms.map((room) => ({
    ...room,
    artworks: seed.artworks.filter((a) => a.roomId === room.id),
  }));
}

describe('3D procedural museum layout and camera scroll rail', () => {
  it('handles empty exhibition (0 rooms) and room with 0 artworks without NaN or crashes', () => {
    const emptyLayout = buildMuseumLayout([]);
    expect(emptyLayout.rooms).toHaveLength(0);
    expect(emptyLayout.stops.length).toBeGreaterThanOrEqual(2);
    const sample = sampleCameraRail(emptyLayout, 0.5);
    for (const v of [...sample.position, ...sample.lookAt]) {
      expect(Number.isFinite(v)).toBe(true);
    }

    const oneEmptyRoom = buildMuseumLayout([
      {
        ...toExhibitionRooms()[0],
        artworks: [],
      },
    ]);
    expect(oneEmptyRoom.rooms).toHaveLength(1);
    expect(oneEmptyRoom.rooms[0].artworks).toHaveLength(0);
    const midSample = sampleCameraRail(oneEmptyRoom, 0.5);
    expect(midSample.activeRoomId).toBe(oneEmptyRoom.rooms[0].room.id);
    expect(Number.isFinite(midSample.position[2])).toBe(true);
  });

  it('places all 5 seeded rooms along monotonic rail stops with distinct preset geometry and no overlapping frames', () => {
    const rooms = toExhibitionRooms();
    const layout = buildMuseumLayout(rooms);

    expect(layout.rooms).toHaveLength(5);
    // Monotonic stops
    for (let i = 1; i < layout.stops.length; i++) {
      expect(layout.stops[i].t).toBeGreaterThan(layout.stops[i - 1].t);
    }
    expect(layout.stops[0].kind).toBe('foyer');
    expect(layout.stops[layout.stops.length - 1].kind).toBe('curator-desk');

    // Preset geometry checks: brutalist has central monolith, rotunda is radial
    const brutalist = layout.rooms.find((r) => r.room.preset === 'brutalist-concrete');
    const rotunda = layout.rooms.find((r) => r.room.preset === 'chronicle-rotunda');
    expect(brutalist?.hasCentralMonolith).toBe(true);
    expect(rotunda?.isRotunda).toBe(true);

    // Rotunda artworks must mount strictly on solid facets, never blocking the +Z entry or -Z exit doorway
    if (rotunda) {
      for (const art of rotunda.artworks) {
        const lateralFromDoorCenter = Math.abs(art.position[0] - rotunda.center[0]);
        expect(lateralFromDoorCenter).toBeGreaterThan(2.8);
      }
    }

    // Every chamber must seal cleanly above corridor ceiling height and connect via enclosed corridors
    expect(layout.corridors).toHaveLength(layout.rooms.length + 1);
    expect(layout.corridors[0].from).toEqual(layout.foyerExitPortal);
    expect(layout.corridors[0].to).toEqual(layout.rooms[0].entryPortal);
    for (let i = 0; i < layout.rooms.length - 1; i++) {
      expect(layout.corridors[i + 1].from).toEqual(layout.rooms[i].exitPortal);
      expect(layout.corridors[i + 1].to).toEqual(layout.rooms[i + 1].entryPortal);
    }
    expect(layout.corridors[layout.corridors.length - 1].from).toEqual(
      layout.rooms[layout.rooms.length - 1].exitPortal,
    );
    expect(layout.corridors[layout.corridors.length - 1].to).toEqual(
      layout.deskEntryPortal,
    );
    for (const rl of layout.rooms) {
      expect(rl.height).toBeGreaterThan(CORRIDOR_CEILING_HEIGHT);
      // Every wall pilaster must remain strictly clear of every artwork frame & plaque on that wall
      if (!rl.isRotunda) {
        const leftArts = rl.artworks.filter((a) => a.rotationY > 0.5);
        const rightArts = rl.artworks.filter((a) => a.rotationY < -0.5);
        for (const zOff of rl.leftPilasterZs) {
          const pilZ = rl.center[2] + zOff;
          for (const art of leftArts) {
            expect(Math.abs(pilZ - art.position[2])).toBeGreaterThan(
              art.width / 2 + 0.7,
            );
          }
        }
        for (const zOff of rl.rightPilasterZs) {
          const pilZ = rl.center[2] + zOff;
          for (const art of rightArts) {
            expect(Math.abs(pilZ - art.position[2])).toBeGreaterThan(
              art.width / 2 + 0.7,
            );
          }
        }
      }
    }

    // Every room artwork has valid physical dimensions and non-overlapping spacing
    for (const roomLayout of layout.rooms) {
      for (let i = 0; i < roomLayout.artworks.length; i++) {
        const a = roomLayout.artworks[i];
        expect(a.width).toBeGreaterThan(0.5);
        expect(a.height).toBeGreaterThan(0.5);
        for (let j = i + 1; j < roomLayout.artworks.length; j++) {
          const b = roomLayout.artworks[j];
          const dx = a.position[0] - b.position[0];
          const dz = a.position[2] - b.position[2];
          const dist = Math.hypot(dx, dz);
          expect(dist).toBeGreaterThan(1.1);
        }
      }
    }
  });

  it('supports up to MAX_ARTWORKS_PER_ROOM (12) in a single room without overlapping artworks', () => {
    const baseRoom = toExhibitionRooms()[4]; // chronicle-rotunda (tightest preset)
    const twelveArtworks = Array.from({ length: MAX_ARTWORKS_PER_ROOM }, (_, idx) => ({
      ...baseRoom.artworks[0],
      id: `art-rotunda-${idx}`,
      order: idx,
      wallPlacement: 'auto' as const,
      displayScale: idx % 3 === 0 ? ('centerpiece' as const) : ('standard' as const),
    }));

    const layout = buildMuseumLayout([{ ...baseRoom, artworks: twelveArtworks }]);
    const placed = layout.rooms[0].artworks;
    expect(placed).toHaveLength(12);
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const dist = Math.hypot(
          placed[i].position[0] - placed[j].position[0],
          placed[i].position[2] - placed[j].position[2],
        );
        expect(dist).toBeGreaterThan(1.0);
      }
    }

    // Also verify 12 artworks in noir-industrial never collide with any wall pilaster
    const noirRoom = toExhibitionRooms()[1];
    const twelveNoir = Array.from({ length: MAX_ARTWORKS_PER_ROOM }, (_, idx) => ({
      ...noirRoom.artworks[0],
      id: `art-noir-${idx}`,
      order: idx,
      wallPlacement: 'auto' as const,
      displayScale: idx % 3 === 0 ? ('centerpiece' as const) : ('standard' as const),
    }));
    const noirLayout = buildMuseumLayout([{ ...noirRoom, artworks: twelveNoir }]);
    const rl = noirLayout.rooms[0];
    for (const zOff of rl.leftPilasterZs) {
      const pilZ = rl.center[2] + zOff;
      for (const art of rl.artworks.filter((a) => a.rotationY > 0.5)) {
        expect(Math.abs(pilZ - art.position[2])).toBeGreaterThan(art.width / 2 + 0.7);
      }
    }
    for (const zOff of rl.rightPilasterZs) {
      const pilZ = rl.center[2] + zOff;
      for (const art of rl.artworks.filter((a) => a.rotationY < -0.5)) {
        expect(Math.abs(pilZ - art.position[2])).toBeGreaterThan(art.width / 2 + 0.7);
      }
    }
  });

  it('resolves deep-link room slugs safely and falls back to Foyer (0) for unknown slugs', () => {
    const layout = buildMuseumLayout(toExhibitionRooms());
    const nightProgress = resolveInitialProgressForRoomSlug(
      layout,
      'ruang-jalanan-malam',
    );
    expect(nightProgress).toBeGreaterThan(0.05);
    expect(nightProgress).toBeLessThan(0.95);

    const sampleAtNight = sampleCameraRail(layout, nightProgress);
    expect(sampleAtNight.activeRoomId).toBe('room-jalanan-malam');

    expect(resolveInitialProgressForRoomSlug(layout, 'does-not-exist')).toBe(0);
    expect(resolveInitialProgressForRoomSlug(layout, null)).toBe(0);
  });
});
