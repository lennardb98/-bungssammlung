export const SNAP_DISTANCE = 8;

export const getGridLines = (fieldType: string, cx: number, cy: number) => {
  const linesX: number[] = [];
  const linesY: number[] = [];

  if (fieldType === 'full') {
    const scale = 7;
    const fieldW = 105 * scale;
    const fieldH = 68 * scale;
    const startX = cx - fieldW / 2;
    const endX = cx + fieldW / 2;
    const startY = cy - fieldH / 2;
    const endY = cy + fieldH / 2;

    linesX.push(startX);
    linesX.push(startX + 5.5 * scale);
    linesX.push(startX + 11 * scale);
    linesX.push(startX + 16.5 * scale);
    
    const spaceX1 = (cx - (startX + 16.5 * scale)) / 3;
    linesX.push(startX + 16.5 * scale + spaceX1);
    linesX.push(startX + 16.5 * scale + spaceX1 * 2);
    
    linesX.push(cx);
    
    linesX.push(cx + spaceX1);
    linesX.push(cx + spaceX1 * 2);

    linesX.push(endX - 16.5 * scale);
    linesX.push(endX - 11 * scale);
    linesX.push(endX - 5.5 * scale);
    linesX.push(endX);

    linesY.push(startY);
    
    const penBoxY1 = cy - 20.16 * scale;
    const goalBoxY1 = cy - 9.16 * scale;
    const goalBoxY2 = cy + 9.16 * scale;
    const penBoxY2 = cy + 20.16 * scale;

    const spaceY1 = (penBoxY1 - startY) / 2;
    linesY.push(startY + spaceY1);
    linesY.push(penBoxY1);
    
    const spaceY2 = (goalBoxY1 - penBoxY1) / 2;
    linesY.push(penBoxY1 + spaceY2);
    linesY.push(goalBoxY1);
    
    const spaceY3 = (goalBoxY2 - goalBoxY1) / 3;
    linesY.push(goalBoxY1 + spaceY3);
    linesY.push(goalBoxY1 + spaceY3 * 2);
    linesY.push(goalBoxY2);
    
    linesY.push(goalBoxY2 + spaceY2);
    linesY.push(penBoxY2);
    
    linesY.push(penBoxY2 + spaceY1);
    linesY.push(endY);

  } else if (fieldType === 'half-bottom' || fieldType === 'half' || fieldType === 'half-top') {
    const scale = 9;
    const fieldW = 68 * scale;
    const fieldH = 52.5 * scale;
    const startX = cx - fieldW / 2;
    const endX = cx + fieldW / 2;
    
    let startY = cy - fieldH / 2;
    if (fieldType === 'half-bottom' || fieldType === 'half') {
      startY -= 25;
    } else if (fieldType === 'half-top') {
      startY += 25;
    }
    const endY = startY + fieldH;

    linesX.push(startX);
    
    const penBoxX1 = cx - 20.16 * scale;
    const goalBoxX1 = cx - 9.16 * scale;
    const goalBoxX2 = cx + 9.16 * scale;
    const penBoxX2 = cx + 20.16 * scale;

    const spaceX1 = (penBoxX1 - startX) / 2;
    linesX.push(startX + spaceX1);
    linesX.push(penBoxX1);
    
    const spaceX2 = (goalBoxX1 - penBoxX1) / 2;
    linesX.push(penBoxX1 + spaceX2);
    linesX.push(goalBoxX1);
    
    const spaceX3 = (goalBoxX2 - goalBoxX1) / 3;
    linesX.push(goalBoxX1 + spaceX3);
    linesX.push(goalBoxX1 + spaceX3 * 2);
    linesX.push(goalBoxX2);
    
    linesX.push(goalBoxX2 + spaceX2);
    linesX.push(penBoxX2);
    
    linesX.push(penBoxX2 + spaceX1);
    linesX.push(endX);

    if (fieldType === 'half-bottom' || fieldType === 'half') {
      linesY.push(startY);
      
      const spaceY1 = (endY - 16.5 * scale - startY) / 3;
      linesY.push(startY + spaceY1);
      linesY.push(startY + spaceY1 * 2);
      
      linesY.push(endY - 16.5 * scale);
      linesY.push(endY - 11 * scale);
      linesY.push(endY - 5.5 * scale);
      linesY.push(endY);
    } else {
      linesY.push(startY);
      linesY.push(startY + 5.5 * scale);
      linesY.push(startY + 11 * scale);
      linesY.push(startY + 16.5 * scale);
      
      const spaceY1 = (endY - (startY + 16.5 * scale)) / 3;
      linesY.push(startY + 16.5 * scale + spaceY1);
      linesY.push(startY + 16.5 * scale + spaceY1 * 2);
      
      linesY.push(endY);
    }
  } else {
    for (let x = 30; x <= 800 - 30; x += 20) linesX.push(x);
    for (let y = 30; y <= 500 - 30; y += 20) linesY.push(y);
  }

  return { linesX, linesY };
};

export const getPolygonVertices = (shapeType: string, start: {x: number, y: number}, end: {x: number, y: number}): {x: number, y: number}[] | null => {
  const minX = Math.min(start.x, end.x);
  const minY = Math.min(start.y, end.y);
  const maxX = Math.max(start.x, end.x);
  const maxY = Math.max(start.y, end.y);
  const w = maxX - minX;
  const h = maxY - minY;

  if (shapeType === 'rect') {
    return [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY }
    ];
  } else if (shapeType === 'hexagon') {
    return [
      { x: minX + w * 0.25, y: minY },
      { x: maxX - w * 0.25, y: minY },
      { x: maxX, y: minY + h * 0.5 },
      { x: maxX - w * 0.25, y: maxY },
      { x: minX + w * 0.25, y: maxY },
      { x: minX, y: minY + h * 0.5 }
    ];
  } else if (shapeType === 'octagon') {
    return [
      { x: minX + w * 0.3, y: minY },
      { x: maxX - w * 0.3, y: minY },
      { x: maxX, y: minY + h * 0.3 },
      { x: maxX, y: maxY - h * 0.3 },
      { x: maxX - w * 0.3, y: maxY },
      { x: minX + w * 0.3, y: maxY },
      { x: minX, y: maxY - h * 0.3 },
      { x: minX, y: minY + h * 0.3 }
    ];
  }
  return null;
};

export const getElementPolygonVertices = (el: any): {x: number, y: number}[] | null => {
  if (el.type !== 'line' || !el.shapeType || el.shapeType === 'line' || el.shapeType === 'circle') return null;
  if (el.points && el.points.length > 2) return el.points;
  if (el.points && el.points.length === 2 && ['rect', 'hexagon', 'octagon'].includes(el.shapeType)) {
    return getPolygonVertices(el.shapeType, el.points[0], el.points[1]);
  }
  return null;
};

export const distToSegment = (pos: {x: number, y: number}, p1: {x: number, y: number}, p2: {x: number, y: number}) => {
  const lineLenSq = (p2.x - p1.x)**2 + (p2.y - p1.y)**2;
  if (lineLenSq === 0) return Math.hypot(pos.x - p1.x, pos.y - p1.y);
  let t = ((pos.x - p1.x) * (p2.x - p1.x) + (pos.y - p1.y) * (p2.y - p1.y)) / lineLenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(pos.x - (p1.x + t * (p2.x - p1.x)), pos.y - (p1.y + t * (p2.y - p1.y)));
};

export const isPointInsidePolygon = (pos: {x: number, y: number}, points: {x: number, y: number}[]) => {
  let inside = false;
  for (let j = 0, k = points.length - 1; j < points.length; k = j++) {
    const xi = points[j].x, yi = points[j].y;
    const xk = points[k].x, yk = points[k].y;
    const intersect = ((yi > pos.y) !== (yk > pos.y)) && (pos.x < (xk - xi) * (pos.y - yi) / (yk - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

// Tier 1: Check direct stroke hits, object points, and shape handles/borders
export const isDirectHit = (el: any, pos: {x: number, y: number}): boolean => {
  if (el.type === 'line') {
    const isShape = el.shapeType && el.shapeType !== 'line';

    if (isShape) {
      const polyPoints = getElementPolygonVertices(el);
      if (polyPoints && polyPoints.length > 2) {
        // Check polygon outline segments (edges/lines of shape) first with generous hit zone
        for (let j = 0; j < polyPoints.length; j++) {
          const nextJ = (j + 1) % polyPoints.length;
          if (distToSegment(pos, polyPoints[j], polyPoints[nextJ]) < 18) return true;
        }
        // Check polygon vertices (corners)
        for (const p of polyPoints) {
          if (Math.hypot(pos.x - p.x, pos.y - p.y) < 16) return true;
        }
        return false;
      }

      if (el.shapeType === 'circle' && el.points && el.points.length >= 2) {
        const minX = Math.min(el.points[0].x, el.points[1].x);
        const minY = Math.min(el.points[0].y, el.points[1].y);
        const w = Math.abs(el.points[1].x - el.points[0].x);
        const h = Math.abs(el.points[1].y - el.points[0].y);
        const cx = minX + w / 2;
        const cy = minY + h / 2;
        const rx = w / 2;
        const ry = h / 2;
        if (rx > 0 && ry > 0) {
          const normDist = Math.hypot((pos.x - cx) / rx, (pos.y - cy) / ry);
          const avgR = (rx + ry) / 2;
          if (Math.abs(normDist - 1) * avgR < 18) return true;
        }
        return false;
      }

      if (el.points && el.points.length >= 2) {
        const minX = Math.min(el.points[0].x, el.points[1].x);
        const minY = Math.min(el.points[0].y, el.points[1].y);
        const maxX = Math.max(el.points[0].x, el.points[1].x);
        const maxY = Math.max(el.points[0].y, el.points[1].y);
        const nearX = Math.abs(pos.x - minX) < 18 || Math.abs(pos.x - maxX) < 18;
        const nearY = Math.abs(pos.y - minY) < 18 || Math.abs(pos.y - maxY) < 18;
        if ((nearX && pos.y >= minY - 10 && pos.y <= maxY + 10) || (nearY && pos.x >= minX - 10 && pos.x <= maxX + 10)) {
          return true;
        }
      }
      return false;
    }

    // Regular line (pass, dribble, line)
    if (!el.points || el.points.length < 2) return false;
    const p0 = el.points[0];
    const p1 = el.points[1];
    if (Math.hypot(pos.x - p0.x, pos.y - p0.y) < 25 || Math.hypot(pos.x - p1.x, pos.y - p1.y) < 25) {
      return true;
    }

    if (el.curvePoint) {
      if (Math.hypot(pos.x - el.curvePoint.x, pos.y - el.curvePoint.y) < 25) return true;
      const cpX = 2 * el.curvePoint.x - 0.5 * p0.x - 0.5 * p1.x;
      const cpY = 2 * el.curvePoint.y - 0.5 * p0.y - 0.5 * p1.y;
      for (let t = 0; t <= 1; t += 0.05) {
        const px = (1-t)*(1-t)*p0.x + 2*(1-t)*t*cpX + t*t*p1.x;
        const py = (1-t)*(1-t)*p0.y + 2*(1-t)*t*cpY + t*t*p1.y;
        if (Math.hypot(pos.x - px, pos.y - py) < 20) return true;
      }
      return false;
    }

    return distToSegment(pos, p0, p1) < 20;
  } else {
    // Player, ball, cone, goal, text
    return Math.hypot(el.x - pos.x, el.y - pos.y) < 30;
  }
};

// Tier 2: Check interior surface of shapes (polygons, zones, circles)
export const isInteriorHit = (el: any, pos: {x: number, y: number}): boolean => {
  if (el.type !== 'line') return false;
  if (!el.shapeType || el.shapeType === 'line') return false;

  const polyPoints = getElementPolygonVertices(el);
  if (polyPoints && polyPoints.length > 2) {
    return isPointInsidePolygon(pos, polyPoints);
  }

  if (el.shapeType === 'circle' && el.points && el.points.length >= 2) {
    const minX = Math.min(el.points[0].x, el.points[1].x);
    const minY = Math.min(el.points[0].y, el.points[1].y);
    const w = Math.abs(el.points[1].x - el.points[0].x);
    const h = Math.abs(el.points[1].y - el.points[0].y);
    const cx = minX + w / 2;
    const cy = minY + h / 2;
    const rx = w / 2;
    const ry = h / 2;
    if (rx > 0 && ry > 0) {
      return ((pos.x - cx)**2 / rx**2 + (pos.y - cy)**2 / ry**2) <= 1;
    }
    return false;
  }

  return false;
};

export const findElementIndex = (elements: any[], pos: {x: number, y: number}) => {
  // Pass 1: Foreground objects, line strokes, shape vertices, and shape borders (reverse order)
  for (let i = elements.length - 1; i >= 0; i--) {
    if (isDirectHit(elements[i], pos)) {
      return i;
    }
  }

  // Pass 2: Interior area of shapes (reverse order)
  for (let i = elements.length - 1; i >= 0; i--) {
    if (isInteriorHit(elements[i], pos)) {
      return i;
    }
  }

  return -1;
};

export const getSnappedPosition = (
  pos: {x: number, y: number},
  elements: any[],
  fieldType: string,
  useGrid: boolean,
  skipIndex: number | null = null,
  options?: { disableSnapping?: boolean }
) => {
  if (options?.disableSnapping) {
    return pos;
  }

  if (useGrid) {
    const { linesX, linesY } = getGridLines(fieldType, 400, 300);
    
    let snappedX = pos.x;
    let snappedY = pos.y;
    let foundX = false;
    let foundY = false;

    // 1. Prioritize snapping to existing element endpoints or center points
    elements.forEach((el, idx) => {
      if (idx === skipIndex) return;
      if (el.type === 'line' && el.points) {
        el.points.forEach((p: any) => {
          const dist = Math.sqrt((pos.x - p.x)**2 + (pos.y - p.y)**2);
          if (dist < SNAP_DISTANCE) {
            snappedX = p.x;
            snappedY = p.y;
            foundX = true;
            foundY = true;
          }
        });
      } else if (el.type && el.type !== 'line') {
        const dist = Math.sqrt((pos.x - el.x)**2 + (pos.y - el.y)**2);
        if (dist < SNAP_DISTANCE) {
          snappedX = el.x;
          snappedY = el.y;
          foundX = true;
          foundY = true;
        }
      }
    });

    // 2. Snap to grid lines if we aren't already snapped to an element
    if (!foundX) {
      let minDiffX = Infinity;
      let closestX = pos.x;
      for (const lx of linesX) {
        const diff = Math.abs(pos.x - lx);
        if (diff < minDiffX) {
          minDiffX = diff;
          closestX = lx;
        }
      }
      if (minDiffX < SNAP_DISTANCE) {
        snappedX = closestX;
      }
    }

    if (!foundY) {
      let minDiffY = Infinity;
      let closestY = pos.y;
      for (const ly of linesY) {
        const diff = Math.abs(pos.y - ly);
        if (diff < minDiffY) {
          minDiffY = diff;
          closestY = ly;
        }
      }
      if (minDiffY < SNAP_DISTANCE) {
        snappedY = closestY;
      }
    }

    return { x: snappedX, y: snappedY };
  }

  // When useGrid is FALSE:
  // We do NOT snap to background field lines! The user wants free drawing on the pitch.
  // We only provide a gentle snap to existing line endpoints if user is very close (< 6px) to allow connecting lines.
  let snappedX = pos.x;
  let snappedY = pos.y;

  elements.forEach((el, idx) => {
    if (idx === skipIndex) return;
    if (el.type === 'line' && el.points) {
      el.points.forEach((p: any) => {
        const dist = Math.sqrt((pos.x - p.x)**2 + (pos.y - p.y)**2);
        if (dist < 6) {
          snappedX = p.x;
          snappedY = p.y;
        }
      });
    }
  });

  return { x: snappedX, y: snappedY };
};

/** `size` nur angeben, wenn das Feld skaliert gezeichnet wird und die Leinwand mehr Bildpunkte hat. */
export const drawField = (ctx: CanvasRenderingContext2D, fieldType: string, useGrid: boolean, size: { width: number; height: number } = ctx.canvas) => {
  const w = size.width;
  const h = size.height;
  const cx = w / 2;
  const cy = h / 2;

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 0, w, h);

  if (useGrid) {
    const { linesX, linesY } = getGridLines(fieldType, cx, cy);
    
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    
    const startY = linesY[0];
    const endY = linesY[linesY.length - 1];
    for (const x of linesX) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    
    const startX = linesX[0];
    const endX = linesX[linesX.length - 1];
    for (const y of linesY) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    
    ctx.stroke();
    ctx.restore();
  }

  if (fieldType !== 'empty') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2;
    
    if (fieldType === 'full') {
      // Outer boundary (105m x 68m -> 735px x 476px)
      // Scale: 1m = 7px
      const fieldW = 105 * 7; // 735
      const fieldH = 68 * 7;  // 476
      const startX = cx - fieldW / 2;
      const startY = cy - fieldH / 2;
      
      ctx.strokeRect(startX, startY, fieldW, fieldH);
      
      // Center line
      ctx.beginPath();
      ctx.moveTo(cx, startY);
      ctx.lineTo(cx, startY + fieldH);
      ctx.stroke();
      
      // Center circle (Radius 9.15m = 64.05px)
      ctx.beginPath();
      ctx.arc(cx, cy, 9.15 * 7, 0, Math.PI * 2);
      ctx.stroke();
      
      // Center spot
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fill();

      // Goal dimensions (7.32m = 51.24px)
      const goalW = 7.32 * 7 / 2; // half width for drawing from center

      // Left penalty box (16.5m = 115.5px deep, 16.5m + 7.32m + 16.5m = 40.32m = 282.24px wide)
      const penBoxDeep = 16.5 * 7;
      const penBoxWide = (16.5 * 2 + 7.32) * 7;
      ctx.strokeRect(startX, cy - penBoxWide / 2, penBoxDeep, penBoxWide);
      
      // Left goal area (5.5m = 38.5px deep, 5.5m + 7.32m + 5.5m = 18.32m = 128.24px wide)
      const goalBoxDeep = 5.5 * 7;
      const goalBoxWide = (5.5 * 2 + 7.32) * 7;
      ctx.strokeRect(startX, cy - goalBoxWide / 2, goalBoxDeep, goalBoxWide);
      
      // Left penalty spot (11m = 77px)
      ctx.beginPath();
      ctx.arc(startX + 11 * 7, cy, 3, 0, Math.PI * 2);
      ctx.fill();
      
      // Left penalty arc (Radius 9.15m = 64.05px from penalty spot)
      ctx.beginPath();
      // Calculate intersection angle
      const arcAngle = Math.acos((16.5 - 11) / 9.15);
      ctx.arc(startX + 11 * 7, cy, 9.15 * 7, -arcAngle, arcAngle);
      ctx.stroke();

      // Right penalty box
      ctx.strokeRect(startX + fieldW - penBoxDeep, cy - penBoxWide / 2, penBoxDeep, penBoxWide);
      // Right goal area
      ctx.strokeRect(startX + fieldW - goalBoxDeep, cy - goalBoxWide / 2, goalBoxDeep, goalBoxWide);
      // Right penalty spot
      ctx.beginPath();
      ctx.arc(startX + fieldW - 11 * 7, cy, 3, 0, Math.PI * 2);
      ctx.fill();
      // Right penalty arc
      ctx.beginPath();
      ctx.arc(startX + fieldW - 11 * 7, cy, 9.15 * 7, Math.PI - arcAngle, Math.PI + arcAngle);
      ctx.stroke();
      
      // Corner arcs (1m = 7px)
      const cornerR = 7;
      ctx.beginPath(); ctx.arc(startX, startY, cornerR, 0, Math.PI/2); ctx.stroke();
      ctx.beginPath(); ctx.arc(startX + fieldW, startY, cornerR, Math.PI/2, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(startX, startY + fieldH, cornerR, -Math.PI/2, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(startX + fieldW, startY + fieldH, cornerR, Math.PI, Math.PI*1.5); ctx.stroke();

    } else if (fieldType === 'half-bottom' || fieldType === 'half' || fieldType === 'half-top') {
      // Scale: 1m = 9px (larger for half field)
      const scale = 9;
      const fieldW = 68 * scale;  // 612
      const fieldH = 52.5 * scale; // 472.5
      const startX = cx - fieldW / 2;
      
      // Shift field to create space behind the goal line
      let startY = cy - fieldH / 2;
      if (fieldType === 'half-bottom' || fieldType === 'half') {
        startY -= 25; // Shift up to create space at the bottom
      } else if (fieldType === 'half-top') {
        startY += 25; // Shift down to create space at the top
      }
      
      // Outer boundary
      ctx.strokeRect(startX, startY, fieldW, fieldH);
      
      if (fieldType === 'half-bottom' || fieldType === 'half') {
        // Halfway line (top)
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(startX + fieldW, startY);
        ctx.stroke();
        
        // Center circle (top)
        ctx.beginPath();
        ctx.arc(cx, startY, 9.15 * scale, 0, Math.PI);
        ctx.stroke();
        
        // Center spot
        ctx.beginPath();
        ctx.arc(cx, startY, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fill();

        // Penalty box (bottom)
        const penBoxDeep = 16.5 * scale;
        const penBoxWide = (16.5 * 2 + 7.32) * scale;
        ctx.strokeRect(cx - penBoxWide / 2, startY + fieldH - penBoxDeep, penBoxWide, penBoxDeep);
        
        // Goal area
        const goalBoxDeep = 5.5 * scale;
        const goalBoxWide = (5.5 * 2 + 7.32) * scale;
        ctx.strokeRect(cx - goalBoxWide / 2, startY + fieldH - goalBoxDeep, goalBoxWide, goalBoxDeep);
        
        // Penalty spot
        ctx.beginPath();
        ctx.arc(cx, startY + fieldH - 11 * scale, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Penalty arc
        ctx.beginPath();
        const arcAngle = Math.asin((16.5 - 11) / 9.15);
        ctx.arc(cx, startY + fieldH - 11 * scale, 9.15 * scale, Math.PI + arcAngle, Math.PI*2 - arcAngle);
        ctx.stroke();
        
        // Corner arcs (bottom)
        const cornerR = 1 * scale;
        ctx.beginPath(); ctx.arc(startX, startY + fieldH, cornerR, -Math.PI/2, 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(startX + fieldW, startY + fieldH, cornerR, Math.PI, Math.PI*1.5); ctx.stroke();
      } else if (fieldType === 'half-top') {
        // Halfway line (bottom)
        ctx.beginPath();
        ctx.moveTo(startX, startY + fieldH);
        ctx.lineTo(startX + fieldW, startY + fieldH);
        ctx.stroke();
        
        // Center circle (bottom)
        ctx.beginPath();
        ctx.arc(cx, startY + fieldH, 9.15 * scale, Math.PI, Math.PI * 2);
        ctx.stroke();
        
        // Center spot
        ctx.beginPath();
        ctx.arc(cx, startY + fieldH, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fill();

        // Penalty box (top)
        const penBoxDeep = 16.5 * scale;
        const penBoxWide = (16.5 * 2 + 7.32) * scale;
        ctx.strokeRect(cx - penBoxWide / 2, startY, penBoxWide, penBoxDeep);
        
        // Goal area
        const goalBoxDeep = 5.5 * scale;
        const goalBoxWide = (5.5 * 2 + 7.32) * scale;
        ctx.strokeRect(cx - goalBoxWide / 2, startY, goalBoxWide, goalBoxDeep);
        
        // Penalty spot
        ctx.beginPath();
        ctx.arc(cx, startY + 11 * scale, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Penalty arc
        ctx.beginPath();
        const arcAngle = Math.asin((16.5 - 11) / 9.15);
        ctx.arc(cx, startY + 11 * scale, 9.15 * scale, arcAngle, Math.PI - arcAngle);
        ctx.stroke();
        
        // Corner arcs (top)
        const cornerR = 1 * scale;
        ctx.beginPath(); ctx.arc(startX, startY, cornerR, 0, Math.PI/2); ctx.stroke();
        ctx.beginPath(); ctx.arc(startX + fieldW, startY, cornerR, Math.PI/2, Math.PI); ctx.stroke();
      }
    }
  }
};

export const drawGoal = (ctx: CanvasRenderingContext2D, g: any, isSelected: boolean) => {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate((g.rotation || 0) * Math.PI / 180);
  if (isSelected) {
    ctx.shadowBlur = 10;
    ctx.shadowColor = "white";
  }

  const scale = g.scale || 1;

  if (g.variant === 'flag') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-15 * scale, 0, 4 * scale, 0, Math.PI*2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(15 * scale, 0, 4 * scale, 0, Math.PI*2);
    ctx.fill();
    ctx.restore();
    return;
  }

  let width = 80;
  let depth = 24;

  if (g.variant === '7m') {
    width = 80; depth = 24;
  } else if (g.variant === '5m') {
    width = 50; depth = 16;
  } else if (g.variant === 'mini') {
    width = 24; depth = 12;
  }

  width *= scale;
  depth *= scale;

  const hw = width / 2;
  const hd = depth / 2;

  // Draw net background
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(-hw, -hd, width, depth);

  // Draw net pattern (crosshatch)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  // Vertical net lines
  for (let i = -hw + 4 * scale; i < hw; i += 4 * scale) {
    ctx.moveTo(i, -hd);
    ctx.lineTo(i, hd);
  }
  // Horizontal net lines
  for (let i = -hd + 4 * scale; i < hd; i += 4 * scale) {
    ctx.moveTo(-hw, i);
    ctx.lineTo(hw, i);
  }
  ctx.stroke();

  // Draw goal frame (back and sides)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-hw, hd);
  ctx.lineTo(-hw, -hd);
  ctx.lineTo(hw, -hd);
  ctx.lineTo(hw, hd);
  ctx.stroke();

  // Draw crossbar (front)
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(-hw, hd);
  ctx.lineTo(hw, hd);
  ctx.stroke();

  // Draw posts (circles at ends)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-hw, hd, 2.5 * scale, 0, Math.PI*2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hw, hd, 2.5 * scale, 0, Math.PI*2);
  ctx.fill();

  ctx.restore();
};

export const drawText = (ctx: CanvasRenderingContext2D, t: any, isSelected: boolean) => {
  ctx.save();
  const scale = t.scale || 1;
  ctx.font = `bold ${Math.round(18 * scale)}px sans-serif`;
  ctx.fillStyle = t.color || '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (isSelected) {
    ctx.shadowBlur = 6;
    ctx.shadowColor = "white";
  }
  ctx.fillText(t.text, t.x, t.y);
  ctx.restore();
};

export const drawPlayer = (ctx: CanvasRenderingContext2D, p: any, isSelected: boolean) => {
  ctx.save();
  const scale = p.scale || 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14 * scale, 0, Math.PI * 2);
  ctx.fillStyle = p.color;
  ctx.fill();
  ctx.strokeStyle = isSelected ? '#fff' : 'rgba(255,255,255,0.8)';
  ctx.lineWidth = isSelected ? 3 : 2;
  ctx.stroke();
  ctx.fillStyle = p.color === '#facc15' ? 'black' : 'white';
  ctx.font = `bold ${Math.round(12 * scale)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(p.label || '', p.x, p.y + 4 * scale);
  ctx.restore();
};

export const drawBall = (ctx: CanvasRenderingContext2D, b: any, isSelected: boolean) => {
  ctx.save();
  const scale = b.scale || 1;
  if (isSelected) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 10 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fill();
    ctx.shadowBlur = 10;
    ctx.shadowColor = "white";
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.font = `${Math.round(16 * scale)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚽', b.x, b.y + 1); // +1 for slight vertical alignment adjustment
  ctx.restore();
};

export const drawCone = (ctx: CanvasRenderingContext2D, c: any, isSelected: boolean, defaultColor: string) => {
  ctx.save();
  const scale = c.scale || 1;
  ctx.fillStyle = c.color || defaultColor;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 12 * scale);
  ctx.lineTo(c.x - 10 * scale, c.y + 10 * scale);
  ctx.lineTo(c.x + 10 * scale, c.y + 10 * scale);
  ctx.closePath();
  ctx.fill();
  if (isSelected) {
    ctx.shadowBlur = 10;
    ctx.shadowColor = "white";
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
};

export const drawLine = (ctx: CanvasRenderingContext2D, l: any, isSelected: boolean) => {
  if (!l.points || l.points.length < 2) return;
  const start = l.points[0];
  const end = l.points[1];
  
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx);
  
  const headLen = 16;
  const arrowOffset = l.hasArrow ? headLen * 0.6 : 0;
  
  let endAngle = angle;
  let visualEnd = {
    x: start.x + Math.cos(angle) * Math.max(0.1, dist - arrowOffset),
    y: start.y + Math.sin(angle) * Math.max(0.1, dist - arrowOffset)
  };

  const isCurve = l.curvePoint && l.variant !== 'dribble' && (!l.shapeType || l.shapeType === 'line');

  if (isCurve) {
    const tempCpX = 2 * l.curvePoint.x - 0.5 * start.x - 0.5 * end.x;
    const tempCpY = 2 * l.curvePoint.y - 0.5 * start.y - 0.5 * end.y;
    endAngle = Math.atan2(end.y - tempCpY, end.x - tempCpX);
    visualEnd = {
      x: end.x - arrowOffset * Math.cos(endAngle),
      y: end.y - arrowOffset * Math.sin(endAngle)
    };
  }

  ctx.save();
  ctx.beginPath();
  ctx.setLineDash(l.dashed ? [6, 4] : []);
  ctx.strokeStyle = l.color || 'white';
  ctx.lineWidth = l.color === 'white' ? 3 : 2;
  if (isSelected) {
    ctx.shadowBlur = 8;
    ctx.shadowColor = "rgba(255,255,255,0.8)";
  }

  if (l.shapeType && l.shapeType !== 'line') {
    const minX = Math.min(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const maxX = Math.max(start.x, end.x);
    const maxY = Math.max(start.y, end.y);
    const w = maxX - minX;
    const h = maxY - minY;

    // Premium light fill matching styling
    const fillColor = l.color === '#000000' ? 'rgba(0,0,0,0.06)' : 
                      l.color === 'white' || l.color === '#ffffff' ? 'rgba(255,255,255,0.08)' : 
                      l.color ? `${l.color}15` : 'rgba(255,255,255,0.08)';
    ctx.fillStyle = fillColor;

    if (l.shapeType === 'circle') {
      const minX = Math.min(start.x, end.x);
      const minY = Math.min(start.y, end.y);
      const maxX = Math.max(start.x, end.x);
      const maxY = Math.max(start.y, end.y);
      const w = maxX - minX;
      const h = maxY - minY;
      const cx = minX + w / 2;
      const cy = minY + h / 2;
      const rx = w / 2;
      const ry = h / 2;
      ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    } else if (l.points && l.points.length > 2) {
      // Polygon shape with individual adjustable points
      ctx.moveTo(l.points[0].x, l.points[0].y);
      for (let i = 1; i < l.points.length; i++) {
        ctx.lineTo(l.points[i].x, l.points[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const minX = Math.min(start.x, end.x);
      const minY = Math.min(start.y, end.y);
      const maxX = Math.max(start.x, end.x);
      const maxY = Math.max(start.y, end.y);
      const w = maxX - minX;
      const h = maxY - minY;

      if (l.shapeType === 'rect') {
        ctx.rect(minX, minY, w, h);
      } else if (l.shapeType === 'hexagon') {
        ctx.moveTo(minX + w * 0.25, minY);
        ctx.lineTo(maxX - w * 0.25, minY);
        ctx.lineTo(maxX, minY + h * 0.5);
        ctx.lineTo(maxX - w * 0.25, maxY);
        ctx.lineTo(minX + w * 0.25, maxY);
        ctx.lineTo(minX, minY + h * 0.5);
        ctx.closePath();
      } else if (l.shapeType === 'octagon') {
        ctx.moveTo(minX + w * 0.3, minY);
        ctx.lineTo(maxX - w * 0.3, minY);
        ctx.lineTo(maxX, minY + h * 0.3);
        ctx.lineTo(maxX, maxY - h * 0.3);
        ctx.lineTo(maxX - w * 0.3, maxY);
        ctx.lineTo(minX + w * 0.3, maxY);
        ctx.lineTo(minX, maxY - h * 0.3);
        ctx.lineTo(minX, minY + h * 0.3);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    }
  } else {
    if (l.variant === 'dribble') {
      const actualDist = Math.sqrt((visualEnd.x - start.x)**2 + (visualEnd.y - start.y)**2);
      const waveAmplitude = 4;
      let k = Math.round((actualDist * 0.25) / Math.PI);
      if (k === 0) k = 1;
      const waveFrequency = (Math.PI * k) / actualDist;
      
      ctx.moveTo(start.x, start.y);
      for (let i = 0; i <= actualDist; i += 2) {
        const px = start.x + Math.cos(angle) * i - Math.sin(angle) * Math.sin(i * waveFrequency) * waveAmplitude;
        const py = start.y + Math.sin(angle) * i + Math.cos(angle) * Math.sin(i * waveFrequency) * waveAmplitude;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(visualEnd.x, visualEnd.y);
    } else if (isCurve) {
      const cpX = 2 * l.curvePoint.x - 0.5 * start.x - 0.5 * visualEnd.x;
      const cpY = 2 * l.curvePoint.y - 0.5 * start.y - 0.5 * visualEnd.y;
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(cpX, cpY, visualEnd.x, visualEnd.y);
    } else {
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(visualEnd.x, visualEnd.y);
    }
    ctx.stroke();
  }

  if (l.hasArrow && (!l.shapeType || l.shapeType === 'line')) {
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(end.x - headLen * Math.cos(endAngle - Math.PI / 7), end.y - headLen * Math.sin(endAngle - Math.PI / 7));
    ctx.lineTo(end.x - headLen * 0.6 * Math.cos(endAngle), end.y - headLen * 0.6 * Math.sin(endAngle));
    ctx.lineTo(end.x - headLen * Math.cos(endAngle + Math.PI / 7), end.y - headLen * Math.sin(endAngle + Math.PI / 7));
    ctx.closePath();
    ctx.fillStyle = l.color || 'white';
    ctx.fill();
  }

  if (isSelected && (!l.shapeType || l.shapeType === 'line')) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";

    // Draw start and end point handles
    [start, end].forEach((pt) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Draw curve point handle if present
    if (l.curvePoint) {
      ctx.beginPath();
      ctx.arc(l.curvePoint.x, l.curvePoint.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  if (isSelected && l.shapeType && l.shapeType !== 'line') {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";

    if (l.shapeType === 'circle' || !l.points || l.points.length <= 2) {
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      
      const minX = Math.min(start.x, end.x);
      const minY = Math.min(start.y, end.y);
      const w = Math.abs(end.x - start.x);
      const h = Math.abs(end.y - start.y);
      
      ctx.strokeRect(minX, minY, w, h);
      
      const corners = [
        { x: start.x, y: start.y },
        { x: end.x, y: end.y },
        { x: end.x, y: start.y },
        { x: start.x, y: end.y }
      ];
      
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.5;
      
      corners.forEach(c => {
        ctx.beginPath();
        ctx.rect(c.x - 4, c.y - 4, 8, 8);
        ctx.fill();
        ctx.stroke();
      });
    } else {
      // Individual vertex handles and edge handles for polygon shapes (rect, hexagon, octagon)
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(l.points[0].x, l.points[0].y);
      for (let i = 1; i < l.points.length; i++) {
        ctx.lineTo(l.points[i].x, l.points[i].y);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.setLineDash([]);

      // 1. Subtle edge midpoint handles (shows that clicking/dragging edges is interactive!)
      const numPts = l.points.length;
      for (let i = 0; i < numPts; i++) {
        const p1 = l.points[i];
        const p2 = l.points[(i + 1) % numPts];
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;
        ctx.beginPath();
        ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // 2. Corner vertex handles (square handles for vertices)
      l.points.forEach((c: any) => {
        ctx.beginPath();
        ctx.rect(c.x - 5, c.y - 5, 10, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
    ctx.restore();
  }

  ctx.restore();
};

export const drawElement = (ctx: CanvasRenderingContext2D, el: any) => {
  if (el.type === 'player') drawPlayer(ctx, el, false);
  else if (el.type === 'ball') drawBall(ctx, el, false);
  else if (el.type === 'cone') drawCone(ctx, el, false, el.color || '#f97316');
  else if (el.type === 'goal') drawGoal(ctx, el, false);
  else if (el.type === 'line') drawLine(ctx, el, false);
  else if (el.type === 'text') drawText(ctx, el, false);
};

/** Größe der Zeichenfläche, auf die sich alle Koordinaten beziehen */
export const DRAWING_SIZE = { width: 800, height: 600 };

const renderFrame = (elements: any[], fieldType: string): HTMLCanvasElement | null => {
  const canvas = document.createElement('canvas');
  canvas.width = DRAWING_SIZE.width;
  canvas.height = DRAWING_SIZE.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  drawField(ctx, fieldType, false);
  elements.forEach(el => drawElement(ctx, el));
  return canvas;
};

/** Teil des Felds, in dem etwas eingezeichnet ist, mit Rand. Ohne Elemente das ganze Feld. */
export const getDrawingBounds = (elements: any[], padding = 100): { x: number; y: number; width: number; height: number } => {
  const { width: fieldW, height: fieldH } = DRAWING_SIZE;
  if (elements.length === 0) return { x: 0, y: 0, width: fieldW, height: fieldH };

  let minX = fieldW, minY = fieldH, maxX = 0, maxY = 0;
  elements.forEach(el => {
    const points = el.type === 'line' ? el.points : [el];
    points.forEach((p: any) => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    });
  });

  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(fieldW, maxX + padding);
  maxY = Math.min(fieldH, maxY + padding);
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
};

/** Zoom auf den Teil des Felds, in dem etwas eingezeichnet ist. */
const cropFrame = (canvas: HTMLCanvasElement, elements: any[]): HTMLCanvasElement => {
  if (elements.length === 0) return canvas;
  const { x: minX, y: minY, width, height } = getDrawingBounds(elements);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = width;
  tempCanvas.height = height;
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) return canvas;
  tempCtx.fillStyle = '#16a34a';
  tempCtx.fillRect(0, 0, width, height);
  tempCtx.drawImage(canvas, minX, minY, width, height, 0, 0, width, height);
  return tempCanvas;
};

export const generateFrameImages = (elements: any[], fieldType: string) => {
  const canvas = renderFrame(elements, fieldType);
  if (!canvas) return { dataUrl: '', croppedDataUrl: '' };
  const dataUrl = canvas.toDataURL('image/png');
  const cropped = cropFrame(canvas, elements);
  return { dataUrl, croppedDataUrl: cropped === canvas ? dataUrl : cropped.toDataURL('image/png') };
};

/** Nur das gezoomte Bild, wie es die App überall anzeigt. */
export const generateCroppedImage = (elements: any[], fieldType: string): string => {
  const canvas = renderFrame(elements, fieldType);
  return canvas ? cropFrame(canvas, elements).toDataURL('image/png') : '';
};

export const applyAngleSnapping = (
  start: { x: number; y: number },
  cur: { x: number; y: number },
  elements: any[],
  skipIndex: number | null = null,
  options?: { disableSnapping?: boolean; thresholdRadians?: number }
): { x: number; y: number } => {
  if (options?.disableSnapping) {
    return cur;
  }
  const dx = cur.x - start.x;
  const dy = cur.y - start.y;
  const R = Math.sqrt(dx * dx + dy * dy);
  
  if (R < 15) {
    return cur;
  }
  
  const theta = Math.atan2(dy, dx);
  
  // Find connected line endpoint to use as angle reference
  let minEndpointDist = Infinity;
  let closestLineAngle = 0;
  let foundConnectedLine = false;
  
  elements.forEach((el, idx) => {
    if (idx === skipIndex) return;
    if (el.type === 'line' && el.points && el.points.length >= 2) {
      const p1 = el.points[0];
      const p2 = el.points[1];
      const d1 = Math.sqrt((p1.x - start.x)**2 + (p1.y - start.y)**2);
      const d2 = Math.sqrt((p2.x - start.x)**2 + (p2.y - start.y)**2);
      
      if (d1 < 10 && d1 < minEndpointDist) {
        minEndpointDist = d1;
        // Angle points along the existing line
        closestLineAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        foundConnectedLine = true;
      }
      if (d2 < 10 && d2 < minEndpointDist) {
        minEndpointDist = d2;
        // Angle points along the existing line
        closestLineAngle = Math.atan2(p1.y - p2.y, p1.x - p2.x);
        foundConnectedLine = true;
      }
    }
  });
  
  const referenceAngle = foundConnectedLine ? closestLineAngle : 0;
  
  // Helper to normalize angle to [-PI, PI]
  const normalizeAngle = (angle: number) => {
    let a = angle;
    while (a < -Math.PI) a += 2 * Math.PI;
    while (a > Math.PI) a -= 2 * Math.PI;
    return a;
  };
  
  const relAngle = normalizeAngle(theta - referenceAngle);
  const snapIncrement = Math.PI / 4; // 45 degrees
  const closestSnapMultiplier = Math.round(relAngle / snapIncrement);
  const targetRelAngle = closestSnapMultiplier * snapIncrement;
  const angleDiff = Math.abs(normalizeAngle(relAngle - targetRelAngle));
  
  // Refined threshold: approx 3.5 degrees (0.06 rad) instead of 12 degrees (0.21 rad)
  const threshold = options?.thresholdRadians ?? 0.06;
  if (angleDiff < threshold) {
    const finalAngle = referenceAngle + targetRelAngle;
    return {
      x: start.x + R * Math.cos(finalAngle),
      y: start.y + R * Math.sin(finalAngle)
    };
  }
  
  return cur;
};
