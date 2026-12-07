export interface Point {
  x: number;
  y: number;
}

export interface SpotlightSpot {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface Keyframe {
  time: number;
  data: {
    start?: Point;
    end?: Point;
    pos?: Point;
    points?: Point[];
    control?: Point;
    spots?: SpotlightSpot[];
    stickerWidth?: number;
    stickerHeight?: number;
  };
}

export type DrawingType =
  | 'select'
  | 'cursor'
  | 'pen'
  | 'arrow'
  | 'circle'
  | 'rect'
  | 'spotlight'
  | 'text'
  | 'grab'
  | 'eraser';

export interface Drawing {
  id: number;
  type: DrawingType;
  name?: string;
  color: string;
  width: number;
  isDashed: boolean;
  startTime: number;
  endTime: number;
  keyframes: Keyframe[];
  hidden?: boolean;
  start?: Point;
  end?: Point;
  pos?: Point;
  points?: Point[];
  spots?: SpotlightSpot[];
  text?: string;
  initialTime?: number;
  isCurved?: boolean;
  control?: Point;
  isBezierInterpolated?: boolean;
  trackingColor?: string;
  stickerImage?: string;
  stickerRadius?: number;
  stickerWidth?: number;
  stickerHeight?: number;
}

export interface ColorPreset {
  name: string;
  value: string;
}

export type PlaybackSpeed = 0.25 | 0.5 | 1 | 1.5;

export interface DragAction {
  mode: 'drawing' | 'moving' | 'editing';
  drawingId?: number;
  id?: number;
  type?: DrawingType;
  color?: string;
  width?: number;
  isDashed?: boolean;
  initialTime?: number;
  offset?: Point;
  start?: Point;
  end?: Point;
  pos?: Point;
  points?: Point[];
  spots?: SpotlightSpot[];
  isCurved?: boolean;
  control?: Point;
  stickerImage?: string;
  stickerWidth?: number;
  stickerHeight?: number;
  originalData?: {
    start?: Point;
    end?: Point;
    pos?: Point;
    points?: Point[];
    control?: Point;
    spots?: SpotlightSpot[];
  };
  tempData?: {
    start?: Point;
    end?: Point;
    pos?: Point;
    points?: Point[];
    control?: Point;
    spots?: SpotlightSpot[];
  };
  pointKey?: 'start' | 'end' | 'control';
  vertexIdx?: number;
  spotIdx?: number;
  spotHandle?: 'center' | 'rx' | 'ry';
  addingSpotToId?: number;
}
