import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { drawField, drawGoal, drawPlayer, drawBall, drawCone, drawLine, drawText, getSnappedPosition, findElementIndex, applyAngleSnapping } from '@/lib/canvasUtils';
import { RotateCw, AlertCircle } from 'lucide-react';

interface DesignerCanvasProps {
  elements: any[];
  setElements: (els: any[] | ((prev: any[]) => any[])) => void;
  selectedTool: string;
  coneColor: string;
  playerColor: string;
  goalType: string;
  lineColor: string;
  fieldType: string;
  useGrid: boolean;
  markDashed: boolean;
  markShape?: string;
  onSaveHistory?: () => void;
}

export const DesignerCanvas = forwardRef(({
  elements, setElements, selectedTool, coneColor, playerColor, lineColor, goalType, fieldType, useGrid, markDashed, markShape = 'line', onSaveHistory
}: DesignerCanvasProps, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastMousePosRef = useRef<{ x: number, y: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [draggedElementIndex, setDraggedElementIndex] = useState<number | null>(null);
  const [draggedPointIndex, setDraggedPointIndex] = useState<number | null>(null);
  const [currentPath, setCurrentPath] = useState<any>(null);
  const [contextMenu, setContextMenu] = useState<{x: number, y: number, elementIndex: number} | null>(null);
  const [playerLabelInput, setPlayerLabelInput] = useState<{index: number, x: number, y: number, value: string} | null>(null);
  const [textInputPos, setTextInputPos] = useState<{x: number, y: number} | null>(null);
  const [textInputValue, setTextInputValue] = useState("");
  const [selectedElementIndices, setSelectedElementIndices] = useState<number[]>([]);
  const [selectionBox, setSelectionBox] = useState<{ startX: number, startY: number, currentX: number, currentY: number } | null>(null);
  const initialSelectionOnBoxStartRef = useRef<number[]>([]);
  const [copiedElement, setCopiedElement] = useState<any | null>(null);

  // Derived single selected element index for backwards compatibility
  const selectedElementIndex = selectedElementIndices.length === 1 ? selectedElementIndices[0] : null;

  // Clear selection when selected tool changes from select
  useEffect(() => {
    if (selectedTool !== 'select') {
      setSelectedElementIndices([]);
      setSelectionBox(null);
    }
  }, [selectedTool]);

  // Adjust or reset selected element indices if elements list updates
  useEffect(() => {
    setSelectedElementIndices(prev => prev.filter(i => i < elements.length));
  }, [elements]);

  useImperativeHandle(ref, () => ({
    toDataURL: () => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      
      const fullTempCanvas = document.createElement('canvas');
      fullTempCanvas.width = canvas.width;
      fullTempCanvas.height = canvas.height;
      const fullTempCtx = fullTempCanvas.getContext('2d');
      if (fullTempCtx) {
        drawField(fullTempCtx, fieldType, false); // useGrid = false
        elements.forEach((el, index) => {
          const isSelected = false; // No selection on export
          if (el.type === 'player') drawPlayer(fullTempCtx, el, isSelected);
          else if (el.type === 'ball') drawBall(fullTempCtx, el, isSelected);
          else if (el.type === 'cone') drawCone(fullTempCtx, el, isSelected, coneColor);
          else if (el.type === 'goal') drawGoal(fullTempCtx, el, isSelected);
          else if (el.type === 'line') drawLine(fullTempCtx, el, isSelected);
          else if (el.type === 'text') drawText(fullTempCtx, el, isSelected);
        });
        return fullTempCanvas.toDataURL('image/png');
      }
      return canvas.toDataURL('image/png');
    },
    toCroppedDataURL: () => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      // Find bounding box of all elements
      if (elements.length === 0) {
        return canvas.toDataURL('image/png');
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

      // Add padding (reduced to crop tighter)
      const padding = 100;
      minX = Math.max(0, minX - padding);
      minY = Math.max(0, minY - padding);
      maxX = Math.min(canvas.width, maxX + padding);
      maxY = Math.min(canvas.height, maxY + padding);

      const width = maxX - minX;
      const height = maxY - minY;

      // Create a temporary canvas for cropping
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = width;
      tempCanvas.height = height;
      const tempCtx = tempCanvas.getContext('2d');
      
      if (tempCtx) {
        // Draw the background
        tempCtx.fillStyle = '#16a34a';
        tempCtx.fillRect(0, 0, width, height);
        
        // We need to re-render the canvas without the grid to a full-size temp canvas first
        const fullTempCanvas = document.createElement('canvas');
        fullTempCanvas.width = canvas.width;
        fullTempCanvas.height = canvas.height;
        const fullTempCtx = fullTempCanvas.getContext('2d');
        if (fullTempCtx) {
          drawField(fullTempCtx, fieldType, false); // useGrid = false
          elements.forEach((el, index) => {
            const isSelected = false; // No selection on export
            if (el.type === 'player') drawPlayer(fullTempCtx, el, isSelected);
            else if (el.type === 'ball') drawBall(fullTempCtx, el, isSelected);
            else if (el.type === 'cone') drawCone(fullTempCtx, el, isSelected, coneColor);
            else if (el.type === 'goal') drawGoal(fullTempCtx, el, isSelected);
            else if (el.type === 'line') drawLine(fullTempCtx, el, isSelected);
            else if (el.type === 'text') drawText(fullTempCtx, el, isSelected);
          });
          // Draw the cropped portion of the gridless canvas
          tempCtx.drawImage(fullTempCanvas, minX, minY, width, height, 0, 0, width, height);
        }
        
        return tempCanvas.toDataURL('image/png');
      }

      return canvas.toDataURL('image/png');
    }
  }));

  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawField(ctx, fieldType, useGrid);

    elements.forEach((el, index) => {
      const isSelected = selectedElementIndices.includes(index) || index === draggedElementIndex;
      if (el.type === 'player') drawPlayer(ctx, el, isSelected);
      else if (el.type === 'ball') drawBall(ctx, el, isSelected);
      else if (el.type === 'cone') drawCone(ctx, el, isSelected, coneColor);
      else if (el.type === 'goal') drawGoal(ctx, el, isSelected);
      else if (el.type === 'line') drawLine(ctx, el, isSelected);
      else if (el.type === 'text') drawText(ctx, el, isSelected);
    });

    if (currentPath) drawLine(ctx, currentPath, false);

    // Draw selection box / marquee
    if (selectionBox) {
      const x = Math.min(selectionBox.startX, selectionBox.currentX);
      const y = Math.min(selectionBox.startY, selectionBox.currentY);
      const w = Math.abs(selectionBox.currentX - selectionBox.startX);
      const h = Math.abs(selectionBox.currentY - selectionBox.startY);

      ctx.save();
      ctx.strokeStyle = '#059669'; // Emerald border
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.15)'; // Semi-transparent emerald
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
  };

  useEffect(() => {
    render();
  }, [elements, currentPath, draggedElementIndex, selectedElementIndices, selectionBox, fieldType, selectedTool, useGrid, markShape]);

  const getMousePos = (e: React.MouseEvent) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!canvasRef.current) return;
    const rawPos = getMousePos(e);
    
    const index = findElementIndex(elements, rawPos);
    if (index !== -1) {
      if (elements[index].type === 'goal') {
        setContextMenu({
          x: e.clientX,
          y: e.clientY,
          elementIndex: index
        });
      } else if (elements[index].type === 'player') {
        setPlayerLabelInput({
          index,
          x: e.clientX,
          y: e.clientY,
          value: elements[index].label || ''
        });
        setContextMenu(null);
      } else if (elements[index].type === 'line') {
        onSaveHistory?.();
        const newElements = [...elements];
        const el = { ...newElements[index] };
        
        if (el.curvePoint) {
           const dist = Math.sqrt((el.curvePoint.x - rawPos.x)**2 + (el.curvePoint.y - rawPos.y)**2);
           if (dist < 30) {
             delete el.curvePoint;
           } else {
             el.curvePoint = rawPos;
           }
        } else {
           el.curvePoint = rawPos;
        }
        newElements[index] = el;
        setElements(newElements);
        setContextMenu(null);
      } else {
        setContextMenu(null);
      }
    } else {
      setContextMenu(null);
    }
  };

  const handleRotateGoal = () => {
    if (contextMenu && contextMenu.elementIndex !== null) {
      onSaveHistory?.();
      const newElements = [...elements];
      const el = { ...newElements[contextMenu.elementIndex] };
      el.rotation = ((el.rotation || 0) + 45) % 360;
      newElements[contextMenu.elementIndex] = el;
      setElements(newElements);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (contextMenu) setContextMenu(null);
    if (e.button === 2) return; // Right click

    if (!canvasRef.current) return;
    const rawPos = getMousePos(e);
    lastMousePosRef.current = rawPos;
    
    const snappedPos = getSnappedPosition(rawPos, elements, fieldType, useGrid);
    const placePos = useGrid ? snappedPos : rawPos;

    if (selectedTool === 'eraser') {
      const index = findElementIndex(elements, rawPos);
      if (index !== -1) {
        onSaveHistory?.();
        setElements(elements.filter((_, i) => i !== index));
      }
      return;
    }

    if (selectedTool === 'select') {
      const index = findElementIndex(elements, rawPos);
      if (index !== -1) {
        onSaveHistory?.();
        let newSelected: number[];
        if (e.shiftKey) {
          newSelected = selectedElementIndices.includes(index)
            ? selectedElementIndices
            : [...selectedElementIndices, index];
        } else {
          newSelected = selectedElementIndices.includes(index)
            ? selectedElementIndices
            : [index];
        }
        setSelectedElementIndices(newSelected);
        setDraggedElementIndex(index);

        const el = elements[index];
        if (newSelected.length === 1 && el.type === 'line') {
          const dStart = Math.sqrt((el.points[0].x - rawPos.x)**2 + (el.points[0].y - rawPos.y)**2);
          const dEnd = Math.sqrt((el.points[1].x - rawPos.x)**2 + (el.points[1].y - rawPos.y)**2);
          
          let dCurve = Infinity;
          if (el.curvePoint) {
            dCurve = Math.sqrt((el.curvePoint.x - rawPos.x)**2 + (el.curvePoint.y - rawPos.y)**2);
          }

          let dCornerC = Infinity;
          let dCornerD = Infinity;
          const isShape = el.shapeType && el.shapeType !== 'line';
          if (isShape) {
            dCornerC = Math.sqrt((el.points[1].x - rawPos.x)**2 + (el.points[0].y - rawPos.y)**2);
            dCornerD = Math.sqrt((el.points[0].x - rawPos.x)**2 + (el.points[1].y - rawPos.y)**2);
          }

          if (dCurve < 25 && dCurve < dStart && dCurve < dEnd && dCurve < dCornerC && dCurve < dCornerD) {
            setDraggedPointIndex(2);
          } else if (isShape && (dStart < 25 || dEnd < 25 || dCornerC < 25 || dCornerD < 25)) {
            const minDist = Math.min(dStart, dEnd, dCornerC, dCornerD);
            if (minDist === dStart) setDraggedPointIndex(0);
            else if (minDist === dEnd) setDraggedPointIndex(1);
            else if (minDist === dCornerC) setDraggedPointIndex(4); // Drag (x2, y1)
            else setDraggedPointIndex(5); // Drag (x1, y2)
          } else if (dStart < 25 || dEnd < 25) {
            setDraggedPointIndex(dStart < dEnd ? 0 : 1);
          } else {
            setDraggedPointIndex(3); // drag entire line
          }
        } else {
          setDraggedPointIndex(3);
        }
      } else {
        // Clicked on empty canvas space: initiate marquee selection box
        onSaveHistory?.();
        const initialSel = e.shiftKey ? [...selectedElementIndices] : [];
        initialSelectionOnBoxStartRef.current = initialSel;
        setSelectedElementIndices(initialSel);
        setSelectionBox({
          startX: rawPos.x,
          startY: rawPos.y,
          currentX: rawPos.x,
          currentY: rawPos.y
        });
        setDraggedElementIndex(null);
        setDraggedPointIndex(null);
      }
    } else if (['line', 'pass', 'mark', 'dribble'].includes(selectedTool)) {
      onSaveHistory?.();
      setIsDrawing(true);
      const snapped = getSnappedPosition(rawPos, elements, fieldType, useGrid);
      setCurrentPath({
        type: 'line',
        points: [snapped, snapped],
        color: lineColor,
        dashed: selectedTool === 'line' || (selectedTool === 'mark' && markDashed),
        hasArrow: selectedTool !== 'mark',
        variant: selectedTool === 'dribble' ? 'dribble' : 'normal',
        shapeType: selectedTool === 'mark' ? markShape : 'line'
      });
    } else if (selectedTool === 'text') {
      setTextInputPos(placePos);
      setTextInputValue("");
      return;
    } else {
      onSaveHistory?.();
      let newEl: any = { ...placePos };
      if (selectedTool === 'player') {
        newEl = {
          ...newEl,
          type: 'player',
          color: playerColor,
          label: (elements.filter(e => e.type === 'player' && e.color === playerColor).length + 1).toString()
        };
      } else if (selectedTool === 'ball') {
        newEl = { ...newEl, type: 'ball' };
      } else if (selectedTool === 'cone') {
        newEl = { ...newEl, type: 'cone', color: coneColor };
      } else if (selectedTool === 'goal') {
        newEl = { ...newEl, type: 'goal', variant: goalType, rotation: 0 };
      }
      setElements([...elements, newEl]);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    const rawPos = getMousePos(e);

    if (selectionBox) {
      setSelectionBox(prev => prev ? { ...prev, currentX: rawPos.x, currentY: rawPos.y } : null);

      const minX = Math.min(selectionBox.startX, rawPos.x);
      const maxX = Math.max(selectionBox.startX, rawPos.x);
      const minY = Math.min(selectionBox.startY, rawPos.y);
      const maxY = Math.max(selectionBox.startY, rawPos.y);

      const boxedIndices: number[] = [];
      elements.forEach((el, i) => {
        if (el.type === 'line') {
          const p0 = el.points[0];
          const p1 = el.points[1];
          const cp = el.curvePoint;
          const minElX = Math.min(p0.x, p1.x, cp ? cp.x : p0.x);
          const maxElX = Math.max(p0.x, p1.x, cp ? cp.x : p0.x);
          const minElY = Math.min(p0.y, p1.y, cp ? cp.y : p0.y);
          const maxElY = Math.max(p0.y, p1.y, cp ? cp.y : p0.y);

          if (maxElX >= minX && minElX <= maxX && maxElY >= minY && minElY <= maxY) {
            boxedIndices.push(i);
          }
        } else {
          const padding = 15;
          if (el.x >= minX - padding && el.x <= maxX + padding && el.y >= minY - padding && el.y <= maxY + padding) {
            boxedIndices.push(i);
          }
        }
      });

      const combined = Array.from(new Set([...initialSelectionOnBoxStartRef.current, ...boxedIndices]));
      setSelectedElementIndices(combined);
      lastMousePosRef.current = rawPos;
      return;
    }

    if (draggedElementIndex !== null && selectedTool === 'select') {
      if (lastMousePosRef.current) {
        const dx = rawPos.x - lastMousePosRef.current.x;
        const dy = rawPos.y - lastMousePosRef.current.y;

        const newEls = [...elements];
        if (selectedElementIndices.length > 1) {
          selectedElementIndices.forEach(idx => {
            const el = newEls[idx];
            if (!el) return;
            if (el.type === 'line') {
              el.points = el.points.map((p: any) => ({ x: p.x + dx, y: p.y + dy }));
              if (el.curvePoint) {
                el.curvePoint = { x: el.curvePoint.x + dx, y: el.curvePoint.y + dy };
              }
            } else {
              el.x += dx;
              el.y += dy;
            }
          });
          setElements(newEls);
        } else if (selectedElementIndices.length === 1) {
          const indexToMove = selectedElementIndices[0];
          const el = newEls[indexToMove];
          if (el) {
            const movePos = useGrid ? getSnappedPosition(rawPos, elements, fieldType, useGrid) : rawPos;

            if (el.type === 'line') {
              const snapped = getSnappedPosition(rawPos, elements, fieldType, useGrid, indexToMove);
              const isShape = el.shapeType && el.shapeType !== 'line';

              if (draggedPointIndex === 0 || draggedPointIndex === 1) {
                const fixedPoint = draggedPointIndex === 0 ? el.points[1] : el.points[0];
                const angleSnapped = isShape
                  ? snapped
                  : applyAngleSnapping(fixedPoint, snapped, elements, indexToMove);
                el.points[draggedPointIndex] = angleSnapped;
              } else if (draggedPointIndex === 4) {
                el.points[1].x = snapped.x;
                el.points[0].y = snapped.y;
              } else if (draggedPointIndex === 5) {
                el.points[0].x = snapped.x;
                el.points[1].y = snapped.y;
              } else if (draggedPointIndex === 2) {
                el.curvePoint = snapped;
              } else if (draggedPointIndex === 3) {
                el.points = el.points.map((p: any) => ({
                  x: p.x + dx,
                  y: p.y + dy
                }));
                if (el.curvePoint) {
                  el.curvePoint = {
                    x: el.curvePoint.x + dx,
                    y: el.curvePoint.y + dy
                  };
                }
              }
            } else {
              el.x = movePos.x;
              el.y = movePos.y;
            }
            setElements(newEls);
          }
        }
      }
    } else if (isDrawing && currentPath) {
      const snapped = getSnappedPosition(rawPos, elements, fieldType, useGrid);
      const startPoint = currentPath.points[0];
      const angleSnapped = applyAngleSnapping(startPoint, snapped, elements);
      setCurrentPath((prev: any) => ({ ...prev, points: [prev.points[0], angleSnapped] }));
    }

    lastMousePosRef.current = rawPos;
  };

  const handleMouseUp = () => {
    if (selectionBox) {
      setSelectionBox(null);
    }
    if (isDrawing) {
      if (currentPath) setElements([...elements, currentPath]);
      setIsDrawing(false);
      setCurrentPath(null);
    }
    setDraggedElementIndex(null);
    setDraggedPointIndex(null);
    lastMousePosRef.current = null;
  };

  useEffect(() => {
    const handleClickOutside = () => {
      setContextMenu(null);
      setPlayerLabelInput(null);
    };
    const handleMouseUpGlobal = () => handleMouseUp();
    window.addEventListener('click', handleClickOutside);
    window.addEventListener('mouseup', handleMouseUpGlobal);
    return () => {
      window.removeEventListener('click', handleClickOutside);
      window.removeEventListener('mouseup', handleMouseUpGlobal);
    };
  }, [isDrawing, elements, currentPath, setElements]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      if (selectedElementIndices.length > 0) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          onSaveHistory?.();
          setElements(elements.filter((_, i) => !selectedElementIndices.includes(i)));
          setSelectedElementIndices([]);
          return;
        }

        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
          e.preventDefault();
          const copied = selectedElementIndices.map(i => JSON.parse(JSON.stringify(elements[i]))).filter(Boolean);
          setCopiedElement(copied);
          return;
        }

        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          onSaveHistory?.();
          const newEls = [...elements];
          selectedElementIndices.forEach(idx => {
            if (!newEls[idx]) return;
            const scale = newEls[idx].scale || 1;
            newEls[idx] = { ...newEls[idx], scale: Math.min(3, scale + 0.1) };
          });
          setElements(newEls);
          return;
        }

        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          onSaveHistory?.();
          const newEls = [...elements];
          selectedElementIndices.forEach(idx => {
            if (!newEls[idx]) return;
            const scale = newEls[idx].scale || 1;
            newEls[idx] = { ...newEls[idx], scale: Math.max(0.2, scale - 0.1) };
          });
          setElements(newEls);
          return;
        }

        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
          onSaveHistory?.();
          const speed = e.shiftKey ? 10 : 2;
          const dx = e.key === 'ArrowRight' ? speed : e.key === 'ArrowLeft' ? -speed : 0;
          const dy = e.key === 'ArrowDown' ? speed : e.key === 'ArrowUp' ? -speed : 0;
          const newEls = [...elements];
          selectedElementIndices.forEach(idx => {
            const currentEl = { ...newEls[idx] };
            if (!currentEl) return;
            if (currentEl.type === 'line') {
              currentEl.points = currentEl.points.map((p: any) => ({
                x: p.x + dx,
                y: p.y + dy
              }));
              if (currentEl.curvePoint) {
                currentEl.curvePoint = {
                  x: currentEl.curvePoint.x + dx,
                  y: currentEl.curvePoint.y + dy
                };
              }
            } else {
              currentEl.x += dx;
              currentEl.y += dy;
            }
            newEls[idx] = currentEl;
          });
          setElements(newEls);
          return;
        }
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        if (copiedElement) {
          e.preventDefault();
          onSaveHistory?.();
          const copiedArray = Array.isArray(copiedElement) ? copiedElement : [copiedElement];
          const newPasted: any[] = [];
          const newIndices: number[] = [];

          copiedArray.forEach((elToCopy, i) => {
            const pastedEl = JSON.parse(JSON.stringify(elToCopy));
            if (pastedEl.type === 'line') {
              pastedEl.points = pastedEl.points.map((p: any) => ({ x: p.x + 20, y: p.y + 20 }));
              if (pastedEl.curvePoint) {
                pastedEl.curvePoint = { x: pastedEl.curvePoint.x + 20, y: pastedEl.curvePoint.y + 20 };
              }
            } else {
              pastedEl.x += 20;
              pastedEl.y += 20;
            }
            newPasted.push(pastedEl);
            newIndices.push(elements.length + i);
          });

          setElements([...elements, ...newPasted]);
          setSelectedElementIndices(newIndices);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedElementIndices, elements, copiedElement, setElements, onSaveHistory]);

  return (
    <div className="w-full max-w-[800px] flex flex-col items-center">
      {selectedTool === 'eraser' && (
        <div className="mb-4 bg-red-500 text-white px-5 py-2.5 rounded-2xl text-[10px] sm:text-xs font-bold uppercase tracking-wider flex items-center gap-2 z-10 shadow-xl border-2 border-red-400 animate-in fade-in slide-in-from-top-4 duration-300">
          <AlertCircle size={16} className="animate-pulse" /> 
          <span>Elemente anklicken zum Entfernen</span>
          <div className="ml-2 px-2 py-0.5 bg-white/20 rounded-md text-[9px]">Lösch-Modus aktiv</div>
        </div>
      )}
      
      <div className={`relative rounded-xl shadow-2xl border-2 ${selectedTool === 'eraser' ? 'border-red-400' : 'border-slate-200'} transition-all w-full aspect-[4/3] overflow-hidden`}>
        <canvas
          ref={canvasRef}
          width={800}
          height={600}
          className={`w-full h-full ${selectedTool === 'eraser' ? 'cursor-not-allowed' : 'cursor-crosshair'}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onContextMenu={handleContextMenu}
        />
      {contextMenu && (
        <div
          className="fixed bg-white rounded-lg shadow-xl border border-slate-200 z-50 p-1 flex flex-col gap-1"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={handleRotateGoal}
            className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded transition-colors w-full text-left"
          >
            <RotateCw size={14} /> Drehen 45°
          </button>
        </div>
      )}
      {playerLabelInput && (
        <div 
          className="fixed z-50 bg-white p-2 rounded-xl shadow-xl border border-slate-200 flex gap-2" 
          style={{ top: playerLabelInput.y, left: playerLabelInput.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <input
            autoFocus
            className="border-none outline-none bg-slate-50 px-3 py-1.5 rounded-lg text-sm w-36 focus:ring-2 focus:ring-emerald-500"
            value={playerLabelInput.value}
            onChange={e => setPlayerLabelInput({...playerLabelInput, value: e.target.value})}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                onSaveHistory?.();
                const newElements = [...elements];
                const el = newElements[playerLabelInput.index];
                if (el.type === 'player') {
                  el.label = playerLabelInput.value.trim();
                } else if (el.type === 'text') {
                  el.text = playerLabelInput.value.trim();
                }
                setElements(newElements);
                setPlayerLabelInput(null);
              } else if (e.key === 'Escape') {
                setPlayerLabelInput(null);
              }
            }}
            placeholder={elements[playerLabelInput.index]?.type === 'player' ? "Nr/Name" : "Text..."}
          />
          <button
            className="bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-sm font-bold hover:bg-emerald-600 transition-colors"
            onClick={() => {
              onSaveHistory?.();
              const newElements = [...elements];
              const el = newElements[playerLabelInput.index];
              if (el.type === 'player') {
                el.label = playerLabelInput.value.trim();
              } else if (el.type === 'text') {
                el.text = playerLabelInput.value.trim();
              }
              setElements(newElements);
              setPlayerLabelInput(null);
            }}
          >
            OK
          </button>
        </div>
      )}
      {textInputPos && (
        <div 
          className="absolute z-50 bg-white p-2 rounded-xl shadow-xl border border-slate-200 flex gap-2" 
          style={{ 
            left: `${(textInputPos.x / 800) * 100}%`, 
            top: `${(textInputPos.y / 600) * 100}%`,
            transform: 'translate(-50%, -50%)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <input
            autoFocus
            className="border-none outline-none bg-slate-50 px-3 py-1.5 rounded-lg text-sm w-32 focus:ring-2 focus:ring-emerald-500"
            value={textInputValue}
            onChange={e => setTextInputValue(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && textInputValue.trim()) {
                onSaveHistory?.();
                setElements([...elements, { type: 'text', x: textInputPos.x, y: textInputPos.y, text: textInputValue.trim(), color: lineColor }]);
                setTextInputPos(null);
              } else if (e.key === 'Escape') {
                setTextInputPos(null);
              }
            }}
            placeholder="Text..."
          />
          <button
            className="bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-sm font-bold hover:bg-emerald-600 transition-colors"
            onClick={() => {
              if (textInputValue.trim()) {
                onSaveHistory?.();
                setElements([...elements, { type: 'text', x: textInputPos.x, y: textInputPos.y, text: textInputValue.trim(), color: lineColor }]);
              }
              setTextInputPos(null);
            }}
          >
            OK
          </button>
        </div>
      )}
      </div>

      {/* Visual Controls and Action Overlay for Selected Elements */}
      {selectedElementIndices.length > 0 && (
        <div className="mt-4 bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-xl border border-slate-200 flex flex-wrap items-center justify-center gap-4 z-30 transition-all animate-in fade-in slide-in-from-bottom-2 duration-200">
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
            {selectedElementIndices.length === 1 ? (() => {
              const el = elements[selectedElementIndices[0]];
              if (!el) return 'Element';
              if (el.type === 'player') return `Spieler ${el.label || ''}`;
              if (el.type === 'ball') return 'Ball';
              if (el.type === 'cone') return 'Hütchen';
              if (el.type === 'goal') return 'Tor';
              if (el.type === 'text') return `Text: "${el.text || ''}"`;
              return 'Linie';
            })() : `${selectedElementIndices.length} Elemente ausgewählt`}
          </span>
          <div className="h-4 w-[1px] bg-slate-200" />
          
          {/* Scaling Controls */}
          {selectedElementIndices.some(idx => elements[idx] && ['player', 'ball', 'cone', 'goal', 'text'].includes(elements[idx].type)) && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Größe:</span>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  onSaveHistory?.();
                  const newEls = [...elements];
                  selectedElementIndices.forEach(idx => {
                    if (!newEls[idx]) return;
                    const scale = newEls[idx].scale || 1;
                    newEls[idx] = {
                      ...newEls[idx],
                      scale: Math.max(0.2, scale - 0.1)
                    };
                  });
                  setElements(newEls);
                }}
                className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm transition-colors active:scale-95 cursor-pointer"
                title="Verkleinern (-)"
              >
                -
              </button>
              <input 
                type="range"
                min="0.2"
                max="3"
                step="0.05"
                value={elements[selectedElementIndices[0]]?.scale || 1}
                onChange={(e) => {
                  onSaveHistory?.();
                  const newScale = parseFloat(e.target.value);
                  const newEls = [...elements];
                  selectedElementIndices.forEach(idx => {
                    if (!newEls[idx]) return;
                    newEls[idx] = {
                      ...newEls[idx],
                      scale: newScale
                    };
                  });
                  setElements(newEls);
                }}
                className="w-24 accent-emerald-500 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer"
              />
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  onSaveHistory?.();
                  const newEls = [...elements];
                  selectedElementIndices.forEach(idx => {
                    if (!newEls[idx]) return;
                    const scale = newEls[idx].scale || 1;
                    newEls[idx] = {
                      ...newEls[idx],
                      scale: Math.min(3, scale + 0.1)
                    };
                  });
                  setElements(newEls);
                }}
                className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm transition-colors active:scale-95 cursor-pointer"
                title="Vergrößern (+)"
              >
                +
              </button>
              {selectedElementIndices.length === 1 && (
                <span className="text-xs font-mono text-slate-500 w-10 text-right">
                  {Math.round((elements[selectedElementIndices[0]]?.scale || 1) * 100)}%
                </span>
              )}
            </div>
          )}

          <div className="h-4 w-[1px] bg-slate-200" />
          
          {/* Action Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSaveHistory?.();
                const copiedArray = selectedElementIndices.map(i => JSON.parse(JSON.stringify(elements[i]))).filter(Boolean);
                const newPasted: any[] = [];
                const newIndices: number[] = [];

                copiedArray.forEach((pastedEl, i) => {
                  if (pastedEl.type === 'line') {
                    pastedEl.points = pastedEl.points.map((p: any) => ({ x: p.x + 20, y: p.y + 20 }));
                    if (pastedEl.curvePoint) pastedEl.curvePoint = { x: pastedEl.curvePoint.x + 20, y: pastedEl.curvePoint.y + 20 };
                  } else {
                    pastedEl.x += 20;
                    pastedEl.y += 20;
                  }
                  newPasted.push(pastedEl);
                  newIndices.push(elements.length + i);
                });

                setElements([...elements, ...newPasted]);
                setSelectedElementIndices(newIndices);
              }}
              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium text-xs rounded-lg transition-all active:scale-95 cursor-pointer"
              title="Duplizieren (cmd+c / cmd+v)"
            >
              Kopieren
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSaveHistory?.();
                setElements(elements.filter((_, i) => !selectedElementIndices.includes(i)));
                setSelectedElementIndices([]);
              }}
              className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-medium text-xs rounded-lg transition-all active:scale-95 cursor-pointer"
              title="Löschen (Entf)"
            >
              Löschen
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedElementIndices([]);
              }}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium text-xs rounded-lg transition-all active:scale-95 cursor-pointer"
              title="Auswahl aufheben"
            >
              Abwählen
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
