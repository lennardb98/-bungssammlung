import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload,
  Download,
  HelpCircle,
  Pause,
  FileVideo,
  Cpu,
  MonitorPlay,
  Crosshair,
  Spotlight
} from 'lucide-react';
import {
  DragAction,
  Drawing,
  DrawingType,
  PlaybackSpeed,
  Point,
  SpotlightSpot
} from './video-analysis/types';
import {
  buildSpotFromDrag,
  drawGrabPreviewReticle,
  drawPitchBackdrop,
  drawShape,
  findShapeAtPos,
  findSpotlightHandleAtPos,
  getInitialControlPoint,
  getInterpolatedShape,
  getResolutionScale,
  getSpotlightSpots,
  grabRawVideoCutout,
  isPointNearHandle
} from './video-analysis/canvasHelpers';
import { ToolRail } from './video-analysis/ToolRail';
import { PropertiesBar } from './video-analysis/PropertiesBar';
import { MultiTrackTimeline } from './video-analysis/MultiTrackTimeline';
import { HelpModal } from './video-analysis/HelpModal';

export function VideoAnalysisTab() {
  // Core Media & Timeline States
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(15);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 540
  });

  // Tool & Drawing Style States
  const [tool, setTool] = useState<DrawingType>('select');
  const [color, setColor] = useState<string>('#FACC15');
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [isDashed, setIsDashed] = useState<boolean>(false);
  const [isCurvedArrow, setIsCurvedArrow] = useState<boolean>(false);
  const [globalBezierPath, setGlobalBezierPath] = useState<boolean>(true);
  const [grabWidth, setGrabWidth] = useState<number>(56);
  const [grabHeight, setGrabHeight] = useState<number>(112);

  // Drawings & History
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [history, setHistory] = useState<Drawing[][]>([[]]);
  const [historyStep, setHistoryStep] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [cursorStyle, setCursorStyle] = useState<string>('default');

  // Active Interaction & Text Overlay
  const [currentAction, setCurrentAction] = useState<DragAction | null>(null);
  const [addSpotlightSpotMode, setAddSpotlightSpotMode] = useState<boolean>(false);
  const [textInput, setTextInput] = useState<{
    domX: number;
    domY: number;
    canvasPos: Point;
    value: string;
    editingId?: number;
  } | null>(null);

  // Export, Status, Help & Computer Vision Tracking
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [isTrackingCV, setIsTrackingCV] = useState<boolean>(false);
  const [cvFrameProgress, setCvFrameProgress] = useState<number>(0);
  const [cvTotalFrames, setCvTotalFrames] = useState<number>(0);
  const [trackingPromptActive, setTrackingPromptActive] = useState<boolean>(false);

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const animationFrameRef = useRef<number | null>(null);
  const imageCacheRef = useRef<Record<string, HTMLImageElement>>({});
  const hoverPosRef = useRef<Point | null>(null);
  const lastUiSyncRef = useRef<number>(0);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentTimeRef = useRef<number>(0);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors on unmount
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setAddSpotlightSpotMode(false);
    } else {
      const sel = drawings.find((d) => d.id === selectedId);
      if (!sel || sel.type !== 'spotlight') {
        setAddSpotlightSpotMode(false);
      }
    }
  }, [selectedId, drawings]);

  const showStatus = useCallback((msg: string) => {
    setStatusMsg(msg);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setStatusMsg(''), 3000);
  }, []);

  const pushToHistory = useCallback(
    (nextDrawings: Drawing[]) => {
      const nextH = history.slice(0, historyStep + 1);
      setHistory([...nextH, nextDrawings]);
      setHistoryStep(nextH.length);
    },
    [history, historyStep]
  );

  // Safe video controls
  const safePlayVideo = useCallback(async () => {
    const video = videoRef.current;
    if (video && video.paused) {
      try {
        video.playbackRate = playbackSpeed;
        await video.play();
        setIsPlaying(true);
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Video Playback Error:', err);
        }
      }
    }
  }, [playbackSpeed]);

  const safePauseVideo = useCallback(() => {
    const video = videoRef.current;
    if (video && !video.paused) {
      video.pause();
    }
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (!videoSrc) return;
    if (isPlaying) {
      safePauseVideo();
    } else {
      safePlayVideo();
    }
  }, [videoSrc, isPlaying, safePauseVideo, safePlayVideo]);

  const seekToTime = useCallback(
    (targetTime: number) => {
      const maxDur = duration > 0 ? duration : 15;
      const clamped = Math.max(0, Math.min(maxDur, targetTime));
      if (videoRef.current) {
        videoRef.current.currentTime = clamped;
      }
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
    },
    [duration]
  );

  const stepFrame = useCallback(
    (deltaFrames: number) => {
      if (isPlaying) safePauseVideo();
      const frameStep = 1 / 30;
      const baseTime = videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;
      seekToTime(baseTime + deltaFrames * frameStep);
    },
    [isPlaying, safePauseVideo, seekToTime]
  );

  const handleChangeSpeed = (speed: PlaybackSpeed) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    showStatus(`Geschwindigkeit: ${speed}×`);
  };

  // File drop & upload
  const loadVideoFile = (file: File) => {
    if (!file.type.startsWith('video/')) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setVideoSrc(url);
    setDrawings([]);
    setHistory([[]]);
    setHistoryStep(0);
    setSelectedId(null);
    setAddSpotlightSpotMode(false);
    setIsPlaying(false);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setTool('select');
    showStatus('Video geladen.');
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) loadVideoFile(file);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) loadVideoFile(file);
    event.target.value = '';
  };

  const onLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    const vw = video.videoWidth || 960;
    const vh = video.videoHeight || 540;
    setCanvasSize({ width: vw, height: vh });
    setDuration(video.duration || 15);
    video.playbackRate = playbackSpeed;
    const scale = getResolutionScale(vw);
    setGrabWidth(Math.round(48 * scale));
    setGrabHeight(Math.round(96 * scale));
  };

  // Undo & Redo
  const handleUndo = useCallback(() => {
    if (historyStep > 0) {
      const targetStep = historyStep - 1;
      setHistoryStep(targetStep);
      setDrawings(history[targetStep]);
      setSelectedId(null);
      showStatus('Rückgängig gemacht.');
    }
  }, [historyStep, history, showStatus]);

  const handleRedo = useCallback(() => {
    if (historyStep < history.length - 1) {
      const targetStep = historyStep + 1;
      setHistoryStep(targetStep);
      setDrawings(history[targetStep]);
      setSelectedId(null);
      showStatus('Wiederholt.');
    }
  }, [historyStep, history, showStatus]);

  // Computer Vision Auto-Tracking
  const runCVTracking = async (drawingId: number, clickX: number, clickY: number) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !videoSrc) {
      showStatus('Auto-Tracking benötigt ein geladenes Video.');
      setTrackingPromptActive(false);
      return;
    }

    if (isPlaying) safePauseVideo();
    setIsTrackingCV(true);
    setCvFrameProgress(0);

    const targetDrawing = drawings.find((d) => d.id === drawingId);
    if (!targetDrawing) {
      setIsTrackingCV(false);
      setTrackingPromptActive(false);
      return;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = canvas.width;
    offscreen.height = canvas.height;
    const offscreenCtx = offscreen.getContext('2d');
    if (!offscreenCtx) {
      setIsTrackingCV(false);
      setTrackingPromptActive(false);
      return;
    }

    const scale = getResolutionScale(canvas.width);
    const initialTime = video.currentTime;

    // Identify nearest spot when tracking a spotlight
    let trackedSpotIdx = 0;
    let baseSpots: SpotlightSpot[] = [];
    if (targetDrawing.type === 'spotlight') {
      const interp = getInterpolatedShape(targetDrawing, initialTime, globalBezierPath) || targetDrawing;
      baseSpots = getSpotlightSpots(interp).map((s) => ({ ...s }));
      let minDist = Infinity;
      baseSpots.forEach((sp, idx) => {
        const d = Math.hypot(sp.cx - clickX, sp.cy - clickY);
        if (d < minDist) {
          minDist = d;
          trackedSpotIdx = idx;
        }
      });
    }

    const origRx =
      targetDrawing.type === 'grab'
        ? (targetDrawing.stickerWidth || grabWidth) / 2
        : targetDrawing.start && targetDrawing.end
        ? Math.abs(targetDrawing.end.x - targetDrawing.start.x) / 2
        : 30 * scale;
    const origRy =
      targetDrawing.type === 'grab'
        ? (targetDrawing.stickerHeight || grabHeight) / 2
        : targetDrawing.start && targetDrawing.end
        ? Math.abs(targetDrawing.end.y - targetDrawing.start.y) / 2
        : 30 * scale;

    const dispX =
      targetDrawing.type === 'grab' && targetDrawing.start && targetDrawing.end
        ? targetDrawing.end.x - targetDrawing.start.x
        : 0;
    const dispY =
      targetDrawing.type === 'grab' && targetDrawing.start && targetDrawing.end
        ? targetDrawing.end.y - targetDrawing.start.y
        : 0;

    let targetR = 250;
    let targetG = 204;
    let targetB = 21;
    try {
      offscreenCtx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const pixelData = offscreenCtx.getImageData(
        Math.max(0, Math.min(canvas.width - 1, Math.round(clickX))),
        Math.max(0, Math.min(canvas.height - 1, Math.round(clickY))),
        1,
        1
      ).data;
      targetR = pixelData[0];
      targetG = pixelData[1];
      targetB = pixelData[2];
    } catch (e) {
      console.warn('Farbsignatur konnte nicht direkt gelesen werden', e);
    }

    const totalFrames = 25;
    setCvTotalFrames(totalFrames);
    const trackStep = 0.12;
    let currentPos: Point = { x: clickX, y: clickY };

    const trackingKeyframes: { time: number; data: any }[] = [];

    const buildFrameData = (pos: Point) => {
      if (targetDrawing.type === 'spotlight') {
        const nextSpots = baseSpots.map((sp, idx) =>
          idx === trackedSpotIdx ? { ...sp, cx: pos.x, cy: pos.y } : { ...sp }
        );
        return { spots: nextSpots };
      }
      if (targetDrawing.type === 'grab') {
        return {
          start: { x: pos.x, y: pos.y },
          end: { x: pos.x + dispX, y: pos.y + dispY },
          stickerWidth: targetDrawing.stickerWidth || grabWidth,
          stickerHeight: targetDrawing.stickerHeight || grabHeight
        };
      }
      if (targetDrawing.type === 'circle') {
        return {
          start: { x: pos.x - origRx, y: pos.y - origRy },
          end: { x: pos.x + origRx, y: pos.y + origRy }
        };
      }
      return {
        start: { ...(targetDrawing.start || pos) },
        end: { ...pos },
        control: targetDrawing.isCurved
          ? getInitialControlPoint(targetDrawing.start || pos, pos, scale)
          : undefined
      };
    };

    trackingKeyframes.push({ time: initialTime, data: buildFrameData(currentPos) });

    const win = Math.round(64 * scale);
    const stepPx = Math.max(2, Math.round(2 * scale));

    for (let f = 1; f < totalFrames; f++) {
      setCvFrameProgress(f);
      const nextTime = initialTime + f * trackStep;
      if (nextTime > duration) break;

      video.currentTime = nextTime;
      await new Promise<void>((resolve) => {
        const handleSeeked = () => {
          video.removeEventListener('seeked', handleSeeked);
          resolve();
        };
        video.addEventListener('seeked', handleSeeked);
        setTimeout(handleSeeked, 140);
      });

      offscreenCtx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const startX = Math.max(0, Math.min(canvas.width - win, Math.round(currentPos.x - win / 2)));
      const startY = Math.max(0, Math.min(canvas.height - win, Math.round(currentPos.y - win / 2)));

      try {
        const imgData = offscreenCtx.getImageData(startX, startY, win, win);
        const data = imgData.data;

        let bestX = currentPos.x;
        let bestY = currentPos.y;
        let minCost = Infinity;

        for (let y = 0; y < win; y += stepPx) {
          for (let x = 0; x < win; x += stepPx) {
            const idx = (y * win + x) * 4;
            const colorDist = Math.hypot(
              data[idx] - targetR,
              data[idx + 1] - targetG,
              data[idx + 2] - targetB
            );
            const canvasX = startX + x;
            const canvasY = startY + y;
            const spatialDist = Math.hypot(canvasX - currentPos.x, canvasY - currentPos.y);
            const cost = colorDist + (spatialDist / scale) * 0.65;

            if (cost < minCost) {
              minCost = cost;
              bestX = canvasX;
              bestY = canvasY;
            }
          }
        }

        const damp = 0.55;
        currentPos = {
          x: currentPos.x * (1 - damp) + bestX * damp,
          y: currentPos.y * (1 - damp) + bestY * damp
        };
      } catch (e) {
        console.warn('Frame-Analyse eingeschränkt', e);
      }

      trackingKeyframes.push({ time: nextTime, data: buildFrameData(currentPos) });
    }

    setDrawings((prev) => {
      const updated = prev.map((d) => {
        if (d.id !== drawingId) return d;
        const preserved = (d.keyframes || []).filter((k) => k.time < initialTime);
        return {
          ...d,
          endTime: Math.max(d.endTime, trackingKeyframes[trackingKeyframes.length - 1].time + 0.5),
          keyframes: [...preserved, ...trackingKeyframes]
        };
      });
      pushToHistory(updated);
      return updated;
    });

    setIsTrackingCV(false);
    setTrackingPromptActive(false);
    seekToTime(initialTime);
    showStatus(`Auto-Tracking abgeschlossen (${trackingKeyframes.length} Keyframes).`);
  };

  // Decoupled 60fps Render Loop with unified multi-player Spotlight Scrim
  const renderLoop = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const time = videoSrc && video ? video.currentTime : currentTimeRef.current;

    if (videoSrc && video && !video.paused) {
      currentTimeRef.current = time;
      const now = performance.now();
      if (now - lastUiSyncRef.current > 60) {
        lastUiSyncRef.current = now;
        setCurrentTime(time);
      }
    }

    if (videoSrc && video && video.readyState >= 2) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    } else {
      drawPitchBackdrop(ctx, canvas.width, canvas.height);
    }

    const scale = getResolutionScale(canvas.width);
    const showHandles = tool === 'select' || tool === 'cursor';

    const resolvedShapes: Array<{ drawing: Drawing; shape: Drawing }> = [];
    drawings.forEach((drawing) => {
      if (drawing.hidden) return;
      if (drawing.type === 'pen') {
        if (time >= drawing.startTime && time <= drawing.endTime) {
          resolvedShapes.push({ drawing, shape: drawing });
        }
        return;
      }

      const isEditing =
        currentAction &&
        currentAction.drawingId === drawing.id &&
        (currentAction.mode === 'moving' || currentAction.mode === 'editing');

      const baseShape = isEditing
        ? { ...drawing, ...currentAction.tempData }
        : getInterpolatedShape(drawing, time, globalBezierPath);

      if (baseShape) {
        resolvedShapes.push({ drawing, shape: baseShape });
      }
    });

    // Draw Spotlights first, then other tactical elements on top
    resolvedShapes
      .filter(({ shape }) => shape.type === 'spotlight')
      .forEach(({ drawing, shape }) => {
        drawShape(ctx, shape, {
          isSelected: drawing.id === selectedId,
          isHovered: drawing.id === hoveredId,
          showHandles,
          scale,
          imageCache: imageCacheRef.current
        });
      });

    resolvedShapes
      .filter(({ shape }) => shape.type !== 'spotlight')
      .forEach(({ drawing, shape }) => {
        drawShape(ctx, shape, {
          isSelected: drawing.id === selectedId,
          isHovered: drawing.id === hoveredId,
          showHandles,
          scale,
          imageCache: imageCacheRef.current
        });
      });

    if (currentAction && currentAction.mode === 'drawing') {
      drawShape(ctx, currentAction, {
        isSelected: false,
        isHovered: false,
        showHandles: false,
        scale,
        imageCache: imageCacheRef.current
      });
    }

    if (tool === 'grab' && !currentAction && hoverPosRef.current && !trackingPromptActive) {
      drawGrabPreviewReticle(ctx, hoverPosRef.current, grabWidth, grabHeight, scale);
    }

    animationFrameRef.current = requestAnimationFrame(renderLoop);
  }, [
    drawings,
    currentAction,
    selectedId,
    hoveredId,
    videoSrc,
    tool,
    globalBezierPath,
    grabWidth,
    grabHeight,
    trackingPromptActive
  ]);

  useEffect(() => {
    animationFrameRef.current = requestAnimationFrame(renderLoop);
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [renderLoop]);

  useEffect(() => {
    if (!selectedId) return;
    const d = drawings.find((item) => item.id === selectedId);
    if (d && d.type === 'grab') {
      if (d.stickerWidth) setGrabWidth(d.stickerWidth);
      if (d.stickerHeight) setGrabHeight(d.stickerHeight);
    }
  }, [selectedId, drawings]);

  // Scoped keyboard shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (showHelp) return;
      if (document.querySelector('[role="dialog"]')) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.tagName === 'SELECT' ||
        activeEl?.isContentEditable
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          togglePlay();
          break;
        case 'arrowleft':
          e.preventDefault();
          stepFrame(-1);
          break;
        case 'arrowright':
          e.preventDefault();
          stepFrame(1);
          break;
        case 'c':
        case 'v':
          setTool('select');
          setAddSpotlightSpotMode(false);
          showStatus('Auswahl-Werkzeug aktiviert');
          break;
        case 'p':
          setTool('pen');
          setSelectedId(null);
          setAddSpotlightSpotMode(false);
          showStatus('Stift aktiviert');
          break;
        case 'a':
          setTool('arrow');
          setSelectedId(null);
          setAddSpotlightSpotMode(false);
          showStatus('Pfeil aktiviert');
          break;
        case 'k':
          setTool('circle');
          setSelectedId(null);
          setAddSpotlightSpotMode(false);
          showStatus('Kreis aktiviert');
          break;
        case 'z':
          setTool('rect');
          setSelectedId(null);
          setAddSpotlightSpotMode(false);
          showStatus('Zone aktiviert');
          break;
        case 's':
          setTool('spotlight');
          setSelectedId(null);
          setAddSpotlightSpotMode(false);
          showStatus('Spotlight aktiviert');
          break;
        case 't':
          setTool('text');
          setSelectedId(null);
          setAddSpotlightSpotMode(false);
          showStatus('Text-Notiz aktiviert');
          break;
        case 'g':
          setTool('grab');
          setSelectedId(null);
          setAddSpotlightSpotMode(false);
          showStatus('Spieler greifen aktiviert');
          break;
        case 'e':
          setTool('eraser');
          setSelectedId(null);
          setAddSpotlightSpotMode(false);
          showStatus('Radierer aktiviert');
          break;
        case 'delete':
        case 'backspace':
          if (selectedId) {
            const nextDrawings = drawings.filter((d) => d.id !== selectedId);
            setDrawings(nextDrawings);
            pushToHistory(nextDrawings);
            setSelectedId(null);
            showStatus('Element gelöscht');
          }
          break;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [showHelp, togglePlay, stepFrame, selectedId, drawings, pushToHistory, showStatus]);

  // Coordinate helpers
  const getMousePos = (e: React.MouseEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const getContainerDomPosForCanvasPoint = (canvasPos: Point) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return { x: 40, y: 40 };
    const cRect = canvas.getBoundingClientRect();
    const pRect = container.getBoundingClientRect();
    const relLeft = cRect.left - pRect.left;
    const relTop = cRect.top - pRect.top;
    return {
      x: Math.max(12, Math.min(pRect.width - 200, relLeft + (canvasPos.x / canvas.width) * cRect.width)),
      y: Math.max(12, Math.min(pRect.height - 56, relTop + (canvasPos.y / canvas.height) * cRect.height))
    };
  };

  const selectedDrawing = selectedId ? drawings.find((d) => d.id === selectedId) || null : null;

  // Canvas Pointer Events
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getMousePos(e);
    const time = videoSrc && videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;
    const scale = getResolutionScale(canvasSize.width);
    const handleHitRadius = 18 * scale;

    if (trackingPromptActive && selectedId) {
      runCVTracking(selectedId, pos.x, pos.y);
      return;
    }

    // Add extra player spot into currently selected Spotlight
    if (addSpotlightSpotMode && selectedDrawing && selectedDrawing.type === 'spotlight') {
      if (isPlaying) safePauseVideo();
      const initialSpot = buildSpotFromDrag(pos, pos, scale);
      setCurrentAction({
        mode: 'drawing',
        type: 'spotlight',
        addingSpotToId: selectedDrawing.id,
        color: selectedDrawing.color,
        width: selectedDrawing.width,
        isDashed: selectedDrawing.isDashed,
        start: pos,
        end: pos,
        spots: [initialSpot]
      });
      return;
    }

    if (tool === 'eraser') {
      const hit = findShapeAtPos(drawings, pos, time, canvasSize.width, globalBezierPath);
      if (hit) {
        const nextDrawings = drawings.filter((d) => d.id !== hit.id);
        setDrawings(nextDrawings);
        pushToHistory(nextDrawings);
        if (selectedId === hit.id) setSelectedId(null);
        showStatus('Element gelöscht.');
      }
      return;
    }

    if (tool === 'select' || tool === 'cursor') {
      const hit = findShapeAtPos(drawings, pos, time, canvasSize.width, globalBezierPath);
      if (hit) {
        setSelectedId(hit.id);
        const currentS = getInterpolatedShape(hit, time, globalBezierPath);
        if (!currentS) return;

        if (hit.type === 'spotlight') {
          const spotHit = findSpotlightHandleAtPos(currentS, pos, canvasSize.width);
          const currentSpots = getSpotlightSpots(currentS).map((s) => ({ ...s }));
          if (spotHit) {
            setCurrentAction({
              mode: 'editing',
              drawingId: hit.id,
              spotIdx: spotHit.spotIdx,
              spotHandle: spotHit.handle,
              tempData: { spots: currentSpots }
            });
            return;
          }
          setCurrentAction({
            mode: 'moving',
            drawingId: hit.id,
            offset: pos,
            originalData: { spots: currentSpots },
            tempData: { spots: currentSpots }
          });
          return;
        }

        if (hit.type === 'arrow' || hit.type === 'circle' || hit.type === 'grab') {
          if (
            hit.isCurved &&
            currentS.control &&
            Math.hypot(currentS.control.x - pos.x, currentS.control.y - pos.y) < handleHitRadius
          ) {
            setCurrentAction({
              mode: 'editing',
              drawingId: hit.id,
              pointKey: 'control',
              tempData: {
                start: currentS.start,
                end: currentS.end,
                control: currentS.control
              }
            });
            return;
          }
          if (
            currentS.start &&
            Math.hypot(currentS.start.x - pos.x, currentS.start.y - pos.y) < handleHitRadius
          ) {
            setCurrentAction({
              mode: 'editing',
              drawingId: hit.id,
              pointKey: 'start',
              tempData: {
                start: currentS.start,
                end: currentS.end,
                control: currentS.control
              }
            });
            return;
          }
          if (
            currentS.end &&
            Math.hypot(currentS.end.x - pos.x, currentS.end.y - pos.y) < handleHitRadius
          ) {
            setCurrentAction({
              mode: 'editing',
              drawingId: hit.id,
              pointKey: 'end',
              tempData: {
                start: currentS.start,
                end: currentS.end,
                control: currentS.control
              }
            });
            return;
          }
        }

        if (hit.type === 'rect') {
          const pList = currentS.points || [
            currentS.start!,
            { x: currentS.end!.x, y: currentS.start!.y },
            currentS.end!,
            { x: currentS.start!.x, y: currentS.end!.y }
          ];
          const vertexIdx = pList.findIndex(
            (p) => Math.hypot(p.x - pos.x, p.y - pos.y) < handleHitRadius
          );
          if (vertexIdx !== -1) {
            setCurrentAction({
              mode: 'editing',
              drawingId: hit.id,
              vertexIdx,
              tempData: { points: [...pList] }
            });
            return;
          }
        }

        const baseObj =
          hit.type === 'text'
            ? { pos: currentS.pos }
            : hit.type === 'rect'
            ? {
                points: currentS.points || [
                  currentS.start!,
                  { x: currentS.end!.x, y: currentS.start!.y },
                  currentS.end!,
                  { x: currentS.start!.x, y: currentS.end!.y }
                ]
              }
            : {
                start: currentS.start,
                end: currentS.end,
                control: currentS.control
              };

        setCurrentAction({
          mode: 'moving',
          drawingId: hit.id,
          offset: pos,
          originalData: baseObj,
          tempData: baseObj
        });
      } else {
        setSelectedId(null);
      }
      return;
    }

    if (tool === 'text') {
      if (isPlaying) safePauseVideo();
      const dom = getContainerDomPosForCanvasPoint(pos);
      setTextInput({
        domX: dom.x,
        domY: dom.y,
        canvasPos: pos,
        value: ''
      });
      return;
    }

    if (isPlaying) safePauseVideo();

    const newId = Date.now();
    const cleanAction: DragAction = {
      mode: 'drawing',
      id: newId,
      type: tool,
      color,
      width: strokeWidth,
      isDashed,
      initialTime: time
    };

    if (tool === 'grab') {
      const imgUrl = grabRawVideoCutout(
        pos,
        grabWidth,
        grabHeight,
        canvasSize,
        videoRef.current,
        Boolean(videoSrc)
      );
      if (imgUrl) {
        setCurrentAction({
          ...cleanAction,
          start: pos,
          end: pos,
          stickerImage: imgUrl,
          stickerWidth: grabWidth,
          stickerHeight: grabHeight
        });
      } else {
        showStatus('Spieler konnte nicht freigestellt werden.');
      }
      return;
    }

    if (tool === 'pen') {
      setCurrentAction({
        ...cleanAction,
        points: [pos]
      });
    } else if (tool === 'spotlight') {
      setCurrentAction({
        ...cleanAction,
        start: pos,
        end: pos,
        spots: [buildSpotFromDrag(pos, pos, scale)]
      });
    } else {
      setCurrentAction({
        ...cleanAction,
        start: pos,
        end: pos
      });
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getMousePos(e);
    const time = videoSrc && videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;
    const hit = findShapeAtPos(drawings, pos, time, canvasSize.width, globalBezierPath);
    if (hit && hit.type === 'text') {
      const currentS = getInterpolatedShape(hit, time, globalBezierPath);
      const anchor = currentS?.pos || pos;
      const dom = getContainerDomPosForCanvasPoint(anchor);
      setTextInput({
        domX: dom.x,
        domY: dom.y,
        canvasPos: anchor,
        value: hit.text || '',
        editingId: hit.id
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getMousePos(e);
    hoverPosRef.current = pos;

    if (!currentAction) {
      const time = videoSrc && videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;
      if (trackingPromptActive || addSpotlightSpotMode) {
        setCursorStyle('crosshair');
        return;
      }
      if (tool === 'select' || tool === 'cursor') {
        const hit = findShapeAtPos(drawings, pos, time, canvasSize.width, globalBezierPath);
        setHoveredId(hit ? hit.id : null);
        if (hit) {
          const currentS = getInterpolatedShape(hit, time, globalBezierPath);
          if (currentS && isPointNearHandle(currentS, pos, canvasSize.width)) {
            setCursorStyle('pointer');
          } else {
            setCursorStyle('grab');
          }
        } else {
          setCursorStyle('default');
        }
      } else if (tool === 'grab') {
        setHoveredId(null);
        setCursorStyle('crosshair');
      } else if (tool === 'text') {
        setHoveredId(null);
        setCursorStyle('text');
      } else {
        setHoveredId(null);
        setCursorStyle('crosshair');
      }
      return;
    }

    const scale = getResolutionScale(canvasSize.width);

    if (currentAction.mode === 'moving' && currentAction.offset && currentAction.originalData) {
      setCursorStyle('grabbing');
      const dx = pos.x - currentAction.offset.x;
      const dy = pos.y - currentAction.offset.y;

      let nextTemp: DragAction['tempData'];
      if (currentAction.originalData.spots) {
        nextTemp = {
          spots: currentAction.originalData.spots.map((sp) => ({
            ...sp,
            cx: sp.cx + dx,
            cy: sp.cy + dy
          }))
        };
      } else if (currentAction.originalData.pos) {
        nextTemp = {
          pos: {
            x: currentAction.originalData.pos.x + dx,
            y: currentAction.originalData.pos.y + dy
          }
        };
      } else if (currentAction.originalData.points) {
        nextTemp = {
          points: currentAction.originalData.points.map((p: Point) => ({
            x: p.x + dx,
            y: p.y + dy
          }))
        };
      } else if (currentAction.originalData.start && currentAction.originalData.end) {
        nextTemp = {
          start: {
            x: currentAction.originalData.start.x + dx,
            y: currentAction.originalData.start.y + dy
          },
          end: {
            x: currentAction.originalData.end.x + dx,
            y: currentAction.originalData.end.y + dy
          },
          ...(currentAction.originalData.control
            ? {
                control: {
                  x: currentAction.originalData.control.x + dx,
                  y: currentAction.originalData.control.y + dy
                }
              }
            : {})
        };
      }
      setCurrentAction({ ...currentAction, tempData: nextTemp });
    } else if (currentAction.mode === 'editing' && currentAction.tempData) {
      if (
        currentAction.spotIdx !== undefined &&
        currentAction.spotHandle &&
        currentAction.tempData.spots
      ) {
        const nextSpots = currentAction.tempData.spots.map((sp) => ({ ...sp }));
        const target = nextSpots[currentAction.spotIdx];
        if (target) {
          if (currentAction.spotHandle === 'center') {
            target.cx = pos.x;
            target.cy = pos.y;
          } else if (currentAction.spotHandle === 'rx') {
            target.rx = Math.max(14 * scale, Math.abs(pos.x - target.cx));
          } else if (currentAction.spotHandle === 'ry') {
            target.ry = Math.max(14 * scale, Math.abs(pos.y - target.cy));
          }
          setCurrentAction({ ...currentAction, tempData: { spots: nextSpots } });
        }
      } else if (currentAction.vertexIdx !== undefined && currentAction.tempData.points) {
        const newPoints = [...currentAction.tempData.points];
        newPoints[currentAction.vertexIdx] = pos;
        setCurrentAction({ ...currentAction, tempData: { points: newPoints } });
      } else if (currentAction.pointKey) {
        const newTemp = { ...currentAction.tempData, [currentAction.pointKey]: pos };
        setCurrentAction({ ...currentAction, tempData: newTemp });
      }
    } else if (tool === 'pen' && !currentAction.addingSpotToId) {
      setCurrentAction({
        ...currentAction,
        points: [...(currentAction.points || []), pos]
      });
    } else if (currentAction.type === 'spotlight' && currentAction.start) {
      setCurrentAction({
        ...currentAction,
        end: pos,
        spots: [buildSpotFromDrag(currentAction.start, pos, scale)]
      });
    } else if (currentAction.start) {
      if (tool === 'arrow' && isCurvedArrow) {
        const ctrl = getInitialControlPoint(currentAction.start, pos, scale);
        setCurrentAction({
          ...currentAction,
          end: pos,
          isCurved: true,
          control: ctrl
        });
      } else {
        setCurrentAction({ ...currentAction, end: pos });
      }
    }
  };

  const handleMouseUp = () => {
    const time = videoSrc && videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;
    if (!currentAction) return;

    if (currentAction.mode === 'drawing' && currentAction.addingSpotToId && currentAction.spots?.[0]) {
      const newSpot = currentAction.spots[0];
      const nextDrawings = drawings.map((d) => {
        if (d.id !== currentAction.addingSpotToId) return d;
        const baseSpots = [...getSpotlightSpots(d), newSpot];
        const nextKeyframes = (d.keyframes || []).map((kf) => ({
          ...kf,
          data: {
            ...kf.data,
            spots: [...getSpotlightSpots(kf.data), { ...newSpot }]
          }
        }));
        return {
          ...d,
          spots: baseSpots,
          keyframes:
            nextKeyframes.length > 0
              ? nextKeyframes
              : [{ time, data: { spots: baseSpots } }]
        };
      });
      setDrawings(nextDrawings);
      pushToHistory(nextDrawings);
      setCurrentAction(null);
      showStatus('Weiterer Spieler zum Spotlight hinzugefügt.');
      return;
    }

    if (currentAction.mode === 'moving' || currentAction.mode === 'editing') {
      const nextDrawings = drawings.map((d) => {
        if (d.id !== currentAction.drawingId) return d;
        const nextKeyframes = (d.keyframes || []).filter((k) => Math.abs(k.time - time) > 0.05);
        const kfData = {
          ...(currentAction.tempData || {}),
          ...(d.type === 'grab'
            ? {
                stickerWidth: d.stickerWidth || grabWidth,
                stickerHeight: d.stickerHeight || grabHeight
              }
            : {})
        };
        nextKeyframes.push({ time, data: kfData });
        return {
          ...d,
          ...(currentAction.tempData || {}),
          keyframes: nextKeyframes
        };
      });
      setDrawings(nextDrawings);
      pushToHistory(nextDrawings);
      setCursorStyle('grab');
    } else if (currentAction.mode === 'drawing') {
      const scale = getResolutionScale(canvasSize.width);
      if (
        currentAction.type !== 'pen' &&
        currentAction.type !== 'grab' &&
        currentAction.type !== 'spotlight' &&
        currentAction.start &&
        currentAction.end &&
        Math.hypot(
          currentAction.end.x - currentAction.start.x,
          currentAction.end.y - currentAction.start.y
        ) <
          6 * scale
      ) {
        setCurrentAction(null);
        return;
      }

      const finalControl =
        currentAction.type === 'arrow' && isCurvedArrow && currentAction.start && currentAction.end
          ? getInitialControlPoint(currentAction.start, currentAction.end, scale)
          : undefined;

      const maxDur = duration > 0 ? duration : 15;
      const spotlightSpots =
        currentAction.type === 'spotlight'
          ? currentAction.spots ||
            (currentAction.start
              ? [buildSpotFromDrag(currentAction.start, currentAction.end || currentAction.start, scale)]
              : [])
          : undefined;

      const newDrawing: Drawing = {
        id: currentAction.id || Date.now(),
        type: currentAction.type || tool,
        color: currentAction.color || color,
        width: currentAction.width || strokeWidth,
        isDashed: Boolean(currentAction.isDashed),
        start: currentAction.start,
        end: currentAction.end,
        points: currentAction.points,
        spots: spotlightSpots,
        isCurved: currentAction.type === 'arrow' && isCurvedArrow ? true : undefined,
        control: finalControl,
        stickerImage: currentAction.stickerImage,
        stickerWidth: currentAction.stickerWidth,
        stickerHeight: currentAction.stickerHeight,
        startTime: time,
        endTime: maxDur,
        keyframes:
          currentAction.type !== 'pen'
            ? [
                {
                  time: currentAction.initialTime ?? time,
                  data:
                    currentAction.type === 'spotlight'
                      ? { spots: spotlightSpots }
                      : {
                          start: currentAction.start,
                          end: currentAction.end,
                          control: finalControl,
                          stickerWidth: currentAction.stickerWidth,
                          stickerHeight: currentAction.stickerHeight
                        }
                }
              ]
            : []
      };

      const nextDrawings = [...drawings, newDrawing];
      setDrawings(nextDrawings);
      pushToHistory(nextDrawings);
      setSelectedId(newDrawing.id);

      if (newDrawing.type === 'grab') {
        setTool('select');
      }
    }

    setCurrentAction(null);
  };

  // Inline Text Commit
  const commitTextInput = () => {
    if (!textInput) return;
    const trimmed = textInput.value.trim();
    if (trimmed === '') {
      setTextInput(null);
      return;
    }

    const time = videoSrc && videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;

    if (textInput.editingId) {
      const nextDrawings = drawings.map((d) =>
        d.id === textInput.editingId ? { ...d, text: trimmed } : d
      );
      setDrawings(nextDrawings);
      pushToHistory(nextDrawings);
      setTextInput(null);
      showStatus('Text aktualisiert.');
      return;
    }

    const newTextId = Date.now();
    const maxDur = duration > 0 ? duration : 15;
    const nextDrawings: Drawing[] = [
      ...drawings,
      {
        id: newTextId,
        type: 'text',
        text: trimmed,
        color,
        width: strokeWidth,
        isDashed: false,
        pos: textInput.canvasPos,
        startTime: time,
        endTime: maxDur,
        keyframes: [{ time, data: { pos: textInput.canvasPos } }]
      }
    ];
    setDrawings(nextDrawings);
    pushToHistory(nextDrawings);
    setSelectedId(newTextId);
    setTextInput(null);
    setTool('select');
  };

  const handleTextKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commitTextInput();
    } else if (e.key === 'Escape') {
      setTextInput(null);
    }
  };

  // Direct Property Editing Handlers
  const handleChangeColor = (newColor: string) => {
    setColor(newColor);
    if (selectedId) {
      const next = drawings.map((d) => (d.id === selectedId ? { ...d, color: newColor } : d));
      setDrawings(next);
      pushToHistory(next);
    }
  };

  const handleChangeWidth = (newWidth: number) => {
    setStrokeWidth(newWidth);
    if (selectedId) {
      const next = drawings.map((d) => (d.id === selectedId ? { ...d, width: newWidth } : d));
      setDrawings(next);
      pushToHistory(next);
    }
  };

  const handleToggleDashed = () => {
    if (selectedDrawing) {
      const next = drawings.map((d) =>
        d.id === selectedDrawing.id ? { ...d, isDashed: !d.isDashed } : d
      );
      setDrawings(next);
      pushToHistory(next);
    } else {
      setIsDashed((prev) => !prev);
    }
  };

  const handleToggleCurvedArrow = () => {
    if (selectedDrawing && selectedDrawing.type === 'arrow') {
      const scale = getResolutionScale(canvasSize.width);
      const next = drawings.map((d) => {
        if (d.id !== selectedDrawing.id) return d;
        const willBeCurved = !d.isCurved;
        const ctrl =
          willBeCurved && d.start && d.end
            ? d.control || getInitialControlPoint(d.start, d.end, scale)
            : undefined;
        return {
          ...d,
          isCurved: willBeCurved,
          control: ctrl,
          keyframes: (d.keyframes || []).map((kf) => ({
            ...kf,
            data: {
              ...kf.data,
              control:
                willBeCurved && kf.data.start && kf.data.end
                  ? kf.data.control || getInitialControlPoint(kf.data.start, kf.data.end, scale)
                  : undefined
            }
          }))
        };
      });
      setDrawings(next);
      pushToHistory(next);
    } else {
      setIsCurvedArrow((prev) => !prev);
    }
  };

  const handleChangeGrabSize = (newW: number, newH: number) => {
    setGrabWidth(newW);
    setGrabHeight(newH);
    if (selectedDrawing && selectedDrawing.type === 'grab') {
      const next = drawings.map((d) => {
        if (d.id !== selectedDrawing.id) return d;
        const anchor = d.start || d.keyframes?.[0]?.data?.start;
        const newImg = anchor
          ? grabRawVideoCutout(
              anchor,
              newW,
              newH,
              canvasSize,
              videoRef.current,
              Boolean(videoSrc)
            )
          : d.stickerImage;
        return {
          ...d,
          stickerWidth: newW,
          stickerHeight: newH,
          stickerImage: newImg || d.stickerImage,
          keyframes: (d.keyframes || []).map((kf) => ({
            ...kf,
            data: { ...kf.data, stickerWidth: newW, stickerHeight: newH }
          }))
        };
      });
      setDrawings(next);
    }
  };

  const handleRemoveLastSpotlightSpot = () => {
    if (!selectedDrawing || selectedDrawing.type !== 'spotlight') return;
    const spots = getSpotlightSpots(selectedDrawing);
    if (spots.length <= 1) return;
    const next = drawings.map((d) => {
      if (d.id !== selectedDrawing.id) return d;
      const trimmed = getSpotlightSpots(d).slice(0, -1);
      return {
        ...d,
        spots: trimmed,
        keyframes: (d.keyframes || []).map((kf) => {
          const kfSpots = getSpotlightSpots(kf.data);
          return {
            ...kf,
            data: {
              ...kf.data,
              spots: kfSpots.length > 1 ? kfSpots.slice(0, -1) : kfSpots
            }
          };
        })
      };
    });
    setDrawings(next);
    pushToHistory(next);
    showStatus('Letzter Spieler-Spot entfernt.');
  };

  const handleAddKeyframe = () => {
    if (!selectedDrawing) return;
    const time = videoSrc && videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;
    const snapshot = getInterpolatedShape(selectedDrawing, time, globalBezierPath);
    if (!snapshot) return;

    const snapData: any = {};
    if (selectedDrawing.type === 'spotlight') {
      snapData.spots = getSpotlightSpots(snapshot).map((s) => ({ ...s }));
    } else if (selectedDrawing.type === 'text') {
      snapData.pos = snapshot.pos;
    } else if (selectedDrawing.type === 'rect') {
      snapData.points = snapshot.points;
    } else {
      snapData.start = snapshot.start;
      snapData.end = snapshot.end;
      if (selectedDrawing.isCurved) snapData.control = snapshot.control;
      if (selectedDrawing.type === 'grab') {
        snapData.stickerWidth = selectedDrawing.stickerWidth || grabWidth;
        snapData.stickerHeight = selectedDrawing.stickerHeight || grabHeight;
      }
    }

    const next = drawings.map((d) => {
      if (d.id !== selectedDrawing.id) return d;
      const filtered = (d.keyframes || []).filter((k) => Math.abs(k.time - time) > 0.05);
      filtered.push({ time, data: snapData });
      return { ...d, keyframes: filtered };
    });
    setDrawings(next);
    pushToHistory(next);
    showStatus('Keyframe gespeichert.');
  };

  // Timeline Handlers
  const handleUpdateTiming = useCallback(
    (id: number, startTime: number, endTime: number, commitHistory: boolean) => {
      setDrawings((prev) => {
        const next = prev.map((d) => (d.id === id ? { ...d, startTime, endTime } : d));
        if (commitHistory) {
          pushToHistory(next);
        }
        return next;
      });
    },
    [pushToHistory]
  );

  const handleToggleHidden = (id: number) => {
    const next = drawings.map((d) => (d.id === id ? { ...d, hidden: !d.hidden } : d));
    setDrawings(next);
    pushToHistory(next);
  };

  const handleDeleteDrawing = (id: number) => {
    const next = drawings.filter((d) => d.id !== id);
    setDrawings(next);
    pushToHistory(next);
    if (selectedId === id) setSelectedId(null);
    showStatus('Element entfernt.');
  };

  const setInPoint = () => {
    if (!selectedId) return;
    const t = videoSrc && videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;
    const next = drawings.map((d) =>
      d.id === selectedId ? { ...d, startTime: Math.min(t, d.endTime - 0.2) } : d
    );
    setDrawings(next);
    pushToHistory(next);
    showStatus('Startpunkt gesetzt.');
  };

  const setOutPoint = () => {
    if (!selectedId) return;
    const t = videoSrc && videoRef.current ? videoRef.current.currentTime : currentTimeRef.current;
    const next = drawings.map((d) =>
      d.id === selectedId ? { ...d, endTime: Math.max(t, d.startTime + 0.2) } : d
    );
    setDrawings(next);
    pushToHistory(next);
    showStatus('Endpunkt gesetzt.');
  };

  // Export Recording
  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    showStatus('Export gestartet...');

    try {
      const stream = canvas.captureStream
        ? canvas.captureStream(30)
        : (canvas as any).captureStream();

      let mimeType = 'video/webm';
      let fileExtension = 'webm';
      if (MediaRecorder.isTypeSupported('video/mp4')) {
        mimeType = 'video/mp4';
        fileExtension = 'mp4';
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
        mimeType = 'video/webm;codecs=vp9';
        fileExtension = 'webm';
      }

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 3500000
      });

      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `CoachCanvas_Videoanalyse_${Date.now()}.${fileExtension}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showStatus('Video-Export abgeschlossen.');
      };

      mediaRecorder.start();
      setIsRecording(true);
      if (videoSrc && videoRef.current) {
        videoRef.current.currentTime = 0;
        safePlayVideo();
      }
    } catch (err) {
      console.error(err);
      showStatus('Video-Export wird von diesem Browser nicht unterstützt.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      safePauseVideo();
    }
  };

  return (
    <div className="w-full flex flex-col gap-3 select-none">
      {/* Compact CoachCanvas Module Header Strip */}
      <header className="bg-white border border-slate-200/80 rounded-2xl px-4 sm:px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0">
            <MonitorPlay className="w-5 h-5" />
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">
            Videoanalyse
          </h1>
        </div>

        <div className="hidden md:flex items-center gap-3 text-xs text-slate-500 truncate">
          {statusMsg ? (
            <span className="text-emerald-700 font-semibold">{statusMsg}</span>
          ) : (
            <span className="font-mono tabular-nums">
              {videoSrc
                ? `${canvasSize.width}×${canvasSize.height}px`
                : 'Kein Video geladen'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowHelp(true)}
            title="Tastaturkürzel & Hilfe"
            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Hilfe</span>
          </button>

          <label className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-2xs">
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>Video laden</span>
            <input
              type="file"
              accept="video/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {isRecording ? (
            <button
              type="button"
              onClick={stopRecording}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-3.5 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Aufnahme stoppen</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleExport}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3.5 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportieren</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Studio Workspace */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch">
        <ToolRail
          tool={tool}
          onSelectTool={(t) => {
            setTool(t);
            setAddSpotlightSpotMode(false);
            if (t !== 'select') setSelectedId(null);
          }}
          canUndo={historyStep > 0}
          canRedo={historyStep < history.length - 1}
          hasDrawings={drawings.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClearAll={() => {
            setDrawings([]);
            pushToHistory([]);
            setSelectedId(null);
            setAddSpotlightSpotMode(false);
            showStatus('Alle Elemente entfernt.');
          }}
        />

        <div className="flex-1 flex flex-col gap-3 min-w-0">
          <PropertiesBar
            tool={tool}
            selectedDrawing={selectedDrawing}
            color={color}
            strokeWidth={strokeWidth}
            isDashed={isDashed}
            isCurvedArrow={isCurvedArrow}
            globalBezierPath={globalBezierPath}
            grabWidth={grabWidth}
            grabHeight={grabHeight}
            isTrackingCV={isTrackingCV}
            trackingPromptActive={trackingPromptActive}
            cvFrameProgress={cvFrameProgress}
            cvTotalFrames={cvTotalFrames}
            addSpotlightSpotMode={addSpotlightSpotMode}
            onChangeColor={handleChangeColor}
            onChangeWidth={handleChangeWidth}
            onToggleDashed={handleToggleDashed}
            onToggleCurvedArrow={handleToggleCurvedArrow}
            onToggleGlobalBezier={() => setGlobalBezierPath((prev) => !prev)}
            onChangeGrabSize={handleChangeGrabSize}
            onAddKeyframe={handleAddKeyframe}
            onToggleHidden={handleToggleHidden}
            onDeleteSelected={handleDeleteDrawing}
            onStartCVTracking={() => {
              setAddSpotlightSpotMode(false);
              setTrackingPromptActive(true);
              showStatus('Klicke direkt auf den Spieler im Video.');
            }}
            onCancelCVTracking={() => setTrackingPromptActive(false)}
            onToggleAddSpotlightSpot={() => {
              setTrackingPromptActive(false);
              setAddSpotlightSpotMode((prev) => !prev);
            }}
            onRemoveLastSpotlightSpot={handleRemoveLastSpotlightSpot}
          />

          {/* Focused Dark Video Stage */}
          <div
            ref={containerRef}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            className="h-[320px] sm:h-[420px] lg:h-[480px] xl:h-[520px] bg-[#070b13] border border-slate-200 rounded-2xl relative overflow-hidden flex items-center justify-center shadow-xs"
          >
            {videoSrc ? (
              <video
                ref={videoRef}
                src={videoSrc}
                loop
                muted
                crossOrigin="anonymous"
                onLoadedMetadata={onLoadedMetadata}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="hidden"
              />
            ) : null}

            <canvas
              ref={canvasRef}
              width={canvasSize.width}
              height={canvasSize.height}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onDoubleClick={handleDoubleClick}
              onMouseLeave={() => {
                hoverPosRef.current = null;
                setHoveredId(null);
              }}
              style={{ cursor: cursorStyle }}
              className="max-w-full max-h-full w-auto h-auto object-contain relative z-10"
            />

            {addSpotlightSpotMode && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-emerald-950/95 border border-emerald-500/50 text-emerald-100 text-xs py-2 px-4 rounded-xl z-30 flex items-center gap-2 pointer-events-none shadow-lg">
                <Spotlight className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Klicke oder ziehe auf weitere Spieler, um sie zum Spotlight hinzuzufügen.</span>
              </div>
            )}

            {trackingPromptActive && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-amber-950/95 border border-amber-500/50 text-amber-200 text-xs py-2 px-4 rounded-xl z-30 flex items-center gap-2 pointer-events-none shadow-lg">
                <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Klicke direkt auf den Spieler im Video, um das Tracking zu starten.</span>
              </div>
            )}

            {isTrackingCV && (
              <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center z-30">
                <div className="bg-[#0d1527] border border-slate-800 p-6 rounded-2xl max-w-xs w-full text-center flex flex-col items-center gap-3.5 shadow-xl">
                  <Cpu className="w-6 h-6 text-emerald-400 animate-spin" />
                  <div>
                    <h3 className="text-white font-semibold text-sm">Auto-Tracking läuft</h3>
                    <p className="text-slate-400 text-xs mt-1">
                      Analysiere Bewegung im Videostream
                    </p>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
                    <div
                      className="bg-emerald-500 h-1.5 transition-all duration-150"
                      style={{
                        width: `${cvTotalFrames > 0 ? (cvFrameProgress / cvTotalFrames) * 100 : 0}%`
                      }}
                    />
                  </div>
                  <span className="text-xs font-mono tabular-nums text-emerald-400">
                    Frame {cvFrameProgress} / {cvTotalFrames}
                  </span>
                </div>
              </div>
            )}

            {textInput && (
              <div
                className="absolute z-30 flex flex-col gap-1"
                style={{
                  left: `${textInput.domX}px`,
                  top: `${textInput.domY}px`
                }}
              >
                <input
                  type="text"
                  autoFocus
                  placeholder="Notiz eingeben..."
                  value={textInput.value}
                  onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
                  onKeyDown={handleTextKeyDown}
                  onBlur={commitTextInput}
                  className="bg-[#090d16] border-2 border-emerald-500 rounded-xl px-3 py-1.5 outline-none font-semibold text-sm min-w-[180px]"
                  style={{ color }}
                />
                <span className="text-[11px] text-slate-300 bg-[#090d16]/90 px-2 py-0.5 rounded-lg font-mono self-start">
                  Enter zum Bestätigen · Esc zum Abbrechen
                </span>
              </div>
            )}

            {!videoSrc && (
              <div className="absolute inset-0 flex items-center justify-center p-6 z-20 pointer-events-none">
                <div className="bg-[#0d1527]/95 border border-slate-700/80 p-7 rounded-2xl max-w-md w-full text-center flex flex-col items-center gap-4 pointer-events-auto shadow-2xl">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                    <FileVideo className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="text-white font-bold text-base tracking-tight">
                      Videoanalyse starten
                    </h2>
                    <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">
                      Ziehe eine Videodatei per Drag &amp; Drop hierher oder wähle eine Datei aus, um taktische Szenen zu analysieren.
                    </p>
                  </div>
                  <label className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors shadow-xs">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Video auswählen</span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          <MultiTrackTimeline
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            playbackSpeed={playbackSpeed}
            drawings={drawings}
            selectedId={selectedId}
            onTogglePlay={togglePlay}
            onSeek={seekToTime}
            onStepFrame={stepFrame}
            onChangeSpeed={handleChangeSpeed}
            onSelectDrawing={setSelectedId}
            onUpdateTiming={handleUpdateTiming}
            onToggleHidden={handleToggleHidden}
            onDeleteDrawing={handleDeleteDrawing}
            onSetInPoint={setInPoint}
            onSetOutPoint={setOutPoint}
          />
        </div>
      </div>

      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  );
}
