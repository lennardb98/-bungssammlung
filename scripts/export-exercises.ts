import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, getDocs, query, orderBy } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

// Load Firebase client config from repo root
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

// Canvas & Pitch geometry constants matching /lib/canvasUtils.ts
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const CANVAS_CENTER_X = CANVAS_WIDTH / 2; // 400
const CANVAS_CENTER_Y = CANVAS_HEIGHT / 2; // 300
const CANVAS_BG_COLOR = '#16a34a';

interface Point2D {
  x: number;
  y: number;
}

interface PitchBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  realWidthMeters: number;
  realHeightMeters: number;
  marginsPx: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  };
}

function getPitchMetadata(fieldType: string) {
  const normalized = fieldType || 'full';

  if (normalized === 'full') {
    const scale = 7;
    const width = 105 * scale; // 735
    const height = 68 * scale; // 476
    const x = CANVAS_CENTER_X - width / 2; // 32.5
    const y = CANVAS_CENTER_Y - height / 2; // 62
    return {
      fieldType: 'full',
      orientation: 'horizontal' as const,
      scalePxPerMeter: scale,
      pitchBounds: {
        x,
        y,
        width,
        height,
        realWidthMeters: 105,
        realHeightMeters: 68,
        marginsPx: {
          left: x,
          right: CANVAS_WIDTH - (x + width),
          top: y,
          bottom: CANVAS_HEIGHT - (y + height),
        },
      } as PitchBounds,
    };
  }

  if (normalized === 'half-bottom' || normalized === 'half') {
    const scale = 9;
    const width = 68 * scale; // 612
    const height = 52.5 * scale; // 472.5
    const x = CANVAS_CENTER_X - width / 2; // 94
    const y = CANVAS_CENTER_Y - height / 2 - 25; // 38.75
    return {
      fieldType: normalized,
      orientation: 'vertical' as const,
      scalePxPerMeter: scale,
      pitchBounds: {
        x,
        y,
        width,
        height,
        realWidthMeters: 68,
        realHeightMeters: 52.5,
        marginsPx: {
          left: x,
          right: CANVAS_WIDTH - (x + width),
          top: y,
          bottom: CANVAS_HEIGHT - (y + height),
        },
      } as PitchBounds,
    };
  }

  if (normalized === 'half-top') {
    const scale = 9;
    const width = 68 * scale; // 612
    const height = 52.5 * scale; // 472.5
    const x = CANVAS_CENTER_X - width / 2; // 94
    const y = CANVAS_CENTER_Y - height / 2 + 25; // 88.75
    return {
      fieldType: 'half-top',
      orientation: 'vertical' as const,
      scalePxPerMeter: scale,
      pitchBounds: {
        x,
        y,
        width,
        height,
        realWidthMeters: 68,
        realHeightMeters: 52.5,
        marginsPx: {
          left: x,
          right: CANVAS_WIDTH - (x + width),
          top: y,
          bottom: CANVAS_HEIGHT - (y + height),
        },
      } as PitchBounds,
    };
  }

  return {
    fieldType: 'empty',
    orientation: 'none' as const,
    scalePxPerMeter: null,
    pitchBounds: null,
  };
}

// Mirrors getPolygonVertices in /lib/canvasUtils.ts
function getPolygonVertices(shapeType: string, start: Point2D, end: Point2D): Point2D[] | null {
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
      { x: minX, y: maxY },
    ];
  }
  if (shapeType === 'hexagon') {
    return [
      { x: minX + w * 0.25, y: minY },
      { x: maxX - w * 0.25, y: minY },
      { x: maxX, y: minY + h * 0.5 },
      { x: maxX - w * 0.25, y: maxY },
      { x: minX + w * 0.25, y: maxY },
      { x: minX, y: minY + h * 0.5 },
    ];
  }
  if (shapeType === 'octagon') {
    return [
      { x: minX + w * 0.3, y: minY },
      { x: maxX - w * 0.3, y: minY },
      { x: maxX, y: minY + h * 0.3 },
      { x: maxX, y: maxY - h * 0.3 },
      { x: maxX - w * 0.3, y: maxY },
      { x: minX + w * 0.3, y: maxY },
      { x: minX, y: maxY - h * 0.3 },
      { x: minX, y: minY + h * 0.3 },
    ];
  }
  return null;
}

function computeZoneFillColor(strokeColor: string | undefined): string {
  if (!strokeColor) return 'rgba(255,255,255,0.08)';
  if (strokeColor === '#000000') return 'rgba(0,0,0,0.06)';
  if (strokeColor === 'white' || strokeColor === '#ffffff') return 'rgba(255,255,255,0.08)';
  return `${strokeColor}15`;
}

function normalizeTextField(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.replace(/\r\n/g, '\n');
  if (normalized.trim() === '') return null;
  return normalized;
}

function normalizeStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  return [];
}

function parsePngDimensions(buffer: Buffer): { width: number | null; height: number | null } {
  // PNG signature + IHDR chunk starts at byte 16 for width (4 bytes BE) and byte 20 for height (4 bytes BE)
  if (buffer.length >= 24 && buffer.toString('ascii', 1, 4) === 'PNG') {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    };
  }
  return { width: null, height: null };
}

function decodeDataUrlToFile(dataUrl: string, targetFilePath: string): { mimeType: string; width: number | null; height: number | null } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s);
  if (!match) {
    throw new Error(`Unsupported image format (expected base64 data URL) for ${targetFilePath}`);
  }
  const mimeType = match[1];
  const base64Body = match[2];
  const buffer = Buffer.from(base64Body, 'base64');
  fs.writeFileSync(targetFilePath, buffer);
  const dims = mimeType === 'image/png' ? parsePngDimensions(buffer) : { width: null, height: null };
  return { mimeType, width: dims.width, height: dims.height };
}

function normalizeElement(el: any, order: number) {
  const rawType = String(el?.type ?? 'unknown');

  if (rawType === 'player') {
    const scale = typeof el.scale === 'number' ? el.scale : 1;
    const radius = 14 * scale;
    const color = el.color ?? '#ef4444';
    return {
      order,
      type: 'player',
      rawType,
      position: { x: el.x, y: el.y },
      scale,
      dimensionsPx: {
        width: radius * 2,
        height: radius * 2,
        radius,
        fontSize: Math.round(12 * scale),
      },
      rotationDeg: null,
      color,
      fillColor: color,
      label: el.label !== undefined && el.label !== null && String(el.label) !== '' ? String(el.label) : null,
      variant: null,
      line: null,
      zone: null,
    };
  }

  if (rawType === 'ball') {
    const scale = typeof el.scale === 'number' ? el.scale : 1;
    return {
      order,
      type: 'ball',
      rawType,
      position: { x: el.x, y: el.y },
      scale,
      dimensionsPx: {
        width: null,
        height: null,
        radius: null,
        fontSize: Math.round(16 * scale),
      },
      rotationDeg: null,
      color: null,
      fillColor: null,
      label: null,
      variant: null,
      line: null,
      zone: null,
    };
  }

  if (rawType === 'cone') {
    const scale = typeof el.scale === 'number' ? el.scale : 1;
    const color = el.color ?? '#f97316';
    return {
      order,
      type: 'cone',
      rawType,
      position: { x: el.x, y: el.y },
      scale,
      dimensionsPx: {
        width: 20 * scale,
        height: 22 * scale,
        radius: null,
        fontSize: null,
      },
      rotationDeg: null,
      color,
      fillColor: color,
      label: null,
      variant: null,
      line: null,
      zone: null,
    };
  }

  if (rawType === 'goal') {
    const scale = typeof el.scale === 'number' ? el.scale : 1;
    const variant = el.variant ?? '7m';
    let width = 80;
    let height = 24;
    if (variant === '5m') {
      width = 50;
      height = 16;
    } else if (variant === 'mini') {
      width = 24;
      height = 12;
    } else if (variant === 'flag') {
      width = 38; // two poles at +-15*scale, each radius 4*scale
      height = 8;
    }
    return {
      order,
      type: 'goal',
      rawType,
      position: { x: el.x, y: el.y },
      scale,
      dimensionsPx: {
        width: width * scale,
        height: height * scale,
        radius: null,
        fontSize: null,
      },
      rotationDeg: typeof el.rotation === 'number' ? el.rotation : 0,
      color: variant === 'flag' ? '#ef4444' : '#ffffff',
      fillColor: variant === 'flag' ? '#ef4444' : 'rgba(255, 255, 255, 0.15)',
      label: null,
      variant,
      line: null,
      zone: null,
    };
  }

  if (rawType === 'text') {
    const scale = typeof el.scale === 'number' ? el.scale : 1;
    const color = el.color ?? '#000';
    return {
      order,
      type: 'text',
      rawType,
      position: { x: el.x, y: el.y },
      scale,
      dimensionsPx: {
        width: null,
        height: null,
        radius: null,
        fontSize: Math.round(18 * scale),
      },
      rotationDeg: null,
      color,
      fillColor: null,
      label: el.text !== undefined && el.text !== null && String(el.text) !== '' ? String(el.text) : null,
      variant: null,
      line: null,
      zone: null,
    };
  }

  if (rawType === 'line') {
    const points: Point2D[] = Array.isArray(el.points)
      ? el.points.map((p: any) => ({ x: p.x, y: p.y }))
      : [];
    const color = el.color ?? 'white';
    const dashed = Boolean(el.dashed);
    const hasArrowHead = Boolean(el.hasArrow);
    const shapeType: string | null = el.shapeType ?? null;
    const isZone = Boolean(shapeType && shapeType !== 'line');

    if (isZone && shapeType) {
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      const minX = xs.length ? Math.min(...xs) : 0;
      const minY = ys.length ? Math.min(...ys) : 0;
      const maxX = xs.length ? Math.max(...xs) : 0;
      const maxY = ys.length ? Math.max(...ys) : 0;
      const width = maxX - minX;
      const height = maxY - minY;

      let resolvedVertices: Point2D[] | null = null;
      if (shapeType !== 'circle') {
        if (points.length > 2) {
          resolvedVertices = points;
        } else if (points.length === 2) {
          resolvedVertices = getPolygonVertices(shapeType, points[0], points[1]);
        }
      }

      return {
        order,
        type: 'zone',
        rawType,
        position: null,
        scale: null,
        dimensionsPx: {
          width,
          height,
          radius: null,
          fontSize: null,
        },
        rotationDeg: null,
        color,
        fillColor: computeZoneFillColor(color),
        label: null,
        variant: shapeType,
        line: null,
        zone: {
          shape: shapeType,
          points,
          resolvedVertices,
          boundingBox: { x: minX, y: minY, width, height },
          dashed,
        },
      };
    }

    // Line / Arrow (pass, run, dribble, field line)
    const rawVariant = el.variant ?? 'normal';
    let semanticVariant: 'pass' | 'run' | 'dribble' | 'line' = 'line';
    if (rawVariant === 'dribble') {
      semanticVariant = 'dribble';
    } else if (hasArrowHead && dashed) {
      semanticVariant = 'run';
    } else if (hasArrowHead) {
      semanticVariant = 'pass';
    } else {
      semanticVariant = 'line';
    }

    const start = points[0] ?? { x: 0, y: 0 };
    const end = points[1] ?? start;
    const curvePoint =
      el.curvePoint && typeof el.curvePoint.x === 'number' && typeof el.curvePoint.y === 'number'
        ? { x: el.curvePoint.x, y: el.curvePoint.y }
        : null;

    return {
      order,
      type: hasArrowHead ? 'arrow' : 'line',
      rawType,
      position: null,
      scale: null,
      dimensionsPx: {
        width: null,
        height: null,
        radius: null,
        fontSize: null,
      },
      rotationDeg: null,
      color,
      fillColor: null,
      label: null,
      variant: semanticVariant,
      line: {
        start,
        end,
        curvePoint,
        dashed,
        hasArrowHead,
      },
      zone: null,
    };
  }

  return {
    order,
    type: rawType,
    rawType,
    position: typeof el?.x === 'number' && typeof el?.y === 'number' ? { x: el.x, y: el.y } : null,
    scale: typeof el?.scale === 'number' ? el.scale : null,
    dimensionsPx: { width: null, height: null, radius: null, fontSize: null },
    rotationDeg: typeof el?.rotation === 'number' ? el.rotation : null,
    color: el?.color ?? null,
    fillColor: null,
    label: el?.label ?? el?.text ?? null,
    variant: el?.variant ?? null,
    line: null,
    zone: null,
  };
}

async function runExport() {
  const embedBase64 = process.argv.includes('--embed-base64');
  const exportDir = path.resolve(process.cwd(), 'export');
  const imagesDir = path.join(exportDir, 'images');
  fs.mkdirSync(imagesDir, { recursive: true });

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  // Sign in using the built-in guest trainer account (firestore.rules allows authenticated reads on /exercises)
  await signInWithEmailAndPassword(auth, 'gast@coachcanvas.de', 'gastcoachcanvas');

  const q = query(collection(db, 'exercises'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);

  const exportedExercises: any[] = [];
  let totalDrawings = 0;

  snapshot.forEach((docSnap) => {
    const d = docSnap.data();
    const id = docSnap.id;

    const rawFrames = Array.isArray(d.frames) && d.frames.length > 0 ? d.frames : null;
    const drawings: any[] = [];

    if (rawFrames) {
      rawFrames.forEach((frame: any, idx: number) => {
        totalDrawings += 1;
        const frameNum = idx + 1;
        const imageFileName = `${id}_frame_${frameNum}.png`;
        const imageRelativePath = `images/${imageFileName}`;
        const imageAbsPath = path.join(imagesDir, imageFileName);

        let imageMeta = { mimeType: 'image/png', width: null as number | null, height: null as number | null };
        if (typeof frame.image === 'string' && frame.image.length > 0) {
          imageMeta = decodeDataUrlToFile(frame.image, imageAbsPath);
        }

        let parsedCanvas: any = null;
        if (frame.canvasState) {
          parsedCanvas = typeof frame.canvasState === 'string' ? JSON.parse(frame.canvasState) : frame.canvasState;
        }
        const rawElements = Array.isArray(parsedCanvas)
          ? parsedCanvas
          : Array.isArray(parsedCanvas?.elements)
          ? parsedCanvas.elements
          : [];
        const fieldType = (!Array.isArray(parsedCanvas) && parsedCanvas?.fieldType) || 'full';
        const pitchMeta = getPitchMetadata(fieldType);

        drawings.push({
          index: frameNum,
          sourceType: parsedCanvas ? 'vector_canvas' : 'uploaded_image',
          hasStructuredData: Boolean(parsedCanvas),
          coordinateSystem: parsedCanvas
            ? {
                width: CANVAS_WIDTH,
                height: CANVAS_HEIGHT,
                unit: 'px',
                origin: 'top-left',
                backgroundColor: CANVAS_BG_COLOR,
              }
            : null,
          background: parsedCanvas ? pitchMeta : null,
          elements: rawElements.map((el: any, elIdx: number) => normalizeElement(el, elIdx)),
          fallbackImage: {
            file: frame.image ? imageRelativePath : null,
            mimeType: imageMeta.mimeType,
            widthPx: imageMeta.width,
            heightPx: imageMeta.height,
            ...(embedBase64 ? { base64DataUrl: frame.image ?? null } : {}),
          },
        });
      });
    } else if (d.image || d.canvasState) {
      totalDrawings += 1;
      const imageFileName = `${id}_frame_1.png`;
      const imageRelativePath = `images/${imageFileName}`;
      const imageAbsPath = path.join(imagesDir, imageFileName);

      let imageMeta = { mimeType: 'image/png', width: null as number | null, height: null as number | null };
      if (typeof d.image === 'string' && d.image.length > 0) {
        imageMeta = decodeDataUrlToFile(d.image, imageAbsPath);
      }

      let parsedCanvas: any = null;
      if (d.canvasState) {
        parsedCanvas = typeof d.canvasState === 'string' ? JSON.parse(d.canvasState) : d.canvasState;
      }
      const rawElements = Array.isArray(parsedCanvas)
        ? parsedCanvas
        : Array.isArray(parsedCanvas?.elements)
        ? parsedCanvas.elements
        : [];
      const fieldType = (!Array.isArray(parsedCanvas) && parsedCanvas?.fieldType) || 'full';
      const pitchMeta = getPitchMetadata(fieldType);

      drawings.push({
        index: 1,
        sourceType: parsedCanvas ? 'vector_canvas' : 'uploaded_image',
        hasStructuredData: Boolean(parsedCanvas),
        coordinateSystem: parsedCanvas
          ? {
              width: CANVAS_WIDTH,
              height: CANVAS_HEIGHT,
              unit: 'px',
              origin: 'top-left',
              backgroundColor: CANVAS_BG_COLOR,
            }
          : null,
        background: parsedCanvas ? pitchMeta : null,
        elements: rawElements.map((el: any, elIdx: number) => normalizeElement(el, elIdx)),
        fallbackImage: {
          file: d.image ? imageRelativePath : null,
          mimeType: imageMeta.mimeType,
          widthPx: imageMeta.width,
          heightPx: imageMeta.height,
          ...(embedBase64 ? { base64DataUrl: d.image ?? null } : {}),
        },
      });
    }

    // Strip any email address if trainer accidentally contained one (verified clean, extra safety guard)
    const rawTrainer = typeof d.trainer === 'string' ? d.trainer.trim() : '';
    const safeTrainer = rawTrainer && !rawTrainer.includes('@') ? rawTrainer : null;

    exportedExercises.push({
      id,
      title: normalizeTextField(d.name),
      trainer: safeTrainer,
      createdAt: typeof d.createdAt === 'number' ? new Date(d.createdAt).toISOString() : null,
      updatedAt: typeof d.updatedAt === 'number' ? new Date(d.updatedAt).toISOString() : null,
      isHidden: Boolean(d.isHidden),
      organization: normalizeTextField(d.organization),
      procedure: normalizeTextField(d.procedure),
      variations: normalizeTextField(d.variations),
      coaching: normalizeTextField(d.coaching),
      classification: {
        goals: normalizeStringArray(d.goal),
        type: normalizeTextField(d.type),
        players: normalizeTextField(d.players),
        trainingPhase: normalizeTextField(d.phase),
        gamePhase: normalizeTextField(d.gamePhase),
        principles: normalizeStringArray(d.principle),
        methods: normalizeTextField(d.methods),
      },
      drawings,
    });
  });

  const payload = {
    formatVersion: '1.0.0',
    sourceApp: 'CoachCanvas',
    exportedAt: new Date().toISOString(),
    exerciseCount: exportedExercises.length,
    drawingCount: totalDrawings,
    exercises: exportedExercises,
  };

  const jsonPath = path.join(exportDir, 'coachcanvas-exercises-export.json');
  fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2), 'utf8');

  console.log(`Export complete: ${exportedExercises.length} exercises, ${totalDrawings} drawings.`);
  console.log(`JSON written to: ${jsonPath}`);
  console.log(`PNG images written to: ${imagesDir}`);
  process.exit(0);
}

runExport().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});
