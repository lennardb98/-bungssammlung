/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Exercise, TrainingSession } from "@/types";
import { getCategoryDurations, getCategoryLabel, parseFreetextExercise, isPdfDocument } from "./sessionUtils";

// Unicode-safe Base64 encoding/decoding helper
export function safeBtoa(str: string): string {
  return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) => {
    return String.fromCharCode(parseInt(p1, 16));
  }));
}

export function safeAtob(str: string): string {
  return decodeURIComponent(Array.prototype.map.call(atob(str), (c: string) => {
    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
  }).join(''));
}

// Highly robust serializer that avoids server header limits by using URL hashes
export function serializeData(data: any): string {
  const json = JSON.stringify(data);
  const b64 = safeBtoa(json);
  // Ensure the Base64 is URL-safe by translating '+' to '-' and '/' to '_'
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function deserializeData(str: string): any {
  if (!str) return null;
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) {
    b64 += '=';
  }
  const json = safeAtob(b64);
  return JSON.parse(json);
}

// Generate URL hashes for offline/direct access
export function getExerciseShareLink(exercise: Exercise): string {
  if (exercise.id) {
    return `${window.location.origin}/?sharedExerciseId=${exercise.id}`;
  }
  // Fallback to long format if no database ID exists
  const cleanExercise = { ...exercise };
  const payload = serializeData(cleanExercise);
  return `${window.location.origin}/#sharedExerciseData=${payload}`;
}

export function getSessionShareLink(session: TrainingSession, exercises: Exercise[]): string {
  if (session.id) {
    return `${window.location.origin}/?sharedSessionId=${session.id}`;
  }
  // Fallback to long format if no database ID exists
  const payloadData = {
    ...session,
    exercises // embed full exercises for complete database-free rendering
  };
  const payload = serializeData(payloadData);
  return `${window.location.origin}/#sharedSessionData=${payload}`;
}

export function getPeriodizationShareLink(plan: any, exercises: Exercise[], sessions: TrainingSession[]): string {
  if (plan.id) {
    return `${window.location.origin}/?sharedPeriodizationId=${plan.id}`;
  }
  // Fallback to long format if no database ID exists
  const payloadData = {
    ...plan,
    exercises, // embed full referenced exercises
    sessions  // embed full referenced sessions
  };
  const payload = serializeData(payloadData);
  return `${window.location.origin}/#sharedPeriodizationData=${payload}`;
}

export function getWeeklyPlanShareLink(
  week: any,
  planMeta: { planTitle: string; planTeam: string; planStartDate?: string; planPhases?: any[] },
  exercises: Exercise[] = [],
  sessions: TrainingSession[] = [],
  allWeeks: any[] = [],
  selectedModules?: string[],
  autoPrint?: boolean
): string {
  // Collect only exercises and sessions relevant to this week to keep URL concise
  const weekExerciseIds = new Set<string>();
  const weekSessionIds = new Set<string>();

  if (week.exerciseIds && Array.isArray(week.exerciseIds)) {
    week.exerciseIds.forEach((id: string) => weekExerciseIds.add(id));
  }
  if (week.sessionIds && Array.isArray(week.sessionIds)) {
    week.sessionIds.forEach((id: string) => weekSessionIds.add(id));
  }
  if (week.days && Array.isArray(week.days)) {
    week.days.forEach((day: any) => {
      if (day.exerciseIds && Array.isArray(day.exerciseIds)) {
        day.exerciseIds.forEach((id: string) => weekExerciseIds.add(id));
      }
      if (day.sessionId) {
        weekSessionIds.add(day.sessionId);
      }
    });
  }

  const relevantExercises = exercises.filter((ex) => weekExerciseIds.has(ex.id));
  const relevantSessions = sessions.filter((s) => weekSessionIds.has(s.id));

  const payloadData = {
    week,
    planTitle: planMeta.planTitle,
    planTeam: planMeta.planTeam,
    planStartDate: planMeta.planStartDate,
    planPhases: planMeta.planPhases,
    exercises: relevantExercises,
    sessions: relevantSessions,
    allWeeks: allWeeks.length > 0 ? allWeeks : [week],
    selectedModules: selectedModules || [],
    autoPrint: !!autoPrint,
  };

  const payload = serializeData(payloadData);
  return `${window.location.origin}/#sharedWeeklyPlanData=${payload}`;
}

// Triggers browser download for a standalone, single HTML document
export function downloadStandaloneHtml(filename: string, htmlContent: string) {
  const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Base shared HTML wrapper template with modern styles and clean layout
function getHtmlTemplate(title: string, content: string): string {
  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - CoachCanvas Standalone</title>
  <style>
    :root {
      --primary: #10b981;
      --primary-dark: #047857;
      --bg-slate: #f8fafc;
      --border-color: #e2e8f0;
      --text-dark: #0f172a;
      --text-muted: #64748b;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #f1f5f9;
      color: var(--text-dark);
      line-height: 1.6;
      padding: 2rem 1rem;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
      background: white;
      border-radius: 1.5rem;
      box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -4px rgba(0, 0, 0, 0.05);
      border: 1px solid var(--border-color);
      overflow: hidden;
    }
    header {
      background-color: #f8fafc;
      padding: 2rem;
      border-bottom: 2px solid var(--border-color);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .logo-area {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .logo-img {
      height: 3rem;
      width: auto;
      border-radius: 0.5rem;
    }
    .logo-text {
      font-size: 1.5rem;
      font-weight: 900;
      letter-spacing: -0.05em;
    }
    .logo-canvas {
      color: var(--primary);
    }
    .subtitle {
      font-size: 0.875rem;
      color: var(--text-muted);
      font-weight: 500;
    }
    .main-title {
      font-size: 2rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-top: 1rem;
      color: var(--text-dark);
    }
    .content-padding {
      padding: 2.5rem;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 2rem;
    }
    @media (min-width: 768px) {
      .grid-cols-2 {
        grid-template-columns: 1fr 1fr;
      }
    }
    .badge {
      display: inline-block;
      padding: 0.25rem 0.75rem;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
      background-color: #f1f5f9;
      color: #334155;
      border: 1px solid var(--border-color);
    }
    .badge-primary {
      background-color: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
    .card-section {
      background: white;
      border: 1px solid var(--border-color);
      border-radius: 1rem;
      padding: 1.5rem;
      margin-bottom: 1.5rem;
    }
    .section-title {
      font-size: 1.1rem;
      font-weight: 700;
      margin-bottom: 1rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      border-bottom: 1px solid var(--border-color);
      padding-bottom: 0.5rem;
    }
    .field-tag {
      font-size: 0.75rem;
      font-weight: bold;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 0.25rem;
    }
    .field-value {
      font-weight: 600;
      color: var(--text-dark);
    }
    .image-container {
      display: flex;
      gap: 1rem;
      overflow-x: auto;
      padding-bottom: 1rem;
      margin-bottom: 1.5rem;
    }
    .image-wrapper {
      flex: 0 0 auto;
      width: 100%;
      border: 1px solid var(--border-color);
      border-radius: 0.75rem;
      padding: 0.5rem;
      background: #f8fafc;
      text-align: center;
      position: relative;
    }
    @media (min-width: 768px) {
      .image-wrapper {
        width: 48%;
      }
    }
    .image-wrapper img {
      max-height: 250px;
      max-width: 100%;
      object-contain: contain;
      border-radius: 0.5rem;
    }
    .image-label {
      position: absolute;
      top: 0.5rem;
      left: 0.5rem;
      background: rgba(255, 255, 255, 0.9);
      padding: 0.1rem 0.4rem;
      font-size: 0.65rem;
      font-weight: bold;
      border-radius: 0.25rem;
      border: 1px solid var(--border-color);
    }
    .text-block {
      white-space: pre-wrap;
      font-size: 0.95rem;
      color: #334155;
      line-height: 1.6;
    }
    footer {
      background-color: #f8fafc;
      padding: 1.5rem;
      border-top: 1px solid var(--border-color);
      text-align: center;
      font-size: 0.75rem;
      color: var(--text-muted);
    }
    .meta-box {
      background-color: #f8fafc;
      border: 1px solid var(--border-color);
      border-radius: 0.75rem;
      padding: 1rem;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.5rem 1rem;
      border-radius: 0.5rem;
      font-weight: bold;
      font-size: 0.875rem;
      cursor: pointer;
      border: none;
      transition: all 0.2s;
      text-decoration: none;
    }
    .btn-primary {
      background-color: var(--primary);
      color: white;
    }
    .btn-primary:hover {
      background-color: var(--primary-dark);
    }
    .no-print-header {
      max-width: 900px;
      margin: 0 auto 1.5rem auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    @media print {
      body {
        background: white;
        padding: 0;
      }
      .container {
        box-shadow: none;
        border: none;
        border-radius: 0;
      }
      .no-print {
        display: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="no-print-header no-print">
    <a href="#" onclick="window.print(); return false;" class="btn btn-primary" style="gap: 0.5rem;">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
      Seite drucken / als PDF speichern
    </a>
  </div>
  <div class="container">
    <header>
      <div class="logo-area">
        <img src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" alt="Logo" class="logo-img">
        <div>
          <div class="logo-text">Coach<span class="logo-canvas">Canvas</span></div>
          <div class="subtitle">Digitales Trainingsarchiv</div>
        </div>
      </div>
      <div style="text-align: right;" class="no-print">
        <span class="badge badge-primary">Standalone Offline-Archiv</span>
      </div>
    </header>
    <div class="content-padding">
      ${content}
    </div>
    <footer>
      <div>Erstellt mit CoachCanvas – Die Trainer-Plattform</div>
      <div style="margin-top: 0.25rem;"><a href="https://coachcanvas.de" style="color: var(--primary); text-decoration: none;">https://coachcanvas.de</a></div>
    </footer>
  </div>
</body>
</html>`;
}

// Generates Standalone HTML for an Exercise
export function generateExerciseHtml(exercise: Exercise): string {
  const goalStr = Array.isArray(exercise.goal) ? exercise.goal.join(", ") : (exercise.goal || "—");
  const principleStr = Array.isArray(exercise.principle) ? exercise.principle.join(", ") : (exercise.principle || "—");

  let imagesHtml = '';
  if (exercise.frames && exercise.frames.length > 0) {
    imagesHtml = `<div class="image-container">`;
    exercise.frames.forEach((frame, fIdx) => {
      imagesHtml += `
        <div class="image-wrapper">
          <span class="image-label">Bild ${fIdx + 1}</span>
          <img src="${frame.imageCropped || frame.image}" alt="Bild ${fIdx + 1}">
        </div>`;
    });
    imagesHtml += `</div>`;
  } else if (exercise.image) {
    imagesHtml = `
      <div class="image-container">
        <div class="image-wrapper" style="width: 100%;">
          <img src="${exercise.imageCropped || exercise.image}" alt="Übungsbild">
        </div>
      </div>`;
  }

  const content = `
    <div class="main-title">${exercise.name}</div>
    <div style="margin-bottom: 2rem; color: var(--text-muted); font-size: 0.9rem;">
      Trainer: ${exercise.trainer || "Unbekannt"} | Stand: ${new Date().toLocaleDateString('de-DE')}
    </div>

    ${imagesHtml}

    <div class="meta-box">
      <div>
        <div class="field-tag">Trainingsziel</div>
        <div class="field-value">${goalStr}</div>
      </div>
      <div>
        <div class="field-tag">Trainingstyp</div>
        <div class="field-value">${exercise.type || "—"}</div>
      </div>
      <div>
        <div class="field-tag">Spieleranzahl</div>
        <div class="field-value">${exercise.players || "—"}</div>
      </div>
      <div>
        <div class="field-tag">Trainingsphase</div>
        <div class="field-value">${exercise.phase || "—"}</div>
      </div>
      <div style="grid-column: span 2;">
        <div class="field-tag">Prinzip</div>
        <div class="field-value">${principleStr}</div>
      </div>
    </div>

    ${exercise.organization ? `
    <div class="card-section">
      <h3 class="section-title">
        <span style="background: #e8f0fe; color: #1a73e8; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 0.75rem; font-weight: bold;">📦</span>
        Organisation
      </h3>
      <div class="text-block">${exercise.organization}</div>
    </div>` : ''}

    ${exercise.procedure ? `
    <div class="card-section">
      <h3 class="section-title">
        <span style="background: #e6f4ea; color: #137333; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 0.75rem; font-weight: bold;">📝</span>
        Ablauf
      </h3>
      <div class="text-block">${exercise.procedure}</div>
    </div>` : ''}

    ${exercise.variations ? `
    <div class="card-section">
      <h3 class="section-title">
        <span style="background: #fef7e0; color: #b06000; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 0.75rem; font-weight: bold;">🔄</span>
        Variationsmöglichkeiten
      </h3>
      <div class="text-block">${exercise.variations}</div>
    </div>` : ''}

    ${exercise.coaching ? `
    <div class="card-section">
      <h3 class="section-title">
        <span style="background: #f3e8ff; color: #6b21a8; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 0.75rem; font-weight: bold;">📢</span>
        Coachingpunkte
      </h3>
      <div class="text-block">${exercise.coaching}</div>
    </div>` : ''}
  `;

  return getHtmlTemplate(exercise.name, content);
}

// Generates Standalone HTML for a TrainingSession
export function generateSessionHtml(session: TrainingSession, sessionExercises: Exercise[]): string {
  const totalMin = (session.exerciseIds || []).reduce((sum, item) => {
    if (Array.isArray(item)) {
      const maxGroup = item.reduce((max, splitId) => {
        return Math.max(max, Number(session.exerciseDurations?.[splitId] || 0));
      }, 0);
      return sum + maxGroup;
    }
    return sum + Number(session.exerciseDurations?.[item || ''] || 0);
  }, 0);

  let exercisesCardsHtml = '';
  
  if (session.exerciseIds && session.exerciseIds.length > 0) {
    session.exerciseIds.forEach((item, index) => {
      if (!item) return;

      if (Array.isArray(item)) {
        // Split Group
        exercisesCardsHtml += `
          <div style="border: 2px dashed #b2f2bb; border-radius: 1rem; padding: 1rem; margin-top: 2rem; background-color: #fafdfb;">
            <h3 style="font-weight: 800; color: #093717; margin-bottom: 1rem;">👥 ${index + 1}. Gruppen-Split</h3>
            <div style="display: grid; grid-template-columns: 1fr; gap: 1rem; @media (min-width: 768px) { grid-template-columns: 1fr 1fr; }">
        `;

        item.forEach((splitId) => {
          if (splitId.startsWith('text:')) {
            const textVal = parseFreetextExercise(splitId).title;
            const sketchOrPdf = session.exerciseSketches?.[splitId];
            exercisesCardsHtml += `
              <div class="card-section" style="margin-bottom: 0;">
                <div class="field-tag">${session.exerciseCategories?.[splitId] ? `${getCategoryLabel(session.exerciseCategories[splitId])} • ` : ''}Freitext Notiz (Gruppe)</div>
                <h4 style="font-size: 1.15rem; font-weight: 700; color: #1e3a8a; margin-top: 0.25rem;">📝 ${textVal}</h4>
                ${sketchOrPdf ? (
                  isPdfDocument(sketchOrPdf) ? `
                    <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 0.5rem; padding: 0.75rem; margin-top: 0.75rem; text-align: center;">
                      <div style="font-weight: bold; color: #1e40af; font-size: 0.85rem; margin-bottom: 0.5rem;">📄 Angehängtes PDF-Dokument</div>
                      <a href="${sketchOrPdf}" download="${textVal || 'dokument'}.pdf" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 0.35rem 0.75rem; border-radius: 0.25rem; text-decoration: none; font-size: 0.75rem; font-weight: bold;">PDF herunterladen</a>
                    </div>
                  ` : `
                    <div style="text-align: center; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 0.5rem; padding: 0.5rem; margin-top: 0.75rem; break-inside: avoid;">
                      <img src="${sketchOrPdf}" alt="Anhang: ${textVal || 'Freitext'}" style="max-height: 220px; max-width: 100%; object-fit: contain; border-radius: 0.25rem;">
                    </div>
                  `
                ) : ''}
                ${session.exerciseDurations?.[splitId] ? `<p style="font-size: 0.75rem; color: var(--text-muted); font-weight: bold; margin-top: 0.5rem;">⏱ Dauer: ${session.exerciseDurations[splitId]} Min.</p>` : ''}
                ${session.exerciseNotes?.[splitId] ? `<div style="background: #f8fafc; padding: 0.75rem; border-radius: 0.5rem; border-left: 3px solid #3b82f6; font-size: 0.85rem; margin-top: 0.75rem; font-style: italic;">${session.exerciseNotes[splitId]}</div>` : ''}
              </div>
            `;
          } else {
            const ex = sessionExercises.find(e => e.id === splitId);
            if (ex) {
              const exGoal = Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || "");
              exercisesCardsHtml += `
                <div class="card-section" style="margin-bottom: 0;">
                  <span class="badge">${ex.type || "Übung"}</span>
                  <h4 style="font-size: 1.15rem; font-weight: 800; color: var(--text-dark); margin: 0.5rem 0;">🏁 ${ex.name}</h4>
                  <p style="font-size: 0.75rem; color: var(--text-muted); font-weight: 600; margin-bottom: 0.5rem;">Ziel: ${exGoal}</p>
                  
                  ${session.exerciseSketches?.[splitId] ? `
                    <div style="text-align: center; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 0.5rem; padding: 0.35rem; margin: 0.5rem 0;">
                      <div style="font-size: 0.7rem; font-weight: bold; color: #2563eb; margin-bottom: 0.25rem;">✏️ Abgewandelte Skizze (Einheit)</div>
                      <img src="${session.exerciseSketches[splitId]}" style="max-height: 150px; max-width: 100%; object-fit: contain; border-radius: 0.25rem;">
                    </div>
                  ` : ex.image || (ex.frames && ex.frames.length > 0) ? `
                    <div style="text-align: center; background: #f8fafc; border: 1px solid #f1f5f9; border-radius: 0.5rem; padding: 0.25rem; margin: 0.5rem 0;">
                      <img src="${(ex.frames && ex.frames.length > 0) ? (ex.frames[0].imageCropped || ex.frames[0].image) : (ex.imageCropped || ex.image)}" style="max-height: 120px; max-width: 100%; object-fit: contain; border-radius: 0.25rem;">
                    </div>
                  ` : ''}

                  ${session.exerciseDurations?.[splitId] ? `<p style="font-size: 0.75rem; color: var(--text-muted); font-weight: bold; margin-top: 0.5rem;">⏱ Dauer: ${session.exerciseDurations[splitId]} Min.</p>` : ''}
                  ${(() => {
                    const proc = session.exerciseProcedure?.[splitId] !== undefined ? session.exerciseProcedure[splitId] : ex.procedure;
                    const isCustomProc = session.exerciseProcedure?.[splitId] !== undefined && session.exerciseProcedure[splitId] !== ex.procedure;
                    return proc ? `<div style="font-size: 0.8rem; margin-top: 0.5rem;"><strong style="color: var(--text-dark);">Ablauf:${isCustomProc ? ' <span style="font-size: 0.65rem; color: #7e22ce; background: #f3e8ff; padding: 0.05rem 0.3rem; border-radius: 4px; font-weight: bold;">(Angepasst)</span>' : ''}</strong> <p style="color: #475569; white-space: pre-wrap; margin-top: 0.15rem;">${proc}</p></div>` : '';
                  })()}
                  ${(() => {
                    const coach = session.exerciseCoaching?.[splitId] !== undefined ? session.exerciseCoaching[splitId] : ex.coaching;
                    const isCustomCoach = session.exerciseCoaching?.[splitId] !== undefined && session.exerciseCoaching[splitId] !== ex.coaching;
                    return coach ? `<div style="font-size: 0.8rem; margin-top: 0.5rem;"><strong style="color: var(--text-dark);">Coaching:${isCustomCoach ? ' <span style="font-size: 0.65rem; color: #7e22ce; background: #f3e8ff; padding: 0.05rem 0.3rem; border-radius: 4px; font-weight: bold;">(Angepasst)</span>' : ''}</strong> <p style="color: #475569; white-space: pre-wrap; margin-top: 0.15rem;">${coach}</p></div>` : '';
                  })()}
                  ${session.exerciseNotes?.[splitId] ? `<div style="background: #f0fdf4; padding: 0.75rem; border-radius: 0.5rem; border-left: 3px solid var(--primary); font-size: 0.85rem; margin-top: 0.75rem; font-style: italic;">${session.exerciseNotes[splitId]}</div>` : ''}
                </div>
              `;
            }
          }
        });

        exercisesCardsHtml += `
            </div>
          </div>
        `;
      } else {
        // Single Item
        if (item.startsWith('text:')) {
          const textVal = parseFreetextExercise(item).title;
          const sketchOrPdf = session.exerciseSketches?.[item];
          exercisesCardsHtml += `
            <div class="card-section" style="margin-top: 2rem;">
              <div class="field-tag">${index + 1}. Element - ${session.exerciseCategories?.[item] ? `${getCategoryLabel(session.exerciseCategories[item])} • ` : ''}Freitext / Handnotiz</div>
              <h3 style="font-size: 1.3rem; font-weight: 800; color: #1e3a8a; margin-top: 0.5rem;">📝 ${textVal}</h3>
              ${sketchOrPdf ? (
                isPdfDocument(sketchOrPdf) ? `
                  <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 0.5rem; padding: 0.85rem; margin-top: 0.75rem; text-align: center;">
                    <div style="font-weight: bold; color: #1e40af; font-size: 0.9rem; margin-bottom: 0.5rem;">📄 Angehängtes PDF-Dokument</div>
                    <a href="${sketchOrPdf}" download="${textVal || 'dokument'}.pdf" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 0.4rem 0.85rem; border-radius: 0.25rem; text-decoration: none; font-size: 0.8rem; font-weight: bold;">PDF herunterladen</a>
                  </div>
                ` : `
                  <div style="text-align: center; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 0.5rem; padding: 0.5rem; margin-top: 0.75rem; break-inside: avoid;">
                    <img src="${sketchOrPdf}" alt="Anhang: ${textVal || 'Freitext'}" style="max-height: 360px; max-width: 100%; object-fit: contain; border-radius: 0.25rem;">
                  </div>
                `
              ) : ''}
              ${session.exerciseDurations?.[item] ? `<p style="font-size: 0.8rem; color: var(--text-muted); font-weight: bold; margin-top: 0.5rem;">⏱ Dauer: ${session.exerciseDurations[item]} Min.</p>` : ''}
              ${session.exerciseNotes?.[item] ? `<div style="background: #f8fafc; padding: 1rem; border-radius: 0.5rem; border-left: 4px solid #3b82f6; font-size: 0.9rem; margin-top: 1rem; font-style: italic;">${session.exerciseNotes[item]}</div>` : ''}
            </div>
          `;
        } else {
          const ex = sessionExercises.find(e => e.id === item);
          if (ex) {
            const exGoal = Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || "");
            const exPrinciples = Array.isArray(ex.principle) ? ex.principle.join(", ") : (ex.principle || "");
            
            let exImages = '';
            if (session.exerciseSketches?.[item]) {
              exImages = `
                <div style="margin: 1rem 0; text-align: center; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 0.5rem; padding: 0.5rem;">
                  <div style="font-size: 0.75rem; font-weight: bold; color: #2563eb; margin-bottom: 0.25rem;">✏️ Abgewandelte Skizze (für diese Einheit)</div>
                  <img src="${session.exerciseSketches[item]}" style="max-height: 220px; max-width: 100%; object-fit: contain; border-radius: 0.35rem;">
                </div>`;
            } else if (ex.frames && ex.frames.length > 0) {
              exImages = `<div style="display: flex; gap: 0.5rem; overflow-x: auto; margin: 1rem 0;">`;
              ex.frames.forEach((f, fIdx) => {
                exImages += `
                  <div style="flex: 0 0 auto; border: 1px solid #e2e8f0; padding: 0.25rem; background: #f8fafc; border-radius: 0.35rem;">
                    <img src="${f.imageCropped || f.image}" style="max-height: 140px; max-width: 100%; object-fit: contain;">
                  </div>`;
              });
              exImages += `</div>`;
            } else if (ex.image) {
              exImages = `
                <div style="margin: 1rem 0;">
                  <img src="${ex.imageCropped || ex.image}" style="max-height: 180px; max-width: 100%; object-fit: contain; border: 1px solid #e2e8f0; border-radius: 0.35rem; padding: 0.25rem;">
                </div>`;
            }

            exercisesCardsHtml += `
              <div class="card-section" style="margin-top: 2rem; border-left: 4px solid var(--primary);">
                <div style="display: flex; justify-content: space-between; align-items: start; border-bottom: 1px dashed var(--border-color); padding-bottom: 0.5rem;">
                  <div>
                    <span class="badge" style="background: #e6f4ea; color: #137333;">${index + 1}. Übung - ${ex.type || "Standard"}</span>
                    <h3 style="font-size: 1.4rem; font-weight: 800; color: var(--text-dark); margin-top: 0.5rem;">🏁 ${ex.name}</h3>
                  </div>
                  ${session.exerciseDurations?.[item] ? `
                    <div style="background: rgba(16, 185, 129, 0.1); color: var(--primary-dark); font-weight: bold; border-radius: 0.5rem; padding: 0.35rem 0.75rem; font-size: 0.8rem; display: flex; align-items: center; gap: 0.25rem;">
                      ⏱ ${session.exerciseDurations[item]} Min.
                    </div>
                  ` : ''}
                </div>

                <div class="grid grid-cols-2" style="gap: 1rem; margin: 1rem 0; font-size: 0.85rem; background-color: #f8fafc; padding: 1rem; border-radius: 0.5rem;">
                  <div><span style="color: var(--text-muted); font-weight: bold;">Ziel:</span> <span style="font-weight: 600;">${exGoal}</span></div>
                  <div><span style="color: var(--text-muted); font-weight: bold;">Spieler:</span> <span style="font-weight: 600;">${ex.players || "—"}</span></div>
                  ${ex.gamePhase ? `<div style="grid-column: span 2;"><span style="color: var(--text-muted); font-weight: bold;">Spielphase:</span> <span style="font-weight: 600; color: #1e40af;">${ex.gamePhase}</span></div>` : ''}
                  ${exPrinciples ? `<div style="grid-column: span 2;"><span style="color: var(--text-muted); font-weight: bold;">Prinzip:</span> <span style="font-weight: 600; color: #3730a3;">${exPrinciples}</span></div>` : ''}
                </div>

                ${exImages}

                ${(() => {
                  const proc = session.exerciseProcedure?.[item] !== undefined ? session.exerciseProcedure[item] : ex.procedure;
                  const isCustomProc = session.exerciseProcedure?.[item] !== undefined && session.exerciseProcedure[item] !== ex.procedure;
                  return proc ? `<div style="font-size: 0.9rem; margin-top: 1rem;"><strong style="color: var(--text-dark);">Ablauf:${isCustomProc ? ' <span style="font-size: 0.75rem; color: #7e22ce; background: #f3e8ff; padding: 0.1rem 0.4rem; border-radius: 9999px; font-weight: bold;">(Für diese Einheit angepasst)</span>' : ''}</strong> <p style="color: #475569; white-space: pre-wrap; margin-top: 0.25rem;">${proc}</p></div>` : '';
                })()}
                ${(() => {
                  const coach = session.exerciseCoaching?.[item] !== undefined ? session.exerciseCoaching[item] : ex.coaching;
                  const isCustomCoach = session.exerciseCoaching?.[item] !== undefined && session.exerciseCoaching[item] !== ex.coaching;
                  return coach ? `<div style="font-size: 0.9rem; margin-top: 1rem;"><strong style="color: var(--text-dark);">Coaching:${isCustomCoach ? ' <span style="font-size: 0.75rem; color: #7e22ce; background: #f3e8ff; padding: 0.1rem 0.4rem; border-radius: 9999px; font-weight: bold;">(Für diese Einheit angepasst)</span>' : ''}</strong> <p style="color: #475569; white-space: pre-wrap; margin-top: 0.25rem;">${coach}</p></div>` : '';
                })()}

                ${session.exerciseNotes?.[item] ? `
                  <div style="background: #f0fdf4; padding: 1rem; border-radius: 0.5rem; border-left: 4px solid var(--primary); font-size: 0.9rem; margin-top: 1rem; font-style: italic;">
                    <strong>Spezifische Anweisungen für dieses Training:</strong><br>
                    ${session.exerciseNotes[item]}
                  </div>
                ` : ''}
              </div>
            `;
          }
        }
      }
    });
  }

  const cd = getCategoryDurations(session, sessionExercises);
  const totalCd = (Number(cd.aufwaermen || 0) + Number(cd.athletik || 0) + Number(cd.spielen || 0) + Number(cd.ueben || 0));

  const displayTitle = session.team ? `${session.team} – Training` : (session.title || "Trainingseinheit");

  const content = `
    <div class="main-title">${displayTitle}</div>
    <div style="margin-bottom: 2rem; color: var(--text-muted); font-size: 0.9rem;">
      Trainer: Geteilte Einheit | Stand: ${new Date().toLocaleDateString('de-DE')}
    </div>

    <div class="meta-box">
      <div>
        <div class="field-tag">Mannschaft / Team</div>
        <div class="field-value">${session.team || "—"}</div>
      </div>
      <div>
        <div class="field-tag">Datum</div>
        <div class="field-value">${session.date || "—"}</div>
      </div>
      <div>
        <div class="field-tag">Gesamtdauer</div>
        <div class="field-value">${totalMin} Minuten</div>
      </div>
      <div>
        <div class="field-tag">Elemente</div>
        <div class="field-value">${(session.exerciseIds || []).length} Übungen</div>
      </div>
      ${session.pitch ? `
      <div>
        <div class="field-tag">Platz</div>
        <div class="field-value">${session.pitch}</div>
      </div>` : ''}
      ${session.playerCount ? `
      <div>
        <div class="field-tag">Spieler</div>
        <div class="field-value">${session.playerCount}</div>
      </div>` : ''}
    </div>

    ${(session.weeklyGoal || session.periodizationLink?.weeklyGoal || session.learningGoal || session.dayFunction || session.gamePhase || session.principle || session.methodology || session.intensity || session.cognitiveLoad || session.athletics || session.goalkeeper) ? `
    <div class="card-section" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 1rem; margin-bottom: 2rem; padding: 1.25rem;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f1f5f9; padding-bottom: 0.75rem; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem;">
        <h3 class="section-title" style="margin: 0; color: #0f172a; font-size: 0.95rem; font-weight: 800; display: flex; align-items: center; gap: 0.5rem;">
          📋 Wochendramaturgie & Methodik
          ${session.periodizationLink?.calendarWeek ? `<span style="font-size: 0.75rem; font-weight: 700; color: #065f46; background: #d1fae5; padding: 0.15rem 0.5rem; border-radius: 0.25rem;">KW ${session.periodizationLink.calendarWeek}${session.periodizationLink.dayName ? ' • ' + session.periodizationLink.dayName : ''}</span>` : ''}
        </h3>
        <div style="display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap;">
          ${session.dayFunction ? `<span style="background: #0f172a; color: white; font-weight: 700; font-size: 0.75rem; padding: 0.25rem 0.6rem; border-radius: 9999px;">${session.dayFunction}</span>` : ''}
          ${session.intensity ? `<span style="background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; font-weight: 700; font-size: 0.75rem; padding: 0.25rem 0.6rem; border-radius: 9999px;">⚡ ${session.intensity}</span>` : ''}
          ${session.cognitiveLoad ? `<span style="background: #faf5ff; color: #6b21a8; border: 1px solid #e9d5ff; font-weight: 700; font-size: 0.75rem; padding: 0.25rem 0.6rem; border-radius: 9999px;">🧠 Kognitiv: ${session.cognitiveLoad}</span>` : ''}
        </div>
      </div>
      ${(session.weeklyGoal || session.periodizationLink?.weeklyGoal) ? `
      <div style="background: linear-gradient(135deg, #ecfdf5, #f0fdfa); border: 1.5px solid #a7f3d0; border-radius: 0.75rem; padding: 0.85rem 1rem; margin-bottom: 0.85rem;">
        <div style="font-size: 0.7rem; font-weight: 800; text-transform: uppercase; color: #065f46; margin-bottom: 0.25rem; letter-spacing: 0.05em;">🎯 Übergeordnetes Ziel der Woche</div>
        <div style="font-size: 0.9rem; font-weight: 700; color: #022c22; line-height: 1.45; white-space: pre-wrap;">${session.weeklyGoal || session.periodizationLink?.weeklyGoal}</div>
      </div>` : ''}
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 0.75rem;">
        ${session.gamePhase ? `
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 0.75rem; padding: 0.75rem;">
          <div style="font-size: 0.7rem; font-weight: 800; text-transform: uppercase; color: #1e40af; margin-bottom: 0.25rem;">🔄 Spielphase & Schwerpunkt</div>
          <div style="font-size: 0.85rem; font-weight: 700; color: #172554;">${session.gamePhase}</div>
        </div>` : ''}
        ${session.principle ? `
        <div style="background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 0.75rem; padding: 0.75rem;">
          <div style="font-size: 0.7rem; font-weight: 800; text-transform: uppercase; color: #3730a3; margin-bottom: 0.25rem;">🧭 Taktische Prinzipien</div>
          <div style="font-size: 0.85rem; font-weight: 700; color: #1e1b4b;">${session.principle}</div>
        </div>` : ''}
        ${session.methodology ? `
        <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 0.75rem; padding: 0.75rem;">
          <div style="font-size: 0.7rem; font-weight: 800; text-transform: uppercase; color: #92400e; margin-bottom: 0.25rem;">💡 Methodik & Spielformen</div>
          <div style="font-size: 0.85rem; font-weight: 700; color: #451a03;">${session.methodology}</div>
        </div>` : ''}
      </div>
      ${(session.videoInput || session.athletics || session.goalkeeper) ? `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.5rem; margin-top: 0.75rem;">
        ${session.videoInput ? `<div style="font-size: 0.8rem; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 0.5rem; padding: 0.5rem;"><strong>📹 Video:</strong> ${session.videoInput}</div>` : ''}
        ${session.athletics ? `<div style="font-size: 0.8rem; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 0.5rem; padding: 0.5rem;"><strong>🏃 Athletik:</strong> ${session.athletics}</div>` : ''}
        ${session.goalkeeper ? `<div style="font-size: 0.8rem; background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 0.5rem; padding: 0.5rem;"><strong>🧤 Torwart:</strong> ${session.goalkeeper}</div>` : ''}
      </div>` : ''}
      ${session.learningGoal ? `
      <div style="background: linear-gradient(135deg, #ecfdf5, #f0fdfa); border: 1.5px solid #a7f3d0; border-radius: 0.75rem; padding: 0.85rem 1rem; margin-top: 0.85rem;">
        <div style="font-size: 0.7rem; font-weight: 800; text-transform: uppercase; color: #065f46; margin-bottom: 0.25rem; letter-spacing: 0.05em;">🎯 Lernziel des Trainings</div>
        <div style="font-size: 0.9rem; font-weight: 700; color: #022c22; line-height: 1.45; white-space: pre-wrap;">${session.learningGoal}</div>
      </div>` : ''}
    </div>` : ''}

    <div class="card-section" style="background-color: #f8fafc; border: 1px solid #e2e8f0; margin-bottom: 2rem;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 0.5rem; margin-bottom: 1rem;">
        <h3 class="section-title" style="margin: 0; color: #475569; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.05em;">⏱ Geplante Brutto Trainingszeit</h3>
        <span style="background: #d1fae5; color: #065f46; font-weight: 800; font-size: 0.8rem; padding: 0.25rem 0.75rem; border-radius: 9999px;">Gesamt: ${totalCd} Min.</span>
      </div>
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.75rem; font-size: 0.85rem; @media (min-width: 640px) { grid-template-columns: repeat(4, 1fr); }">
        <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 0.5rem; padding: 0.75rem; display: flex; justify-content: space-between; align-items: center;">
          <span style="font-weight: 700; color: #92400e;">🔥 Aufwärmen</span>
          <span style="font-weight: 800; color: #78350f; background: #fef3c7; padding: 0.15rem 0.5rem; border-radius: 0.25rem;">${cd.aufwaermen || 0} Min.</span>
        </div>
        <div style="background: #f0fdf4; border: 1px solid #a7f3d0; border-radius: 0.5rem; padding: 0.75rem; display: flex; justify-content: space-between; align-items: center;">
          <span style="font-weight: 700; color: #065f46;">🏃 Athletik</span>
          <span style="font-weight: 800; color: #064e3b; background: #d1fae5; padding: 0.15rem 0.5rem; border-radius: 0.25rem;">${cd.athletik || 0} Min.</span>
        </div>
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 0.5rem; padding: 0.75rem; display: flex; justify-content: space-between; align-items: center;">
          <span style="font-weight: 700; color: #1e40af;">⚽ Spielen</span>
          <span style="font-weight: 800; color: #1e3a8a; background: #dbeafe; padding: 0.15rem 0.5rem; border-radius: 0.25rem;">${cd.spielen || 0} Min.</span>
        </div>
        <div style="background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 0.5rem; padding: 0.75rem; display: flex; justify-content: space-between; align-items: center;">
          <span style="font-weight: 700; color: #3730a3;">🎯 Üben</span>
          <span style="font-weight: 800; color: #312e81; background: #e0e7ff; padding: 0.15rem 0.5rem; border-radius: 0.25rem;">${cd.ueben || 0} Min.</span>
        </div>
      </div>
    </div>

    ${session.notes ? `
    <div class="card-section">
      <h3 class="section-title">📝 Notizen zur Trainingseinheit</h3>
      <div class="text-block">${session.notes}</div>
    </div>` : ''}

    ${session.athleticNotes ? `
    <div class="card-section" style="border-left: 4px solid #f59e0b; background-color: #fffbeb;">
      <h3 class="section-title" style="color: #b45309;">🏃 Athletiktraining</h3>
      <div class="text-block" style="color: #92400e;">${session.athleticNotes}</div>
    </div>` : ''}

    ${session.goalkeeperNotes ? `
    <div class="card-section" style="border-left: 4px solid #8b5cf6; background-color: #f5f3ff;">
      <h3 class="section-title" style="color: #6d28d9;">🧤 Torwarttraining</h3>
      <div class="text-block" style="color: #5b21b6;">${session.goalkeeperNotes}</div>
    </div>` : ''}

    <div style="margin-top: 3rem;">
      <h2 style="font-size: 1.7rem; font-weight: 800; color: var(--text-dark); border-bottom: 2px solid var(--primary); padding-bottom: 0.5rem; margin-bottom: 1rem;">
        Trainingsablauf & Ablaufsteuerung
      </h2>
      ${exercisesCardsHtml}
    </div>
  `;

  return getHtmlTemplate(session.title, content);
}

// Generates Standalone HTML for a PeriodizationPlan
export function generatePeriodizationHtml(plan: any, planExercises: Exercise[], planSessions: TrainingSession[]): string {
  let weeksHtml = '';

  if (plan.weeks && plan.weeks.length > 0) {
    plan.weeks.forEach((week: any) => {
      const pPhase = plan.phases?.find((ph: any) => ph.id === week.phaseId);
      
      let elementsList = '';
      if (week.exerciseIds && week.exerciseIds.length > 0) {
        week.exerciseIds.forEach((exId: string) => {
          const ex = planExercises.find(e => e.id === exId);
          if (ex) {
            elementsList += `<li style="font-weight: 600; color: #1e293b; margin-top: 0.25rem;">🏁 Übung: ${ex.name}</li>`;
          }
        });
      }

      if (week.sessionIds && week.sessionIds.length > 0) {
        week.sessionIds.forEach((sId: string) => {
          const ses = planSessions.find(s => s.id === sId);
          if (ses) {
            elementsList += `<li style="font-weight: 600; color: #047857; margin-top: 0.25rem;">📅 Trainingseinheit: ${ses.title}</li>`;
          }
        });
      }

      weeksHtml += `
        <div class="card-section" style="border-left: 5px solid ${pPhase?.color || 'var(--primary)'};">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed var(--border-color); padding-bottom: 0.5rem; margin-bottom: 1rem;">
            <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--text-dark);">Woche ${week.weekNumber}</h3>
            <span class="badge" style="background-color: ${pPhase?.color || 'var(--primary)'}20; color: ${pPhase?.color || 'var(--primary)'}; border-color: ${pPhase?.color || 'var(--primary)'}40;">
              Phase: ${pPhase?.name || 'Standard'}
            </span>
          </div>

          <div class="grid grid-cols-2" style="gap: 1.5rem; font-size: 0.9rem;">
            <div>
              <div class="field-tag">Taktischer Schwerpunkt</div>
              <div style="font-weight: 700; color: #1e3a8a; margin-bottom: 0.5rem;">⚽ ${week.tacticalFocus || "Keiner"}</div>
            </div>
            <div>
              <div class="field-tag">Technischer Schwerpunkt</div>
              <div style="font-weight: 700; color: #0d9488; margin-bottom: 0.5rem;">🎯 ${week.technicalFocus || "Keiner"}</div>
            </div>
            <div>
              <div class="field-tag">Physische Belastung</div>
              <div>
                <span class="badge" style="font-weight: 800; background: ${week.physicalLoad === 'High' ? '#fef2f2' : week.physicalLoad === 'Medium' ? '#fffbeb' : '#ecfdf5'}; color: ${week.physicalLoad === 'High' ? '#991b1b' : week.physicalLoad === 'Medium' ? '#92400e' : '#065f46'}; border-color: ${week.physicalLoad === 'High' ? '#fee2e2' : week.physicalLoad === 'Medium' ? '#fef3c7' : '#d1fae5'};">
                  ⚡ ${week.physicalLoad || 'Medium'}
                </span>
              </div>
            </div>
          </div>

          ${elementsList ? `
            <div style="margin-top: 1rem; border-top: 1px dotted var(--border-color); padding-top: 1rem;">
              <div class="field-tag" style="margin-bottom: 0.5rem;">Zugeordnete Inhalte</div>
              <ul style="list-style-type: none; padding-left: 0.5rem; font-size: 0.85rem;">
                ${elementsList}
              </ul>
            </div>
          ` : ''}

          ${week.notes ? `
            <div style="margin-top: 1rem; background-color: #f8fafc; border-radius: 0.5rem; padding: 0.75rem; font-size: 0.85rem; color: #334155; font-style: italic;">
              <strong>Notiz:</strong> ${week.notes}
            </div>
          ` : ''}
        </div>
      `;
    });
  }

  let phasesListHtml = '';
  if (plan.phases && plan.phases.length > 0) {
    plan.phases.forEach((phase: any) => {
      phasesListHtml += `
        <div style="border-left: 4px solid ${phase.color || 'var(--primary)'}; padding-left: 1rem; margin-bottom: 1rem;">
          <h4 style="font-weight: bold; color: var(--text-dark);">${phase.name}</h4>
          <p style="font-size: 0.8rem; color: var(--text-muted); font-weight: 500;">Woche ${phase.startWeek} bis ${phase.endWeek}</p>
          <p style="font-size: 0.85rem; color: #475569; margin-top: 0.25rem;"><span style="font-weight: 600;">Ziele:</span> ${phase.goals || 'Keine Angabe'}</p>
        </div>
      `;
    });
  }

  const content = `
    <div class="main-title">${plan.title}</div>
    <div style="margin-bottom: 2rem; color: var(--text-muted); font-size: 0.9rem;">
      Mannschaft / Team: ${plan.team || "—"} | Zeitraum: ${plan.startDate || "Start"} bis ${plan.endDate || "Ende"}
    </div>

    <div class="meta-box">
      <div>
        <div class="field-tag">Anzahl Phasen</div>
        <div class="field-value">${plan.phases?.length || 0}</div>
      </div>
      <div>
        <div class="field-tag">Anzahl Wochen</div>
        <div class="field-value">${plan.weeks?.length || 0} Wochen</div>
      </div>
      <div>
        <div class="field-tag">Zugeordnete Übungen</div>
        <div class="field-value">${planExercises.length}</div>
      </div>
      <div>
        <div class="field-tag">Zugeordnete Einheiten</div>
        <div class="field-value">${planSessions.length}</div>
      </div>
    </div>

    ${plan.description ? `
    <div class="card-section">
      <h3 class="section-title">ℹ Beschreibung</h3>
      <div class="text-block">${plan.description}</div>
    </div>` : ''}

    ${phasesListHtml ? `
    <div class="card-section">
      <h3 class="section-title">📊 Makrophasengliederung</h3>
      <div style="display: grid; grid-template-columns: 1fr; gap: 1rem; @media (min-width: 768px) { grid-template-columns: 1fr 1fr; }">
        ${phasesListHtml}
      </div>
    </div>` : ''}

    <div style="margin-top: 3rem;">
      <h2 style="font-size: 1.7rem; font-weight: 800; color: var(--text-dark); border-bottom: 2px solid var(--primary); padding-bottom: 0.5rem; margin-bottom: 1.5rem;">
        Wochenplanung (Mesoplanung)
      </h2>
      ${weeksHtml}
    </div>
  `;

  return getHtmlTemplate(plan.title, content);
}
