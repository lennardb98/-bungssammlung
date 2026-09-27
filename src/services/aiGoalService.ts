export interface GoalSuggestion {
  title: string;
  fullGoal: string;
  action: string;
  behavior: string;
  situation: string;
  coachingPoints: string[];
}

export interface FormulateGoalResponse {
  suggestions: GoalSuggestion[];
  coachTip: string;
}

export interface FormulateGoalRequest {
  type: "weekly" | "session";
  roughIdea?: string;
  gamePhase?: string;
  principle?: string;
  ageGroup?: string;
  context?: string;
}

export async function requestGoalFormulation(req: FormulateGoalRequest): Promise<FormulateGoalResponse> {
  const response = await fetch("/api/ai/formulate-goal", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(req),
  });

  if (!response.ok) {
    let errMessage = "Fehler beim Aufruf der KI-Formulierungshilfe.";
    try {
      const errData = await response.json();
      if (errData?.error) errMessage = errData.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(errMessage);
  }

  const data: FormulateGoalResponse = await response.json();
  return data;
}
