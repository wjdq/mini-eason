import type { MonitorBounds, PetPos } from "./types";

export interface NeighborLink {
  monitor: MonitorBounds;
  side: "left" | "right" | "top" | "bottom";
  overlapStart: number;
  overlapEnd: number;
}

export function overlap1D(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

export function monitorFloorY(m: MonitorBounds): number {
  return Math.max(m.work_y, m.work_y + m.work_h - m.win_h - 4);
}

export function clampToMonitor(x: number, y: number, m: MonitorBounds): PetPos {
  const minX = m.work_x;
  const maxX = Math.max(m.work_x, m.work_x + m.work_w - m.win_w);
  const minY = m.work_y;
  const maxY = monitorFloorY(m);
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

/** Strictly find which monitor owns the center of the pet window (fallback: nearest monitor). */
export function findMonitorForPos(x: number, y: number, monitors: MonitorBounds[]): MonitorBounds {
  for (const m of monitors) {
    const cx = x + m.win_w * 0.5;
    const cy = y + m.win_h * 0.5;
    if (cx >= m.work_x && cx < m.work_x + m.work_w && cy >= m.work_y && cy < m.work_y + m.work_h) {
      return m;
    }
  }
  let best = monitors[0];
  let bestDist = Infinity;
  for (const m of monitors) {
    const mcx = m.work_x + m.work_w * 0.5;
    const mcy = m.work_y + m.work_h * 0.5;
    const d = Math.hypot(x + m.win_w * 0.5 - mcx, y + m.win_h * 0.5 - mcy);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }
  return best;
}

/** Find monitors sharing a real walkable edge segment with `m` (supports L/T/vertical/horizontal layouts). */
export function getWalkableNeighbors(m: MonitorBounds, monitors: MonitorBounds[]): NeighborLink[] {
  const seamTol = 140;
  const links: NeighborLink[] = [];
  const mRight = m.work_x + m.work_w;
  const mBottom = m.work_y + m.work_h;

  for (const o of monitors) {
    if (o.index === m.index) continue;
    const oRight = o.work_x + o.work_w;
    const oBottom = o.work_y + o.work_h;

    const yOverlap = overlap1D(m.work_y, mBottom, o.work_y, oBottom);
    const xOverlap = overlap1D(m.work_x, mRight, o.work_x, oRight);

    if (yOverlap >= 240) {
      if (Math.abs(oRight - m.work_x) <= seamTol) {
        links.push({
          monitor: o,
          side: "left",
          overlapStart: Math.max(m.work_y, o.work_y),
          overlapEnd: Math.min(mBottom, oBottom),
        });
      } else if (Math.abs(o.work_x - mRight) <= seamTol) {
        links.push({
          monitor: o,
          side: "right",
          overlapStart: Math.max(m.work_y, o.work_y),
          overlapEnd: Math.min(mBottom, oBottom),
        });
      }
    }

    if (xOverlap >= 240) {
      if (Math.abs(oBottom - m.work_y) <= seamTol) {
        links.push({
          monitor: o,
          side: "top",
          overlapStart: Math.max(m.work_x, o.work_x),
          overlapEnd: Math.min(mRight, oRight),
        });
      } else if (Math.abs(o.work_y - mBottom) <= seamTol) {
        links.push({
          monitor: o,
          side: "bottom",
          overlapStart: Math.max(m.work_x, o.work_x),
          overlapEnd: Math.min(mRight, oRight),
        });
      }
    }
  }
  return links;
}

/**
 * Clamp `(x, y)` to the union of all connected monitors with ZERO seam tug-of-war:
 * - Pass 1: Strict containment (exact match with `findMonitorForPos`), relaxing any edge that opens into a neighbor.
 * - Pass 2: Bridge strip pass-through for narrow OS menu-bar/Dock gaps (e.g., 65pt top notch gap between stacked screens).
 * - Pass 3: Soft clamp to the nearest monitor when truly outside the desktop union.
 */
export function clampToDesktopUnion(
  x: number,
  y: number,
  monitors: MonitorBounds[]
): { pos: PetPos; monitor: MonitorBounds } {
  // Pass 1: Strict monitor containment (zero overlap conflict between neighbors!)
  for (const m of monitors) {
    const cx = x + m.win_w * 0.5;
    const cy = y + m.win_h * 0.5;
    if (cx >= m.work_x && cx < m.work_x + m.work_w && cy >= m.work_y && cy < m.work_y + m.work_h) {
      const neighbors = getWalkableNeighbors(m, monitors);
      const canCrossLeft = neighbors.some(
        (n) => n.side === "left" && cy >= n.overlapStart && cy <= n.overlapEnd
      );
      const canCrossRight = neighbors.some(
        (n) => n.side === "right" && cy >= n.overlapStart && cy <= n.overlapEnd
      );
      const canCrossTop = neighbors.some(
        (n) => n.side === "top" && cx >= n.overlapStart && cx <= n.overlapEnd
      );
      const canCrossBottom = neighbors.some(
        (n) => n.side === "bottom" && cx >= n.overlapStart && cx <= n.overlapEnd
      );

      // When an edge has a neighbor, let `x`/`y` freely cross past `cx` into the neighbor (no premature clamp!)
      const minX = canCrossLeft ? -Infinity : m.work_x;
      const maxX = canCrossRight ? Infinity : Math.max(m.work_x, m.work_x + m.work_w - m.win_w);
      const minY = canCrossTop ? -Infinity : m.work_y;
      const maxY = canCrossBottom ? Infinity : monitorFloorY(m);

      return {
        pos: {
          x: Math.max(minX, Math.min(maxX, x)),
          y: Math.max(minY, Math.min(maxY, y)),
        },
        monitor: m,
      };
    }
  }

  // Pass 2: Narrow OS menu-bar/Dock bridge gap between two walkable neighbors!
  for (const m of monitors) {
    const cx = x + m.win_w * 0.5;
    const cy = y + m.win_h * 0.5;
    const neighbors = getWalkableNeighbors(m, monitors);
    for (const n of neighbors) {
      const o = n.monitor;
      if (n.side === "top" && cx >= n.overlapStart && cx <= n.overlapEnd) {
        const gapTop = o.work_y + o.work_h;
        const gapBottom = m.work_y;
        if (cy >= Math.min(gapTop, gapBottom) - 4 && cy <= Math.max(gapTop, gapBottom) + 4) {
          return { pos: { x, y }, monitor: cy < (gapTop + gapBottom) * 0.5 ? o : m };
        }
      } else if (n.side === "bottom" && cx >= n.overlapStart && cx <= n.overlapEnd) {
        const gapTop = m.work_y + m.work_h;
        const gapBottom = o.work_y;
        if (cy >= Math.min(gapTop, gapBottom) - 4 && cy <= Math.max(gapTop, gapBottom) + 4) {
          return { pos: { x, y }, monitor: cy > (gapTop + gapBottom) * 0.5 ? o : m };
        }
      } else if (n.side === "left" && cy >= n.overlapStart && cy <= n.overlapEnd) {
        const gapLeft = o.work_x + o.work_w;
        const gapRight = m.work_x;
        if (cx >= Math.min(gapLeft, gapRight) - 4 && cx <= Math.max(gapLeft, gapRight) + 4) {
          return { pos: { x, y }, monitor: cx < (gapLeft + gapRight) * 0.5 ? o : m };
        }
      } else if (n.side === "right" && cy >= n.overlapStart && cy <= n.overlapEnd) {
        const gapLeft = m.work_x + m.work_w;
        const gapRight = o.work_x;
        if (cx >= Math.min(gapLeft, gapRight) - 4 && cx <= Math.max(gapLeft, gapRight) + 4) {
          return { pos: { x, y }, monitor: cx > (gapLeft + gapRight) * 0.5 ? o : m };
        }
      }
    }
  }

  // Pass 3: Outside desktop union -> snap gently back inside closest monitor
  const nearest = findMonitorForPos(x, y, monitors);
  return { pos: clampToMonitor(x, y, nearest), monitor: nearest };
}
