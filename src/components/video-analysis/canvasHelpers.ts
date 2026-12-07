import { Drawing, Point, SpotlightSpot } from './types';

export const COLORS = [
  { name: 'Gelb', value: '#FACC15' },
  { name: 'Rot', value: '#EF4444' },
  { name: 'Blau', value: '#3B82F6' },
  { name: 'Smaragd', value: '#10B981' },
  { name: 'Weiß', value: '#FFFFFF' },
  { name: 'Schwarz', value: '#000000' }
];

export const STROKE_WIDTHS = [2, 4, 6, 8];

export const GRAB_PRESETS = [
  { label: 'Klein', width: 32, height: 64 },
  { label: 'Mittel', width: 48, height: 96 },
  { label: 'Groß', width: 70, height: 135 }
];

export const DRAWING_LABELS: Record<string, string> = {
  pen: 'Freihand',
  arrow: 'Pfeil',
  circle: 'Kreis',
  rect: 'Zone',
  spotlight: 'Spotlight',
  text: 'Notiz',
  grab: 'Spieler'
};

export const lerp = (start: number, end: number, t: number) => start * (1 - t) + end * t;

export const getResolutionScale = (canvasWidth: number) => {
  return Math.max(1, canvasWidth / 800);
};

export const getInitialControlPoint = (start: Point, end: Point, scale = 1): Point => {
  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const ox = -dy / len;
  const oy = dx / len;
  const offset = 45 * scale;
  return {
    x: mx + ox * offset,
    y: my + oy * offset
  };
};

export const getSpotlightSpots = (shape: {
  spots?: SpotlightSpot[];
  start?: Point;
  end?: Point;
}): SpotlightSpot[] => {
  if (shape.spots && shape.spots.length > 0) {
    return shape.spots;
  }
  if (shape.start && shape.end) {
    return [
      {
        cx: (shape.start.x + shape.end.x) / 2,
        cy: (shape.start.y + shape.end.y) / 2,
        rx: Math.max(12, Math.abs(shape.end.x - shape.start.x) / 2),
        ry: Math.max(12, Math.abs(shape.end.y - shape.start.y) / 2)
      }
    ];
  }
  return [];
};

export const buildSpotFromDrag = (start: Point, end: Point, scale: number): SpotlightSpot => {
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  if (dist < 8 * scale) {
    return {
      cx: start.x,
      cy: start.y,
      rx: Math.round(32 * scale),
      ry: Math.round(46 * scale)
    };
  }
  return {
    cx: (start.x + end.x) / 2,
    cy: (start.y + end.y) / 2,
    rx: Math.max(18 * scale, Math.abs(end.x - start.x) / 2),
    ry: Math.max(18 * scale, Math.abs(end.y - start.y) / 2)
  };
};

export const drawRoundedRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
};

export const drawPitchBackdrop = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) => {
  ctx.fillStyle = '#070b13';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  const step = Math.round(width / 20);
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
};

/**
 * Captures a clean rectangular cutout strictly from the raw underlying video frame
 * (or neutral studio backdrop when no video is loaded), never including existing overlays.
 */
export const grabRawVideoCutout = (
  pos: Point,
  width: number,
  height: number,
  canvasSize: { width: number; height: number },
  videoEl: HTMLVideoElement | null,
  hasVideo: boolean
): string | undefined => {
  try {
    const rawBuffer = document.createElement('canvas');
    rawBuffer.width = canvasSize.width;
    rawBuffer.height = canvasSize.height;
    const rawCtx = rawBuffer.getContext('2d');
    if (!rawCtx) return undefined;

    if (hasVideo && videoEl && videoEl.readyState >= 2) {
      rawCtx.drawImage(videoEl, 0, 0, canvasSize.width, canvasSize.height);
    } else {
      drawPitchBackdrop(rawCtx, canvasSize.width, canvasSize.height);
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = Math.max(1, Math.round(width));
    offscreen.height = Math.max(1, Math.round(height));
    const ctx = offscreen.getContext('2d');
    if (!ctx) return undefined;

    const cornerRadius = Math.max(6, Math.min(width, height) * 0.1);
    drawRoundedRectPath(ctx, 0, 0, offscreen.width, offscreen.height, cornerRadius);
    ctx.clip();

    const sx = Math.max(0, Math.min(canvasSize.width - width, pos.x - width / 2));
    const sy = Math.max(0, Math.min(canvasSize.height - height, pos.y - height / 2));

    ctx.drawImage(
      rawBuffer,
      sx,
      sy,
      width,
      height,
      0,
      0,
      offscreen.width,
      offscreen.height
    );

    return offscreen.toDataURL('image/png');
  } catch (e) {
    console.error('Fehler beim Freistellen des Spielers:', e);
    return undefined;
  }
};

export const getInterpolatedShape = (
  drawing: Drawing,
  time: number,
  globalBezierPath: boolean
): Drawing | null => {
  if (drawing.hidden) return null;
  if (drawing.startTime !== undefined && time < drawing.startTime) return null;
  if (drawing.endTime !== undefined && time > drawing.endTime) return null;

  if (!drawing.keyframes || drawing.keyframes.length === 0) return drawing;
  if (drawing.keyframes.length === 1) return { ...drawing, ...drawing.keyframes[0].data };

  const sorted = [...drawing.keyframes].sort((a, b) => a.time - b.time);

  let idx = -1;
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i].time <= time && sorted[i + 1].time > time) {
      idx = i;
      break;
    }
  }

  if (idx === -1) {
    if (time <= sorted[0].time) return { ...drawing, ...sorted[0].data };
    return { ...drawing, ...sorted[sorted.length - 1].data };
  }

  const prevFrame = sorted[idx];
  const nextFrame = sorted[idx + 1];
  const span = nextFrame.time - prevFrame.time;
  const t = span > 0 ? (time - prevFrame.time) / span : 0;

  const catmullRom = (v0: number, v1: number, v2: number, v3: number, tVal: number) => {
    return (
      0.5 *
      (2 * v1 +
        (-v0 + v2) * tVal +
        (2 * v0 - 5 * v1 + 4 * v2 - v3) * tVal * tVal +
        (-v0 + 3 * v1 - 3 * v2 + v3) * tVal * tVal * tVal)
    );
  };

  const getInterpValue = (key: 'start' | 'end' | 'pos' | 'control'): Point => {
    const p1 = (prevFrame.data as any)[key] || (drawing as any)[key] || { x: 0, y: 0 };
    const p2 = (nextFrame.data as any)[key] || (drawing as any)[key] || { x: 0, y: 0 };

    if (!globalBezierPath) {
      return {
        x: lerp(p1.x, p2.x, t),
        y: lerp(p1.y, p2.y, t)
      };
    }

    const p0 = idx > 0 ? ((sorted[idx - 1].data as any)[key] || p1) : p1;
    const p3 = idx < sorted.length - 2 ? ((sorted[idx + 2].data as any)[key] || p2) : p2;

    return {
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
      y: catmullRom(p0.y, p1.y, p2.y, p3.y, t)
    };
  };

  if (drawing.type === 'text') {
    return {
      ...drawing,
      pos: getInterpValue('pos')
    };
  }

  if (drawing.type === 'rect') {
    const getPointsAtIdx = (kfIdx: number): Point[] => {
      const kf = sorted[kfIdx];
      if (kf.data.points) return kf.data.points;
      const s = kf.data.start || { x: 0, y: 0 };
      const e = kf.data.end || { x: 0, y: 0 };
      return [s, { x: e.x, y: s.y }, e, { x: s.x, y: e.y }];
    };

    const p1Pts = getPointsAtIdx(idx);
    const p2Pts = getPointsAtIdx(idx + 1);
    const p0Pts = idx > 0 ? getPointsAtIdx(idx - 1) : p1Pts;
    const p3Pts = idx < sorted.length - 2 ? getPointsAtIdx(idx + 2) : p2Pts;

    const interpolatedPoints = p1Pts.map((p, i) => {
      const pt0 = p0Pts[i] || p;
      const pt1 = p1Pts[i] || p;
      const pt2 = p2Pts[i] || p;
      const pt3 = p3Pts[i] || p;

      if (!globalBezierPath) {
        return {
          x: lerp(pt1.x, pt2.x, t),
          y: lerp(pt1.y, pt2.y, t)
        };
      }

      return {
        x: catmullRom(pt0.x, pt1.x, pt2.x, pt3.x, t),
        y: catmullRom(pt0.y, pt1.y, pt2.y, pt3.y, t)
      };
    });

    return {
      ...drawing,
      points: interpolatedPoints
    };
  }

  if (drawing.type === 'spotlight') {
    const s1 = getSpotlightSpots(prevFrame.data.spots ? { spots: prevFrame.data.spots } : prevFrame.data);
    const s2 = getSpotlightSpots(nextFrame.data.spots ? { spots: nextFrame.data.spots } : nextFrame.data);
    const s0 = idx > 0 ? getSpotlightSpots(sorted[idx - 1].data.spots ? { spots: sorted[idx - 1].data.spots } : sorted[idx - 1].data) : s1;
    const s3 = idx < sorted.length - 2 ? getSpotlightSpots(sorted[idx + 2].data.spots ? { spots: sorted[idx + 2].data.spots } : sorted[idx + 2].data) : s2;

    const baseSpots = s1.length > 0 ? s1 : getSpotlightSpots(drawing);
    const interpolatedSpots: SpotlightSpot[] = baseSpots.map((sp, i) => {
      const sp1 = s1[i] || sp;
      const sp2 = s2[i] || sp1;
      const sp0 = s0[i] || sp1;
      const sp3 = s3[i] || sp2;

      if (!globalBezierPath) {
        return {
          cx: lerp(sp1.cx, sp2.cx, t),
          cy: lerp(sp1.cy, sp2.cy, t),
          rx: Math.max(12, lerp(sp1.rx, sp2.rx, t)),
          ry: Math.max(12, lerp(sp1.ry, sp2.ry, t))
        };
      }

      return {
        cx: catmullRom(sp0.cx, sp1.cx, sp2.cx, sp3.cx, t),
        cy: catmullRom(sp0.cy, sp1.cy, sp2.cy, sp3.cy, t),
        rx: Math.max(12, lerp(sp1.rx, sp2.rx, t)),
        ry: Math.max(12, lerp(sp1.ry, sp2.ry, t))
      };
    });

    return {
      ...drawing,
      spots: interpolatedSpots
    };
  }

  return {
    ...drawing,
    start: getInterpValue('start'),
    end: getInterpValue('end'),
    control: drawing.isCurved ? getInterpValue('control') : undefined,
    stickerWidth: prevFrame.data.stickerWidth ?? drawing.stickerWidth,
    stickerHeight: prevFrame.data.stickerHeight ?? drawing.stickerHeight
  };
};

export const drawHandles = (
  ctx: CanvasRenderingContext2D,
  points: Point[],
  scale: number
) => {
  ctx.save();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  if (points.length === 3) {
    ctx.beginPath();
    ctx.setLineDash([4 * scale, 4 * scale]);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 1.5 * scale;
    ctx.moveTo(points[0].x, points[0].y);
    ctx.lineTo(points[1].x, points[1].y);
    ctx.lineTo(points[2].x, points[2].y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const handleRadius = 6.5 * scale;
  points.forEach((point, idx) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, handleRadius, 0, Math.PI * 2);
    if (points.length === 3 && idx === 1) {
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.strokeStyle = '#92400E';
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#10B981';
    }
    ctx.lineWidth = 2.2 * scale;
    ctx.stroke();
  });

  ctx.restore();
};

export const drawGrabPreviewReticle = (
  ctx: CanvasRenderingContext2D,
  pos: Point,
  width: number,
  height: number,
  scale: number
) => {
  ctx.save();
  const x = pos.x - width / 2;
  const y = pos.y - height / 2;
  const cornerRadius = Math.max(6, Math.min(width, height) * 0.1);

  drawRoundedRectPath(ctx, x, y, width, height, cornerRadius);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
  ctx.fill();

  ctx.strokeStyle = '#10B981';
  ctx.lineWidth = 2 * scale;
  ctx.setLineDash([6 * scale, 4 * scale]);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 2.5 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#10B981';
  ctx.fill();

  const label = `${Math.round(width)}×${Math.round(height)}`;
  const fontSize = Math.round(11 * scale);
  ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const metrics = ctx.measureText(label);
  const padX = 6 * scale;
  const padY = 3 * scale;
  const boxW = metrics.width + padX * 2;
  const boxH = fontSize + padY * 2;
  const tagX = pos.x - boxW / 2;
  const tagY = Math.max(4, y - boxH - 6 * scale);

  ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
  ctx.fillRect(tagX, tagY, boxW, boxH);
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
  ctx.lineWidth = 1 * scale;
  ctx.strokeRect(tagX, tagY, boxW, boxH);

  ctx.fillStyle = '#34D399';
  ctx.fillText(label, tagX + padX, tagY + fontSize + padY * 0.5);

  ctx.restore();
};

export const drawShape = (
  ctx: CanvasRenderingContext2D,
  shape: any,
  options: {
    isSelected?: boolean;
    isHovered?: boolean;
    showHandles?: boolean;
    scale: number;
    imageCache: Record<string, HTMLImageElement>;
  }
) => {
  const { isSelected = false, isHovered = false, showHandles = false, scale, imageCache } = options;
  ctx.save();

  const scaledWidth = (shape.width || 4) * scale;
  ctx.strokeStyle = shape.color;
  ctx.lineWidth = scaledWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = shape.color;

  if (shape.isDashed) ctx.setLineDash([14 * scale, 9 * scale]);
  else ctx.setLineDash([]);

  if (shape.type === 'rect') {
    ctx.fillStyle = shape.color + '33';
  }

  if (isSelected) {
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 14 * scale;
    ctx.lineWidth = scaledWidth + 2 * scale;
  } else if (isHovered) {
    ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
    ctx.shadowBlur = 10 * scale;
  }

  if (shape.type === 'pen') {
    ctx.beginPath();
    if (shape.points && shape.points.length > 1) {
      ctx.moveTo(shape.points[0].x, shape.points[0].y);
      for (let i = 1; i < shape.points.length; i++) {
        ctx.lineTo(shape.points[i].x, shape.points[i].y);
      }
      ctx.stroke();
    }
  } else if (shape.type === 'arrow' && shape.start && shape.end) {
    const headLength = Math.max(scaledWidth * 3.5, 14 * scale);

    if (shape.isCurved && shape.control) {
      ctx.beginPath();
      ctx.moveTo(shape.start.x, shape.start.y);
      ctx.quadraticCurveTo(shape.control.x, shape.control.y, shape.end.x, shape.end.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const angle = Math.atan2(shape.end.y - shape.control.y, shape.end.x - shape.control.x);
      ctx.beginPath();
      ctx.moveTo(shape.end.x, shape.end.y);
      ctx.lineTo(
        shape.end.x - headLength * Math.cos(angle - Math.PI / 6),
        shape.end.y - headLength * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        shape.end.x - headLength * Math.cos(angle + Math.PI / 6),
        shape.end.y - headLength * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();

      if (isSelected && showHandles) {
        drawHandles(ctx, [shape.start, shape.control, shape.end], scale);
      }
    } else {
      const angle = Math.atan2(shape.end.y - shape.start.y, shape.end.x - shape.start.x);
      ctx.beginPath();
      ctx.moveTo(shape.start.x, shape.start.y);
      ctx.lineTo(shape.end.x, shape.end.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(shape.end.x, shape.end.y);
      ctx.lineTo(
        shape.end.x - headLength * Math.cos(angle - Math.PI / 6),
        shape.end.y - headLength * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        shape.end.x - headLength * Math.cos(angle + Math.PI / 6),
        shape.end.y - headLength * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();

      if (isSelected && showHandles) {
        drawHandles(ctx, [shape.start, shape.end], scale);
      }
    }
  } else if (shape.type === 'circle' && shape.start && shape.end) {
    const rx = Math.abs(shape.end.x - shape.start.x) / 2;
    const ry = Math.abs(shape.end.y - shape.start.y) / 2;
    const cx = (shape.start.x + shape.end.x) / 2;
    const cy = (shape.start.y + shape.end.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
    ctx.stroke();

    if (isSelected && showHandles) {
      drawHandles(ctx, [shape.start, shape.end], scale);
    }
  } else if (shape.type === 'rect' && (shape.points || (shape.start && shape.end))) {
    const p = shape.points || [
      shape.start,
      { x: shape.end.x, y: shape.start.y },
      shape.end,
      { x: shape.start.x, y: shape.end.y }
    ];
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    ctx.lineTo(p[1].x, p[1].y);
    ctx.lineTo(p[2].x, p[2].y);
    ctx.lineTo(p[3].x, p[3].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isSelected && showHandles) {
      drawHandles(ctx, p, scale);
    }
  } else if (shape.type === 'spotlight') {
    const spots = getSpotlightSpots(shape);
    const tilt = -0.09; // Subtle perspective floor slant (~ -5.2 deg)
    spots.forEach((spot) => {
      const groundRx = Math.max(18 * scale, spot.rx * 1.06);
      const groundRy = Math.max(8 * scale, Math.min(spot.ry * 0.48, spot.rx * 0.34));
      const groundY = spot.cy + Math.max(0, spot.ry - groundRy) * 0.68;

      // 1. Brightening radial illumination pool across player & floor ring (screen blend)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;

      ctx.save();
      ctx.translate(spot.cx, spot.cy + spot.ry * 0.12);
      ctx.scale(groundRx * 1.18, Math.max(spot.ry * 1.08, groundRy * 1.8));
      const poolGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      poolGrad.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
      poolGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.2)');
      poolGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0.07)');
      poolGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Angled stadium spotlight cone landing squarely onto the tilted floor ring
      const beamTopY = Math.max(0, groundY - Math.max(spot.ry * 2.8, groundRx * 2.9));
      const beamTopX = spot.cx - groundRx * 0.26;
      const topHalfW = groundRx * 0.46;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const leftEdgeX = spot.cx - groundRx * cosT;
      const leftEdgeY = groundY - groundRx * sinT;
      const rightEdgeX = spot.cx + groundRx * cosT;
      const rightEdgeY = groundY + groundRx * sinT;

      const beamGrad = ctx.createLinearGradient(beamTopX, beamTopY, spot.cx, groundY + groundRy * 0.4);
      beamGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      beamGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.11)');
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0.25)');

      ctx.beginPath();
      ctx.moveTo(beamTopX - topHalfW, beamTopY);
      ctx.lineTo(beamTopX + topHalfW, beamTopY);
      ctx.lineTo(rightEdgeX, rightEdgeY);
      ctx.lineTo(leftEdgeX, leftEdgeY);
      ctx.closePath();
      ctx.fillStyle = beamGrad;
      ctx.fill();

      // Bright illuminated patch inside the floor ellipse
      ctx.beginPath();
      ctx.ellipse(spot.cx, groundY, groundRx * 0.94, groundRy * 0.94, tilt, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fill();
      ctx.restore();

      // 3. Perspective tilted floor halo ring + concentric inner ring
      ctx.save();
      ctx.shadowColor = 'rgba(255, 255, 255, 0.65)';
      ctx.shadowBlur = 12 * scale;
      ctx.beginPath();
      ctx.ellipse(spot.cx, groundY, groundRx, groundRy, tilt, 0, Math.PI * 2);
      ctx.strokeStyle = shape.color;
      ctx.lineWidth = Math.max(2.2 * scale, scaledWidth * 0.9);
      if (shape.isDashed) ctx.setLineDash([12 * scale, 8 * scale]);
      else ctx.setLineDash([]);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(
        spot.cx,
        groundY,
        Math.max(4, groundRx * 0.78),
        Math.max(3, groundRy * 0.78),
        tilt,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.3 * scale;
      ctx.stroke();
      ctx.restore();

      // 4. Individual spot handles (center move + right rx resize + bottom ry resize)
      if (isSelected && showHandles) {
        drawHandles(
          ctx,
          [
            { x: spot.cx, y: spot.cy },
            { x: spot.cx + spot.rx, y: spot.cy },
            { x: spot.cx, y: spot.cy + spot.ry }
          ],
          scale
        );
      }
    });
  } else if (shape.type === 'text' && shape.pos && shape.text) {
    ctx.setLineDash([]);
    const fontSize = Math.round(((shape.width || 4) * 4 + 14) * scale);
    ctx.font = `700 ${fontSize}px "Geist Variable", ui-sans-serif, system-ui, sans-serif`;

    ctx.save();
    const textMetrics = ctx.measureText(shape.text);
    const padX = 10 * scale;
    const padY = 6 * scale;
    const boxX = shape.pos.x - padX;
    const boxY = shape.pos.y - fontSize - padY * 0.5;
    const boxW = textMetrics.width + padX * 2;
    const boxH = fontSize + padY * 1.6;
    drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 6 * scale);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
    ctx.fill();
    ctx.strokeStyle = isSelected ? '#10B981' : isHovered ? '#94A3B8' : 'rgba(16, 185, 129, 0.55)';
    ctx.lineWidth = (isSelected ? 2 : 1.2) * scale;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = shape.color;
    ctx.fillText(shape.text, shape.pos.x, shape.pos.y);
  } else if (shape.type === 'grab' && shape.stickerImage) {
    const imgUrl = shape.stickerImage;
    let cachedImg = imageCache[imgUrl];
    if (!cachedImg) {
      cachedImg = new Image();
      cachedImg.src = imgUrl;
      cachedImg.onload = () => {
        imageCache[imgUrl] = cachedImg;
      };
    }

    const w = shape.stickerWidth || 48;
    const h = shape.stickerHeight || 96;
    const r = Math.max(6, Math.min(w, h) * 0.1);

    if (shape.start && shape.end) {
      ctx.save();
      const gx = shape.start.x - w / 2;
      const gy = shape.start.y - h / 2;
      if (cachedImg && cachedImg.complete) {
        ctx.save();
        ctx.globalAlpha = 0.14;
        drawRoundedRectPath(ctx, gx, gy, w, h, r);
        ctx.clip();
        ctx.drawImage(cachedImg, gx, gy, w, h);
        ctx.restore();
      }
      drawRoundedRectPath(ctx, gx, gy, w, h, r);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)';
      ctx.lineWidth = 2.2 * scale;
      ctx.setLineDash([5 * scale, 4 * scale]);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 3 * scale;
      ctx.setLineDash([6 * scale, 4 * scale]);
      ctx.fillStyle = '#10B981';
      const headLength = 12 * scale;
      const angle = Math.atan2(shape.end.y - shape.start.y, shape.end.x - shape.start.x);
      const dist = Math.hypot(shape.end.x - shape.start.x, shape.end.y - shape.start.y);

      if (dist > 4 * scale) {
        ctx.beginPath();
        ctx.moveTo(shape.start.x, shape.start.y);
        ctx.lineTo(shape.end.x, shape.end.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.moveTo(shape.end.x, shape.end.y);
        ctx.lineTo(
          shape.end.x - headLength * Math.cos(angle - Math.PI / 6),
          shape.end.y - headLength * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          shape.end.x - headLength * Math.cos(angle + Math.PI / 6),
          shape.end.y - headLength * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      const rx = shape.end.x - w / 2;
      const ry = shape.end.y - h / 2;
      if (cachedImg && cachedImg.complete) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
        ctx.shadowBlur = 12 * scale;
        ctx.shadowOffsetX = 3 * scale;
        ctx.shadowOffsetY = 4 * scale;

        ctx.save();
        drawRoundedRectPath(ctx, rx, ry, w, h, r);
        ctx.clip();
        ctx.drawImage(cachedImg, rx, ry, w, h);
        ctx.restore();

        drawRoundedRectPath(ctx, rx, ry, w, h, r);
        ctx.strokeStyle = isSelected ? '#34D399' : '#10B981';
        ctx.lineWidth = (isSelected ? 3.5 : 2.5) * scale;
        ctx.stroke();
      } else {
        drawRoundedRectPath(ctx, rx, ry, w, h, r);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
        ctx.fill();
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 2 * scale;
        ctx.setLineDash([4 * scale, 4 * scale]);
        ctx.stroke();
      }
      ctx.restore();

      if (isSelected && showHandles) {
        drawHandles(ctx, [shape.start, shape.end], scale);
      }
    }
  }

  ctx.restore();
};

export const findSpotlightHandleAtPos = (
  shape: Drawing,
  pos: Point,
  canvasWidth: number
): { spotIdx: number; handle: 'center' | 'rx' | 'ry' } | null => {
  if (shape.type !== 'spotlight') return null;
  const hitRadius = 18 * getResolutionScale(canvasWidth);
  const spots = getSpotlightSpots(shape);
  for (let i = 0; i < spots.length; i++) {
    const sp = spots[i];
    if (Math.hypot(sp.cx + sp.rx - pos.x, sp.cy - pos.y) < hitRadius) {
      return { spotIdx: i, handle: 'rx' };
    }
    if (Math.hypot(sp.cx - pos.x, sp.cy + sp.ry - pos.y) < hitRadius) {
      return { spotIdx: i, handle: 'ry' };
    }
    if (Math.hypot(sp.cx - pos.x, sp.cy - pos.y) < hitRadius) {
      return { spotIdx: i, handle: 'center' };
    }
  }
  return null;
};

export const findShapeAtPos = (
  drawings: Drawing[],
  pos: Point,
  time: number,
  canvasWidth: number,
  globalBezierPath: boolean
): Drawing | null => {
  const scale = getResolutionScale(canvasWidth);
  const threshold = 24 * scale;

  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i];
    const s = getInterpolatedShape(d, time, globalBezierPath);
    if (!s) continue;

    if (s.type === 'spotlight') {
      const spots = getSpotlightSpots(s);
      for (const sp of spots) {
        const hitHandle =
          Math.hypot(sp.cx - pos.x, sp.cy - pos.y) < threshold ||
          Math.hypot(sp.cx + sp.rx - pos.x, sp.cy - pos.y) < threshold ||
          Math.hypot(sp.cx - pos.x, sp.cy + sp.ry - pos.y) < threshold;
        if (hitHandle) return d;

        const rx = Math.max(12 * scale, sp.rx);
        const ry = Math.max(12 * scale, sp.ry);
        const normDist = Math.pow((pos.x - sp.cx) / rx, 2) + Math.pow((pos.y - sp.cy) / ry, 2);
        if (normDist <= 1.25) return d;

        const groundRx = Math.max(18 * scale, sp.rx * 1.06);
        const groundRy = Math.max(8 * scale, Math.min(sp.ry * 0.48, sp.rx * 0.34));
        const groundY = sp.cy + Math.max(0, sp.ry - groundRy) * 0.68;
        const groundDist = Math.pow((pos.x - sp.cx) / groundRx, 2) + Math.pow((pos.y - groundY) / groundRy, 2);
        if (groundDist <= 1.35) return d;
      }
    } else if (s.type === 'text' && s.pos) {
      const fontSize = Math.round(((s.width || 4) * 4 + 14) * scale);
      const approxW = Math.max(80 * scale, (s.text?.length || 4) * fontSize * 0.62);
      if (
        pos.x >= s.pos.x - 16 * scale &&
        pos.x <= s.pos.x + approxW + 16 * scale &&
        pos.y >= s.pos.y - fontSize - 14 * scale &&
        pos.y <= s.pos.y + 14 * scale
      ) {
        return d;
      }
    } else if (s.type === 'pen' && s.points) {
      if (s.points.some((p) => Math.hypot(p.x - pos.x, p.y - pos.y) < threshold)) return d;
    } else if (s.type === 'rect' && (s.points || (s.start && s.end))) {
      const pList = s.points || [
        s.start!,
        { x: s.end!.x, y: s.start!.y },
        s.end!,
        { x: s.start!.x, y: s.end!.y }
      ];
      if (pList.some((p) => Math.hypot(p.x - pos.x, p.y - pos.y) < threshold)) return d;
      const minX = Math.min(...pList.map((p) => p.x));
      const maxX = Math.max(...pList.map((p) => p.x));
      const minY = Math.min(...pList.map((p) => p.y));
      const maxY = Math.max(...pList.map((p) => p.y));
      if (pos.x >= minX && pos.x <= maxX && pos.y >= minY && pos.y <= maxY) return d;
    } else if (s.type === 'grab') {
      const w = s.stickerWidth || 48;
      const h = s.stickerHeight || 96;
      const pad = 12 * scale;
      if (s.end) {
        if (
          pos.x >= s.end.x - w / 2 - pad &&
          pos.x <= s.end.x + w / 2 + pad &&
          pos.y >= s.end.y - h / 2 - pad &&
          pos.y <= s.end.y + h / 2 + pad
        ) {
          return d;
        }
      }
      if (s.start) {
        if (
          pos.x >= s.start.x - w / 2 - pad &&
          pos.x <= s.start.x + w / 2 + pad &&
          pos.y >= s.start.y - h / 2 - pad &&
          pos.y <= s.start.y + h / 2 + pad
        ) {
          return d;
        }
      }
      if (s.start && s.end) {
        const l2 = Math.pow(s.end.x - s.start.x, 2) + Math.pow(s.end.y - s.start.y, 2);
        if (l2 > 0) {
          let tParam =
            ((pos.x - s.start.x) * (s.end.x - s.start.x) +
              (pos.y - s.start.y) * (s.end.y - s.start.y)) /
            l2;
          tParam = Math.max(0, Math.min(1, tParam));
          const projX = s.start.x + tParam * (s.end.x - s.start.x);
          const projY = s.start.y + tParam * (s.end.y - s.start.y);
          if (Math.hypot(pos.x - projX, pos.y - projY) < 20 * scale) return d;
        }
      }
    } else if (s.start && s.end) {
      if (Math.hypot(s.start.x - pos.x, s.start.y - pos.y) < threshold) return d;
      if (Math.hypot(s.end.x - pos.x, s.end.y - pos.y) < threshold) return d;
      if (s.isCurved && s.control && Math.hypot(s.control.x - pos.x, s.control.y - pos.y) < threshold) {
        return d;
      }

      if (s.type === 'arrow') {
        const l2 = Math.pow(s.end.x - s.start.x, 2) + Math.pow(s.end.y - s.start.y, 2);
        if (l2 > 0) {
          let tParam =
            ((pos.x - s.start.x) * (s.end.x - s.start.x) +
              (pos.y - s.start.y) * (s.end.y - s.start.y)) /
            l2;
          tParam = Math.max(0, Math.min(1, tParam));
          const projX = s.start.x + tParam * (s.end.x - s.start.x);
          const projY = s.start.y + tParam * (s.end.y - s.start.y);
          if (Math.hypot(pos.x - projX, pos.y - projY) < threshold) return d;
        }
      }

      if (s.type === 'circle') {
        const cx = (s.start.x + s.end.x) / 2;
        const cy = (s.start.y + s.end.y) / 2;
        const rx = Math.max(10 * scale, Math.abs(s.end.x - s.start.x) / 2);
        const ry = Math.max(10 * scale, Math.abs(s.end.y - s.start.y) / 2);
        const normDist =
          Math.pow((pos.x - cx) / rx, 2) + Math.pow((pos.y - cy) / ry, 2);
        if (normDist <= 1.25) return d;
      }
    }
  }
  return null;
};

export const isPointNearHandle = (
  shape: Drawing,
  pos: Point,
  canvasWidth: number
): boolean => {
  const hitRadius = 16 * getResolutionScale(canvasWidth);
  if (shape.type === 'spotlight') {
    return findSpotlightHandleAtPos(shape, pos, canvasWidth) !== null;
  }
  if (shape.isCurved && shape.control && Math.hypot(shape.control.x - pos.x, shape.control.y - pos.y) < hitRadius) {
    return true;
  }
  if (shape.start && Math.hypot(shape.start.x - pos.x, shape.start.y - pos.y) < hitRadius) {
    return true;
  }
  if (shape.end && Math.hypot(shape.end.x - pos.x, shape.end.y - pos.y) < hitRadius) {
    return true;
  }
  if (shape.points && shape.type === 'rect') {
    return shape.points.some((p) => Math.hypot(p.x - pos.x, p.y - pos.y) < hitRadius);
  }
  return false;
};
