export const SNAP_DISTANCE = 15;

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

export const findElementIndex = (elements: any[], pos: {x: number, y: number}) => {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.type === 'line') {
      const x1 = el.points[0].x, y1 = el.points[0].y, x2 = el.points[1].x, y2 = el.points[1].y;
      const distStart = Math.sqrt((pos.x - x1)**2 + (pos.y - y1)**2);
      const distEnd = Math.sqrt((pos.x - x2)**2 + (pos.y - y2)**2);
      if (distStart < 25 || distEnd < 25) return i;
      
      if (el.shapeType && el.shapeType !== 'line') {
        const minX = Math.min(x1, x2);
        const minY = Math.min(y1, y2);
        const maxX = Math.max(x1, x2);
        const maxY = Math.max(y1, y2);
        if (pos.x >= minX - 10 && pos.x <= maxX + 10 && pos.y >= minY - 10 && pos.y <= maxY + 10) {
          return i;
        }
      }

      if (el.curvePoint) {
        const distCurvePoint = Math.sqrt((pos.x - el.curvePoint.x)**2 + (pos.y - el.curvePoint.y)**2);
        if (distCurvePoint < 25) return i;
        
        const cpX = 2 * el.curvePoint.x - 0.5 * x1 - 0.5 * x2;
        const cpY = 2 * el.curvePoint.y - 0.5 * y1 - 0.5 * y2;
        let minCurveDist = Infinity;
        for (let t = 0; t <= 1; t += 0.05) {
          const px = (1-t)*(1-t)*x1 + 2*(1-t)*t*cpX + t*t*x2;
          const py = (1-t)*(1-t)*y1 + 2*(1-t)*t*cpY + t*t*y2;
          const d = Math.sqrt((pos.x - px)**2 + (pos.y - py)**2);
          if (d < minCurveDist) minCurveDist = d;
        }
        if (minCurveDist < 20) return i;
        continue;
      }

      const lineLenSq = (x2-x1)**2 + (y2-y1)**2;
      if (lineLenSq === 0) continue;
      let t = ((pos.x - x1) * (x2 - x1) + (pos.y - y1) * (y2 - y1)) / lineLenSq;
      t = Math.max(0, Math.min(1, t));
      const distLine = Math.sqrt((pos.x - (x1 + t * (x2 - x1)))**2 + (pos.y - (y1 + t * (y2 - y1)))**2);
      if (distLine < 20) return i;
    } else {
      if (Math.sqrt((el.x - pos.x)**2 + (el.y - pos.y)**2) < 30) return i;
    }
  }
  return -1;
};

export const getSnappedPosition = (pos: {x: number, y: number}, elements: any[], fieldType: string, useGrid: boolean, skipIndex: number | null = null) => {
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

  const w = 800;
  const h = 600;
  const cx = 400;
  const cy = 300;
  const linesX = [cx];
  const linesY = [];

  if (fieldType === 'full') {
    linesX.push(40, w - 40, 160, w - 160);
    linesY.push(30, h - 30, cy - 120, cy + 120);
  } else if (fieldType === 'half-bottom' || fieldType === 'half' || fieldType === 'half-top') {
    const scale = 9;
    const fieldW = 68 * scale;
    const fieldH = 52.5 * scale;
    const startX = cx - fieldW / 2;
    
    let startY = cy - fieldH / 2;
    if (fieldType === 'half-bottom' || fieldType === 'half') {
      startY -= 25;
    } else if (fieldType === 'half-top') {
      startY += 25;
    }
    
    const penBoxWide = (16.5 * 2 + 7.32) * scale;
    const penBoxDeep = 16.5 * scale;

    linesX.push(startX, startX + fieldW, cx - penBoxWide / 2, cx + penBoxWide / 2);
    linesY.push(startY, startY + fieldH);

    if (fieldType === 'half-bottom' || fieldType === 'half') {
      linesY.push(startY + fieldH - penBoxDeep);
    } else {
      linesY.push(startY + penBoxDeep);
    }
  }

  let snappedX = pos.x;
  let snappedY = pos.y;
  let foundX = false;
  let foundY = false;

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
    }
  });

  if (!foundX) {
    linesX.forEach(lx => {
      if (Math.abs(pos.x - lx) < SNAP_DISTANCE) snappedX = lx;
    });
  }
  if (!foundY) {
    linesY.forEach(ly => {
      if (Math.abs(pos.y - ly) < SNAP_DISTANCE) snappedY = ly;
    });
  }

  return { x: snappedX, y: snappedY };
};

export const drawField = (ctx: CanvasRenderingContext2D, fieldType: string, useGrid: boolean) => {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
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

    if (l.shapeType === 'rect') {
      ctx.rect(minX, minY, w, h);
    } else if (l.shapeType === 'circle') {
      const cx = minX + w / 2;
      const cy = minY + h / 2;
      const rx = w / 2;
      const ry = h / 2;
      ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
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

  if (isSelected && l.curvePoint) {
    ctx.beginPath();
    ctx.arc(l.curvePoint.x, l.curvePoint.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fill();
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (isSelected && l.shapeType && l.shapeType !== 'line') {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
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
    ctx.restore();
  }

  ctx.restore();
};

export const generateFrameImages = (elements: any[], fieldType: string) => {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', croppedDataUrl: '' };

  drawField(ctx, fieldType, false);
  elements.forEach(el => {
    if (el.type === 'player') drawPlayer(ctx, el, false);
    else if (el.type === 'ball') drawBall(ctx, el, false);
    else if (el.type === 'cone') drawCone(ctx, el, false, el.color || '#f97316');
    else if (el.type === 'goal') drawGoal(ctx, el, false);
    else if (el.type === 'line') drawLine(ctx, el, false);
    else if (el.type === 'text') drawText(ctx, el, false);
  });

  const dataUrl = canvas.toDataURL('image/png');

  if (elements.length === 0) {
    return { dataUrl, croppedDataUrl: dataUrl };
  }

  let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;
  elements.forEach(el => {
    if (el.type === 'line') {
      el.points.forEach((p: any) => {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      });
    } else {
      minX = Math.min(minX, el.x);
      minY = Math.min(minY, el.y);
      maxX = Math.max(maxX, el.x);
      maxY = Math.max(maxY, el.y);
    }
  });

  const padding = 100;
  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(canvas.width, maxX + padding);
  maxY = Math.min(canvas.height, maxY + padding);

  const width = maxX - minX;
  const height = maxY - minY;

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = width;
  tempCanvas.height = height;
  const tempCtx = tempCanvas.getContext('2d');
  
  if (tempCtx) {
    tempCtx.fillStyle = '#16a34a';
    tempCtx.fillRect(0, 0, width, height);
    tempCtx.drawImage(canvas, minX, minY, width, height, 0, 0, width, height);
    return { dataUrl, croppedDataUrl: tempCanvas.toDataURL('image/png') };
  }

  return { dataUrl, croppedDataUrl: dataUrl };
};

export const applyAngleSnapping = (
  start: { x: number; y: number },
  cur: { x: number; y: number },
  elements: any[],
  skipIndex: number | null = null
): { x: number; y: number } => {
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
      
      if (d1 < 15 && d1 < minEndpointDist) {
        minEndpointDist = d1;
        // Angle points along the existing line
        closestLineAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        foundConnectedLine = true;
      }
      if (d2 < 15 && d2 < minEndpointDist) {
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
  
  // 12 degrees threshold for angle snapping (approx 0.21 radians)
  if (angleDiff < 0.21) {
    const finalAngle = referenceAngle + targetRelAngle;
    return {
      x: start.x + R * Math.cos(finalAngle),
      y: start.y + R * Math.sin(finalAngle)
    };
  }
  
  return cur;
};
