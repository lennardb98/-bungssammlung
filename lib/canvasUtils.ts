export const SNAP_DISTANCE = 15;
export const GRID_SIZE = 20;
export const GRID_OFFSET = 30;

export const findElementIndex = (elements: any[], pos: {x: number, y: number}) => {
  return elements.findLastIndex(el => {
    if (el.type === 'line') {
      const x1 = el.points[0].x, y1 = el.points[0].y, x2 = el.points[1].x, y2 = el.points[1].y;
      const distStart = Math.sqrt((pos.x - x1)**2 + (pos.y - y1)**2);
      const distEnd = Math.sqrt((pos.x - x2)**2 + (pos.y - y2)**2);
      if (distStart < 25 || distEnd < 25) return true;
      const lineLenSq = (x2-x1)**2 + (y2-y1)**2;
      if (lineLenSq === 0) return false;
      let t = ((pos.x - x1) * (x2 - x1) + (pos.y - y1) * (y2 - y1)) / lineLenSq;
      t = Math.max(0, Math.min(1, t));
      const distLine = Math.sqrt((pos.x - (x1 + t * (x2 - x1)))**2 + (pos.y - (y1 + t * (y2 - y1)))**2);
      return distLine < 20;
    }
    return Math.sqrt((el.x - pos.x)**2 + (el.y - pos.y)**2) < 30;
  });
};

export const getSnappedPosition = (pos: {x: number, y: number}, elements: any[], fieldType: string, useGrid: boolean, skipIndex: number | null = null) => {
  if (useGrid) {
    const snappedX = Math.round((pos.x - 400) / GRID_SIZE) * GRID_SIZE + 400;
    const snappedY = Math.round((pos.y - 250) / GRID_SIZE) * GRID_SIZE + 250;
    return { x: Math.max(0, Math.min(800, snappedX)), y: Math.max(0, Math.min(500, snappedY)) };
  }

  const w = 800;
  const h = 500;
  const cx = 400;
  const cy = 250;
  const linesX = [40, w - 40, cx];
  const linesY = [30, h - 30];

  if (fieldType === 'full') {
    linesX.push(160, w - 160);
    linesY.push(cy - 120, cy + 120);
  } else if (fieldType === 'half') {
    linesX.push(cx - 120, cx + 120);
    linesY.push(h - 150);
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
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    for (let x = cx; x <= w - 30; x += GRID_SIZE) { ctx.moveTo(x, 30); ctx.lineTo(x, h - 30); }
    for (let x = cx - GRID_SIZE; x >= 30; x -= GRID_SIZE) { ctx.moveTo(x, 30); ctx.lineTo(x, h - 30); }
    for (let y = cy; y <= h - 30; y += GRID_SIZE) { ctx.moveTo(30, y); ctx.lineTo(w - 30, y); }
    for (let y = cy - GRID_SIZE; y >= 30; y -= GRID_SIZE) { ctx.moveTo(30, y); ctx.lineTo(w - 30, y); }
    ctx.stroke();
    ctx.restore();
  }

  if (fieldType !== 'empty') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2;
    
    if (fieldType === 'full') {
      // Outer boundary
      ctx.strokeRect(40, 30, 720, 440);
      
      // Center line
      ctx.beginPath();
      ctx.moveTo(cx, 30);
      ctx.lineTo(cx, h - 30);
      ctx.stroke();
      
      // Center circle
      ctx.beginPath();
      ctx.arc(cx, cy, 60, 0, Math.PI * 2);
      ctx.stroke();
      
      // Center spot
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fill();

      // Left penalty box (16m)
      ctx.strokeRect(40, cy - 120, 120, 240);
      // Left goal area (5m)
      ctx.strokeRect(40, cy - 50, 40, 100);
      // Left penalty spot
      ctx.beginPath();
      ctx.arc(120, cy, 3, 0, Math.PI * 2);
      ctx.fill();
      // Left penalty arc
      ctx.beginPath();
      ctx.arc(120, cy, 60, -0.84, 0.84);
      ctx.stroke();

      // Right penalty box (16m)
      ctx.strokeRect(w - 160, cy - 120, 120, 240);
      // Right goal area (5m)
      ctx.strokeRect(w - 80, cy - 50, 40, 100);
      // Right penalty spot
      ctx.beginPath();
      ctx.arc(w - 120, cy, 3, 0, Math.PI * 2);
      ctx.fill();
      // Right penalty arc
      ctx.beginPath();
      ctx.arc(w - 120, cy, 60, Math.PI - 0.84, Math.PI + 0.84);
      ctx.stroke();
      
      // Corner arcs
      ctx.beginPath(); ctx.arc(40, 30, 12, 0, Math.PI/2); ctx.stroke();
      ctx.beginPath(); ctx.arc(w-40, 30, 12, Math.PI/2, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(40, h-30, 12, -Math.PI/2, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(w-40, h-30, 12, Math.PI, Math.PI*1.5); ctx.stroke();

    } else if (fieldType === 'half') {
      // Outer boundary
      ctx.strokeRect(40, 30, 720, 440);
      
      // Halfway line (top)
      ctx.beginPath();
      ctx.moveTo(40, 30);
      ctx.lineTo(w - 40, 30);
      ctx.stroke();
      
      // Center circle (top)
      ctx.beginPath();
      ctx.arc(cx, 30, 60, 0, Math.PI);
      ctx.stroke();
      
      // Center spot
      ctx.beginPath();
      ctx.arc(cx, 30, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fill();

      // Penalty box (bottom)
      ctx.strokeRect(cx - 120, h - 150, 240, 120);
      // Goal area
      ctx.strokeRect(cx - 50, h - 70, 100, 40);
      // Penalty spot
      ctx.beginPath();
      ctx.arc(cx, h - 110, 3, 0, Math.PI * 2);
      ctx.fill();
      // Penalty arc
      ctx.beginPath();
      ctx.arc(cx, h - 110, 60, Math.PI + 0.73, Math.PI*2 - 0.73);
      ctx.stroke();
      
      // Corner arcs (bottom)
      ctx.beginPath(); ctx.arc(40, h-30, 12, -Math.PI/2, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(w-40, h-30, 12, Math.PI, Math.PI*1.5); ctx.stroke();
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

  if (g.variant === 'flag') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-15, 0, 4, 0, Math.PI*2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(15, 0, 4, 0, Math.PI*2);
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
  for (let i = -hw + 4; i < hw; i += 4) {
    ctx.moveTo(i, -hd);
    ctx.lineTo(i, hd);
  }
  // Horizontal net lines
  for (let i = -hd + 4; i < hd; i += 4) {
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
  ctx.arc(-hw, hd, 2.5, 0, Math.PI*2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hw, hd, 2.5, 0, Math.PI*2);
  ctx.fill();

  ctx.restore();
};

export const drawText = (ctx: CanvasRenderingContext2D, t: any, isSelected: boolean) => {
  ctx.save();
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = t.color || '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (isSelected) {
    ctx.shadowBlur = 6;
    ctx.shadowColor = "white";
  }
  // Add a subtle white outline for better readability on the field
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 3;
  ctx.strokeText(t.text, t.x, t.y);
  ctx.fillText(t.text, t.x, t.y);
  ctx.restore();
};

export const drawPlayer = (ctx: CanvasRenderingContext2D, p: any, isSelected: boolean) => {
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
  ctx.fillStyle = p.color;
  ctx.fill();
  ctx.strokeStyle = isSelected ? '#fff' : 'rgba(255,255,255,0.8)';
  ctx.lineWidth = isSelected ? 3 : 2;
  ctx.stroke();
  ctx.fillStyle = p.color === '#facc15' ? 'black' : 'white';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.label || '', p.x, p.y + 4);
  ctx.restore();
};

export const drawBall = (ctx: CanvasRenderingContext2D, b: any, isSelected: boolean) => {
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = 'white';
  ctx.fill();
  ctx.strokeStyle = 'black';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (isSelected) {
    ctx.shadowBlur = 10;
    ctx.shadowColor = "white";
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
};

export const drawCone = (ctx: CanvasRenderingContext2D, c: any, isSelected: boolean, defaultColor: string) => {
  ctx.save();
  ctx.fillStyle = c.color || defaultColor;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 12);
  ctx.lineTo(c.x - 10, c.y + 10);
  ctx.lineTo(c.x + 10, c.y + 10);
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
  const effDist = Math.max(0.1, dist - arrowOffset);
  const effEnd = {
    x: start.x + Math.cos(angle) * effDist,
    y: start.y + Math.sin(angle) * effDist
  };

  ctx.save();
  ctx.beginPath();
  ctx.setLineDash(l.dashed ? [6, 4] : []);
  ctx.strokeStyle = l.color || 'white';
  ctx.lineWidth = l.color === 'white' ? 3 : 2;
  if (isSelected) {
    ctx.shadowBlur = 8;
    ctx.shadowColor = "rgba(255,255,255,0.8)";
  }

  if (l.variant === 'dribble') {
    const waveAmplitude = 4;
    // Calculate frequency so that the wave ends exactly at 0 amplitude at effDist
    let k = Math.round((effDist * 0.25) / Math.PI);
    if (k === 0) k = 1;
    const waveFrequency = (Math.PI * k) / effDist;
    
    ctx.moveTo(start.x, start.y);
    for (let i = 0; i <= effDist; i += 2) {
      const px = start.x + Math.cos(angle) * i - Math.sin(angle) * Math.sin(i * waveFrequency) * waveAmplitude;
      const py = start.y + Math.sin(angle) * i + Math.cos(angle) * Math.sin(i * waveFrequency) * waveAmplitude;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(effEnd.x, effEnd.y);
  } else {
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(effEnd.x, effEnd.y);
  }
  
  ctx.stroke();

  if (l.hasArrow) {
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(end.x - headLen * Math.cos(angle - Math.PI / 7), end.y - headLen * Math.sin(angle - Math.PI / 7));
    ctx.lineTo(end.x - headLen * 0.6 * Math.cos(angle), end.y - headLen * 0.6 * Math.sin(angle));
    ctx.lineTo(end.x - headLen * Math.cos(angle + Math.PI / 7), end.y - headLen * Math.sin(angle + Math.PI / 7));
    ctx.closePath();
    ctx.fillStyle = l.color || 'white';
    ctx.fill();
  }
  ctx.restore();
};
