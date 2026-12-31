/**
 * Gemeinsame Einheit für Wochenplan und Kalender.
 *
 * Eine Einheit gibt es nur einmal: als Dokument in `sessions`. Ein Tag im Wochenplan verweist mit
 * `unitId` darauf, und seine Inhalte werden beim Lesen aus der Einheit übernommen. Wochentag und KW
 * ergeben sich immer aus dem Datum der Einheit.
 *
 * Alt-Daten: Tage ohne `unitId`, deren Inhalte der Einheit widersprechen, bleiben unverändert.
 * Tage, die mit ihrer Einheit übereinstimmen, gelten beim Lesen bereits als gemeinsame Einheit.
 *
 * Diese Datei enthält nur reine Funktionen (ohne Datenbank), siehe tests/sharedUnit.test.ts.
 */
import type { MesoWeek, PeriodizationPlan, TrainingSession, WeeklyTrainingDay } from "../../types";
import {
  GERMAN_WEEKDAY_NAMES,
  addDaysIso,
  formatDateGerman,
  getISOWeekNumber,
  getMondayIso,
  getWeekMondayIso,
  weekdayOffset,
} from "./dateUtils";

type Unit = Partial<TrainingSession> & { id?: string };
type SessionUpdates = Record<string, unknown>;

export interface UnitDifference {
  field: string;
  label: string;
  sessionValue: string;
  periodizationValue: string;
}

const isEmpty = (v: unknown) => v === undefined || v === null || ["", "-"].includes(String(v).trim());

const LOAD_SYNONYMS: Record<string, string> = { low: "niedrig", medium: "mittel", high: "hoch" };

interface UnitField {
  key: string;
  label: string;
  fromDay: (d: WeeklyTrainingDay) => unknown;
  fromUnit: (s: Unit) => unknown;
  toDay: (value: any, day: WeeklyTrainingDay) => Partial<WeeklyTrainingDay>;
  toUnit: (value: any) => SessionUpdates;
  normalize?: (value: string) => string;
}

const sameKey = (key: string, label: string, normalize?: (value: string) => string): UnitField => ({
  key,
  label,
  fromDay: (d) => (d as any)[key],
  fromUnit: (s) => (s as any)[key],
  toDay: (v) => ({ [key]: v }) as Partial<WeeklyTrainingDay>,
  toUnit: (v) => ({ [key]: v }),
  normalize,
});

/** Alle Felder, die Wochenplan und Kalender gemeinsam haben. */
const UNIT_FIELDS: UnitField[] = [
  {
    ...sameKey("learningGoal", "Tagesschwerpunkt / Lernziel"),
    fromDay: (d) => d.learningGoal || d.dailyGoal || d.focus,
    toDay: (v) => ({ learningGoal: v, dailyGoal: v, focus: v }),
  },
  { ...sameKey("dayFunction", "Trainingsfunktion"), toDay: (v) => ({ dayFunction: v, mdType: v }) },
  sameKey("gamePhase", "Spielphase"),
  sameKey("principle", "Taktisches Prinzip"),
  sameKey("methodology", "Methodik"),
  sameKey("individualization", "Individualisierung"),
  sameKey("intensity", "Belastungssteuerung"),
  sameKey("cognitiveLoad", "Kognitive Belastung", (v) => LOAD_SYNONYMS[v.toLowerCase()] || v.toLowerCase()),
  {
    ...sameKey("durationMinutes", "Dauer (Minuten)"),
    fromDay: (d) => Number(d.durationMinutes) || "",
    fromUnit: (s) => Number(s.durationMinutes) || "",
    toDay: (v) => ({ durationMinutes: Number(v) || 0 }),
    toUnit: (v) => ({ durationMinutes: Number(v) || 0 }),
  },
  sameKey("videoInput", "Videoanalyse"),
  sameKey("coachTeam", "Trainerteam"),
  {
    ...sameKey("athletics", "Athletik"),
    fromDay: (d) => d.athletics || d.specialistInput,
    toDay: (v) => ({ athletics: v, specialistInput: v }),
    toUnit: (v) => ({ athletics: v, athleticNotes: v }),
  },
  { ...sameKey("goalkeeper", "Torwart"), toUnit: (v) => ({ goalkeeper: v, goalkeeperNotes: v }) },
  sameKey("playerCount", "Spieleranzahl"),
  sameKey("pitch", "Platz"),
  sameKey("notes", "Notizen"),
];

const comparable = (f: UnitField, v: unknown) => {
  if (isEmpty(v)) return "";
  const text = String(v).trim();
  return f.normalize ? f.normalize(text) : text;
};

const normTeam = (team?: string | null) => (team || "").trim().toLowerCase();

const sameTeam = (plan: { team?: string }, session: Unit) => {
  const team = normTeam(plan.team);
  return team !== "" && team !== "all" && team === normTeam(session.team);
};

const unique = (ids: (string | undefined)[]) => Array.from(new Set(ids.filter(Boolean))) as string[];

/** Felder, in denen Tag und Einheit beide etwas stehen haben, aber Verschiedenes. */
export function compareUnitWithDay(day: WeeklyTrainingDay, session: Unit): UnitDifference[] {
  const differences: UnitDifference[] = [];
  for (const f of UNIT_FIELDS) {
    const planValue = comparable(f, f.fromDay(day));
    const unitValue = comparable(f, f.fromUnit(session));
    if (planValue && unitValue && planValue !== unitValue) {
      differences.push({
        field: f.key,
        label: f.label,
        sessionValue: String(f.fromUnit(session)),
        periodizationValue: String(f.fromDay(day)),
      });
    }
  }
  if (day.type === "rest" && session.type !== "rest") {
    differences.push({
      field: "type",
      label: "Tagestyp (Wochendramaturgie)",
      sessionValue: "Trainingseinheit geplant",
      periodizationValue: "Ruhetag / Frei (Pause)",
    });
  } else if (!isEmpty(session.type) && !isEmpty(day.type) && session.type !== day.type) {
    differences.push({
      field: "type",
      label: "Tagestyp (Wochendramaturgie)",
      sessionValue: String(session.type),
      periodizationValue: day.type,
    });
  }
  return differences;
}

/** Leerer, freier Tag – Datum und Wochentag bleiben. */
export function clearDay(day: WeeklyTrainingDay, removedId?: string): WeeklyTrainingDay {
  return {
    id: day.id,
    dayName: day.dayName,
    ...(day.date ? { date: day.date } : {}),
    type: "rest",
    focus: "",
    learningGoal: "",
    intensity: "" as WeeklyTrainingDay["intensity"],
    durationMinutes: 0,
    notes: "",
    sessionIds: (day.sessionIds || []).filter((id) => id !== removedId),
  };
}

/**
 * Tag mit den Inhalten der Einheit. `keepFilled`: Leere Felder der Einheit überschreiben den Tag
 * nicht (für Tage, die bisher noch nicht fest zur Einheit gehörten).
 */
function dayFromUnit(day: WeeklyTrainingDay, session: Unit & { id: string }, keepFilled: boolean): WeeklyTrainingDay {
  const next: WeeklyTrainingDay = { ...day, unitId: session.id };
  for (const f of UNIT_FIELDS) {
    const value = f.fromUnit(session);
    const stored = (session as any)[f.key];
    if (stored === undefined || stored === null) continue;
    if (keepFilled && isEmpty(value) && !isEmpty(f.fromDay(day))) continue;
    if (comparable(f, value) === comparable(f, f.fromDay(day))) continue;
    Object.assign(next, f.toDay(value, day));
  }
  if (!isEmpty(session.type)) next.type = session.type as WeeklyTrainingDay["type"];
  else if (!day.type || day.type === "rest" || day.type === "other") next.type = "training";
  next.sessionIds = unique([...(day.sessionIds || []), session.id]);
  return next;
}

export interface UnitIndex {
  byId: Map<string, TrainingSession>;
  byTeamDate: Map<string, TrainingSession[]>;
  /** false, solange die Liste nur aus dem Zwischenspeicher kommt und Einheiten fehlen können */
  complete: boolean;
}

const teamDateKey = (team: string | undefined, date: string | undefined) => `${normTeam(team)}|${(date || "").trim()}`;

export function indexUnits(sessions: Iterable<TrainingSession>, complete = true): UnitIndex {
  const byId = new Map<string, TrainingSession>();
  const byTeamDate = new Map<string, TrainingSession[]>();
  for (const s of sessions) {
    byId.set(s.id, s);
    if (!s.date) continue;
    const key = teamDateKey(s.team, s.date);
    byTeamDate.set(key, [...(byTeamDate.get(key) || []), s]);
  }
  byTeamDate.forEach((list) => list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));
  return { byId, byTeamDate, complete };
}

const allDays = (plan: { weeks?: MesoWeek[] }) => (plan.weeks || []).flatMap((w) => w.trainingDays || []);

/** Setzt in jeden Plantag die Inhalte seiner Einheit ein. Die Tage müssen bereits ein Datum haben. */
export function applyUnitsToPlan<P extends PeriodizationPlan>(plan: P, units: UnitIndex): P {
  const team = normTeam(plan.team);
  if (!team || team === "all" || !plan.weeks) return plan;

  const markedAt = new Map<string, Set<string>>();
  for (const d of allDays(plan)) {
    if (d.unitId) markedAt.set(d.unitId, (markedAt.get(d.unitId) || new Set()).add(d.date || ""));
  }

  const weeks = plan.weeks.map((week) => {
    const trainingDays = week.trainingDays?.map((original) => {
      let day = original;
      const here = day.date ? units.byTeamDate.get(teamDateKey(plan.team, day.date)) || [] : [];
      let owner = here.find((s) => s.id === day.unitId);
      let adopted = false;
      let emptied = false;

      if (!owner && day.unitId) {
        // Einheit wurde verschoben oder gelöscht. Fehlt sie nur im Zwischenspeicher, bleibt die Kopie stehen.
        if (!units.byId.has(day.unitId) && !units.complete) return day;
        day = clearDay(day, day.unitId);
        emptied = true;
      }
      // Einheit kam von einem anderen Tag dieses Plans hierher
      if (!owner) owner = here.find((s) => markedAt.has(s.id) && !markedAt.get(s.id)!.has(day.date || ""));
      if (!owner) {
        owner = emptied ? here[0] : here.find((s) => compareUnitWithDay(day, s).length === 0);
        adopted = !!owner && !emptied;
      }
      if (owner) day = dayFromUnit(day, owner, adopted);

      const sessionIds = unique([...(day.sessionIds || []), ...here.map((s) => s.id)]).filter(
        (id) => !markedAt.has(id) || !units.byId.has(id) || here.some((s) => s.id === id)
      );
      if (sessionIds.join() !== (day.sessionIds || []).join()) day = { ...day, sessionIds };
      return day;
    });
    if (!trainingDays) return week;
    const inWeek = new Set(trainingDays.flatMap((d) => d.sessionIds || []));
    const sessionIds = unique([
      ...(week.sessionIds || []).filter((id) => !markedAt.has(id) || inWeek.has(id)),
      ...trainingDays.map((d) => d.unitId),
    ]);
    return { ...week, trainingDays, sessionIds };
  });
  return { ...plan, weeks };
}

/** Legt eine vorhandene Einheit auf einen Tag. Das neue Datum der Einheit wird beim Speichern mitgeschrieben. */
export function attachUnitToDay(plan: PeriodizationPlan, dayId: string, session: TrainingSession): PeriodizationPlan {
  return {
    ...plan,
    weeks: plan.weeks.map((w) => ({
      ...w,
      trainingDays: w.trainingDays?.map((d) => {
        if (d.id !== dayId) return detachUnit(d, session.id, session);
        if (d.unitId) return { ...d, sessionIds: unique([...(d.sessionIds || []), session.id]) };
        return dayFromUnit(d, session, true);
      }),
    })),
  };
}

/** Einheiten an diesem Tag, die (noch) nicht gemeinsam geführt werden und vom Plan abweichen. */
export function getDivergingUnits(day: WeeklyTrainingDay, daySessions: TrainingSession[]): TrainingSession[] {
  if (day.unitId) return [];
  return daySessions.filter((s) => compareUnitWithDay(day, s).length > 0);
}

/** Einheit mit den Werten ergänzen, die bisher nur im Wochenplan standen. */
export function fillUnitFromDay(session: Unit, day: WeeklyTrainingDay): SessionUpdates {
  const updates: SessionUpdates = {};
  for (const f of UNIT_FIELDS) {
    const planValue = f.fromDay(day);
    if (isEmpty(f.fromUnit(session)) && !isEmpty(planValue)) Object.assign(updates, f.toUnit(planValue));
  }
  if (isEmpty(session.type) && day.type) updates.type = day.type;
  return updates;
}

/**
 * Texte, die bei einer älteren Einheit bisher nur im Wochenplan stehen. Sie dürfen nicht verloren gehen,
 * wenn die Einheit im Kalender gespeichert und dabei zur einzigen Quelle wird.
 */
export function rescuePlanTexts(plans: PeriodizationPlan[], previous: Unit, data: Unit): SessionUpdates {
  const day = plans
    .filter((p) => sameTeam(p, previous))
    .flatMap(allDays)
    .find((d) => d.date === previous.date && !d.unitId && compareUnitWithDay(d, previous).length === 0);
  if (!day) return {};
  const missing = fillUnitFromDay({ ...previous, ...data }, day);
  // Was der Trainer gerade bewusst geleert hat, stand schon vorher in der Einheit
  return Object.fromEntries(Object.entries(missing).filter(([key]) => isEmpty((previous as any)[key])));
}

/** Wochenziel aus dem Plan, leer wenn keins eingetragen ist */
export const weekGoal = (w?: MesoWeek) => w?.weeklyGoalDetails?.goalDescription || w?.learningGoal || w?.tacticalFocus || "";

/** Verknüpfung der Einheit zum Plan – immer aus dem Tag abgeleitet, an dem sie liegt. */
export function buildUnitLink(plan: { id: string }, week: MesoWeek, day: WeeklyTrainingDay) {
  const kw = (day.date && getISOWeekNumber(day.date)) || week.calendarWeek;
  return {
    planId: plan.id,
    weekId: week.id,
    dayId: day.id,
    weekNumber: week.weekNumber,
    dayName: day.dayName,
    ...(kw ? { calendarWeek: String(kw) } : {}),
    weeklyGoal: weekGoal(week),
  };
}

function retitle(title: string | undefined, oldDate: string | undefined, newDate: string): string | undefined {
  if (!title || !oldDate) return undefined;
  let next = title.split(formatDateGerman(oldDate)).join(formatDateGerman(newDate)).split(oldDate).join(newDate);
  const dayNameOf = (iso: string) => {
    const monday = getMondayIso(iso);
    return GERMAN_WEEKDAY_NAMES.find((_, i) => addDaysIso(monday, i) === iso) || "";
  };
  const oldName = dayNameOf(oldDate);
  if (oldName && next.startsWith(`${oldName} – `)) next = dayNameOf(newDate) + next.slice(oldName.length);
  return next !== title ? next : undefined;
}

/**
 * Welche Einheiten müssen mitgeschrieben werden, wenn der Plan gespeichert wird?
 * Verglichen wird mit `base` (Stand vor der Bearbeitung): Nur was im Wochenplan wirklich geändert
 * wurde, landet in der Einheit. `isMarked`: gehört die Einheit in der Datenbank schon fest zum Plan?
 */
export function computeUnitUpdates(
  base: PeriodizationPlan | null | undefined,
  next: PeriodizationPlan,
  units: Map<string, TrainingSession>,
  isMarked: (sessionId: string) => boolean = () => true
): Map<string, SessionUpdates> {
  const result = new Map<string, SessionUpdates>();
  const add = (id: string, updates: SessionUpdates) => {
    if (Object.keys(updates).length) result.set(id, { ...(result.get(id) || {}), ...updates });
  };
  const baseDays = (base?.weeks || []).flatMap((week) => (week.trainingDays || []).map((day) => ({ week, day })));
  const refersTo = (d: WeeklyTrainingDay, id: string) => d.unitId === id || !!d.sessionIds?.includes(id);

  for (const week of next.weeks || []) {
    for (const day of week.trainingDays || []) {
      for (const id of unique([day.unitId, ...(day.sessionIds || [])])) {
        const session = units.get(id);
        if (!session || !day.date) continue;
        const sources = baseDays.filter((b) => refersTo(b.day, id));
        if (sources.some((b) => b.day.date === day.date)) continue;
        const source = sources.find((b) => b.day.id === day.id);
        // Mit dem Tag umgezogen – oder neu auf diesen Tag gelegt. Veraltete Verweise (Einheit liegt längst
        // an einem anderen Datum) verschieben die Einheit nicht.
        const moved = source ? session.date === source.day.date : session.date !== day.date;
        if (!moved) continue;
        const title = retitle(session.title, session.date, day.date);
        const link = buildUnitLink(next, week, day);
        add(id, { date: day.date, periodizationLink: link, weeklyGoal: link.weeklyGoal, ...(title ? { title } : {}) });
      }

      const unit = day.unitId ? units.get(day.unitId) : undefined;
      if (!unit) continue;
      const owned = baseDays.filter((b) => b.day.unitId === unit.id);
      const before = owned.find((b) => b.day.id === day.id) || owned[0];
      if (!isMarked(unit.id)) add(unit.id, fillUnitFromDay(unit, day));
      if (!before) continue;
      for (const f of UNIT_FIELDS) {
        const value = f.fromDay(day);
        if (comparable(f, value) !== comparable(f, f.fromDay(before.day))) add(unit.id, f.toUnit(value ?? ""));
      }
      if (day.type !== before.day.type) add(unit.id, { type: day.type });
      const goal = weekGoal(week);
      if (before.week.id === week.id && goal && goal !== weekGoal(before.week)) add(unit.id, { weeklyGoal: goal });
    }
  }
  return result;
}

/** Entfernt Verweise auf Einheiten aus Vorlagen – Vorlagen enthalten nur Inhalte, nie Termine. */
export function stripUnitRefs(days: WeeklyTrainingDay[]): WeeklyTrainingDay[] {
  return days.map(({ unitId: _unitId, sessionIds: _sessionIds, ...rest }) => rest);
}

/** Vorlage auf eine Woche anwenden. Tage, an denen eine Einheit steht, bleiben unverändert. */
export function mergeTemplateDays(template: WeeklyTrainingDay[], existing: WeeklyTrainingDay[]): WeeklyTrainingDay[] {
  const used = new Set<WeeklyTrainingDay>();
  const merged = stripUnitRefs(template).map((t, i) => {
    const offset = weekdayOffset(t.dayName);
    const current = (offset >= 0 && existing.find((d) => weekdayOffset(d.dayName) === offset)) || existing[i];
    if (current && !used.has(current)) {
      used.add(current);
      if (current.unitId) return current;
    }
    return {
      ...t,
      id: current?.id || `day-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      dayName: t.dayName || current?.dayName || `Tag ${i + 1}`,
      date: current?.date || t.date,
      sessionIds: current?.sessionIds || [],
    };
  });
  const missing = existing.filter((d) => d.unitId && !used.has(d));
  return sortDays([...merged, ...missing]);
}

const sortDays = (days: WeeklyTrainingDay[]) =>
  days
    .map((day, i) => ({ day, i, offset: weekdayOffset(day.dayName) }))
    .sort((a, b) => (a.offset < 0 || b.offset < 0 ? a.i - b.i : a.offset - b.offset || a.i - b.i))
    .map((x) => x.day);

/** Verschiebt den Inhalt eines Tages auf ein anderes Datum im Plan (die beiden Tage tauschen). */
export function moveDayToDate(plan: PeriodizationPlan, weekId: string, dayId: string, date: string): PeriodizationPlan | null {
  const source = plan.weeks.find((w) => w.id === weekId)?.trainingDays?.find((d) => d.id === dayId);
  const target = allDays(plan).find((d) => d.date === date);
  if (!source || !target) return null;
  if (source === target) return plan;
  const at = (content: WeeklyTrainingDay, slot: WeeklyTrainingDay) => ({ ...content, dayName: slot.dayName, date: slot.date });
  return {
    ...plan,
    weeks: plan.weeks.map((w) => ({
      ...w,
      trainingDays: w.trainingDays?.map((d) => (d === source ? at(target, source) : d === target ? at(source, target) : d)),
    })),
  };
}

function detachUnit(day: WeeklyTrainingDay, id: string, previous?: Unit | null): WeeklyTrainingDay {
  if (day.unitId === id) return clearDay(day, id);
  const referenced = !!day.sessionIds?.includes(id);
  const wasHere = !!previous?.date && previous.date === day.date;
  if (!day.unitId && wasHere && compareUnitWithDay(day, previous!).length === 0) return clearDay(day, id);
  return referenced ? { ...day, sessionIds: day.sessionIds!.filter((x) => x !== id) } : day;
}

/** Nimmt eine gelöschte Einheit aus dem Plan. Abweichende Alt-Tage behalten ihren Text. */
export function removeUnitFromPlan(plan: PeriodizationPlan, id: string, previous?: Unit | null): PeriodizationPlan {
  const before = previous && sameTeam(plan, previous) ? previous : null;
  return changedOnly(plan, {
    ...plan,
    weeks: (plan.weeks || []).map((w) => ({
      ...w,
      ...(w.sessionIds ? { sessionIds: w.sessionIds.filter((x) => x !== id) } : {}),
      ...(w.trainingDays ? { trainingDays: w.trainingDays.map((d) => detachUnit(d, id, before)) } : {}),
    })),
  });
}

const changedOnly = (before: PeriodizationPlan, after: PeriodizationPlan) =>
  JSON.stringify(before) === JSON.stringify(after) ? before : after;

function createWeekForUnit(plan: PeriodizationPlan, session: Unit): MesoWeek {
  const monday = getMondayIso(session.date);
  const kw = getISOWeekNumber(monday) || 1;
  // Das ISO-Jahr ist das Jahr des Donnerstags – sonst bekäme KW 1 am Jahreswechsel eine falsche Kennung
  const isoYear = addDaysIso(monday, 3).slice(0, 4);
  const goal = session.weeklyGoal || `KW ${kw}`;
  const teamSlug = (plan.team || "team").toLowerCase().replace(/[^a-z0-9]/g, "-");
  const id = `week-${isoYear}-KW${kw}-${teamSlug}`;
  return {
    id: plan.weeks.some((w) => w.id === id) ? `${id}-${Date.now()}` : id,
    weekNumber: Math.max(0, ...plan.weeks.map((w) => w.weekNumber || 0)) + 1,
    phaseId: plan.phases?.[0]?.id || "phase-1",
    calendarWeek: kw,
    dateRange: `${formatDateGerman(monday)} - ${formatDateGerman(addDaysIso(monday, 6))}`,
    learningGoal: goal,
    tacticalFocus: goal,
    technicalFocus: "Technik- & Handlungsschnelligkeit",
    gamePhase: session.gamePhase || "",
    principle: session.principle || "",
    physicalLoad: "Medium",
    notes: "",
    exerciseIds: [],
    sessionIds: [],
    trainingDays: GERMAN_WEEKDAY_NAMES.map((dayName, i) => {
      const date = addDaysIso(monday, i);
      return { ...clearDay({ id: `day-${date}-${i}`, dayName, date } as WeeklyTrainingDay), dayFunction: "" };
    }),
  };
}

export interface PlaceUnitOptions {
  previous?: Unit | null;
  /** false: „Beides beibehalten“ – Inhalte des Tages nicht anfassen */
  updateContent?: boolean;
  /** Leere Felder der Einheit lassen vorhandene Plantexte stehen */
  keepFilled?: boolean;
  isUnitAt?: (sessionId: string, date: string) => boolean;
}

/** Trägt eine im Kalender gespeicherte Einheit in den Plan ihrer Mannschaft ein. */
export function placeUnitInPlan(
  plan: PeriodizationPlan,
  session: Unit & { id: string },
  { previous, updateContent = true, keepFilled = false, isUnitAt = () => false }: PlaceUnitOptions = {}
): { plan: PeriodizationPlan; week?: MesoWeek; day?: WeeklyTrainingDay } {
  const belongs = sameTeam(plan, session) && !!session.date;
  const before = previous && sameTeam(plan, previous) ? previous : null;
  const monday = belongs ? getMondayIso(session.date) : "";

  let weeks = (plan.weeks || []).map((w) => ({
    ...w,
    ...(w.trainingDays
      ? { trainingDays: w.trainingDays.map((d) => (belongs && d.date === session.date ? d : detachUnit(d, session.id, before))) }
      : {}),
  }));

  if (!belongs) {
    const cleaned = weeks.map((w) => ({ ...w, ...(w.sessionIds ? { sessionIds: w.sessionIds.filter((x) => x !== session.id) } : {}) }));
    return { plan: changedOnly(plan, { ...plan, weeks: cleaned }) };
  }

  // Bei doppelten Alt-Wochen gewinnt der Tag, der schon zur Einheit gehört
  const candidates = weeks.filter((w) => getWeekMondayIso(w, plan.startDate) === monday);
  const refers = (w: MesoWeek, test: (d: WeeklyTrainingDay) => boolean) => !!w.trainingDays?.some((d) => d.date === session.date && test(d));
  let target =
    candidates.find((w) => refers(w, (d) => d.unitId === session.id)) ||
    candidates.find((w) => refers(w, (d) => !!d.sessionIds?.includes(session.id))) ||
    candidates[0];

  if (!target) {
    if (!updateContent) return { plan: changedOnly(plan, { ...plan, weeks }) };
    target = createWeekForUnit({ ...plan, weeks }, session);
    weeks = [...weeks, target];
  }

  const offset = GERMAN_WEEKDAY_NAMES.findIndex((_, i) => addDaysIso(monday, i) === session.date);
  let days = target.trainingDays || [];
  if (!days.some((d) => d.date === session.date)) {
    const slot = { id: `day-${session.date}-${offset}`, dayName: GERMAN_WEEKDAY_NAMES[offset], date: session.date } as WeeklyTrainingDay;
    days = sortDays([...days, clearDay(slot)]);
  }

  let placed: WeeklyTrainingDay | undefined;
  days = days.map((d) => {
    if (d.date !== session.date || placed) return d;
    const otherUnit = d.unitId && d.unitId !== session.id && isUnitAt(d.unitId, session.date!);
    if (!updateContent || otherUnit) {
      const { unitId, ...rest } = d;
      const keep = otherUnit ? { unitId } : {};
      placed = { ...rest, ...keep, sessionIds: unique([...(d.sessionIds || []), session.id]) };
    } else {
      placed = dayFromUnit(d, session, keepFilled && !d.unitId);
    }
    return placed;
  });

  const goal = (session.weeklyGoal || "").trim();
  const goalChanged = updateContent && goal !== "" && goal !== (previous?.weeklyGoal || "").trim() && goal !== weekGoal(target);
  const week: MesoWeek = {
    ...target,
    trainingDays: days,
    sessionIds: unique([...(target.sessionIds || []), session.id]),
    ...(goalChanged
      ? {
          learningGoal: goal,
          tacticalFocus: goal,
          weeklyGoalDetails: { principles: [], ...(target.weeklyGoalDetails || {}), goalDescription: goal },
        }
      : {}),
  };
  weeks = weeks.map((w) =>
    w.id === target!.id ? week : w.sessionIds?.includes(session.id) ? { ...w, sessionIds: w.sessionIds.filter((x) => x !== session.id) } : w
  );
  return { plan: changedOnly(plan, { ...plan, weeks }), week, day: placed };
}
