import React from "react";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  /** Buttons für den nächsten Schritt, z. B. „Neue Übung“. */
  actions?: React.ReactNode;
  /** Kompakte Variante für kleinere Karten (z. B. in der Übersicht). */
  compact?: boolean;
  className?: string;
}

/**
 * Einheitlicher Leerzustand: Symbol, Überschrift, kurze Erklärung und
 * optional ein Button, der direkt zum nächsten sinnvollen Schritt führt.
 */
export function EmptyState({ icon, title, description, actions, compact, className = "" }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center mx-auto ${
        compact ? "gap-2.5 py-6 px-4" : "gap-4 py-12 px-6"
      } ${className}`}
    >
      <div className={`bg-emerald-50 text-emerald-600 ${compact ? "p-2.5 rounded-2xl" : "p-4 rounded-2xl"}`}>
        {icon}
      </div>
      <div className="space-y-1.5 max-w-md">
        <h3 className={`font-bold text-slate-900 ${compact ? "text-sm" : "text-base"}`}>{title}</h3>
        {description && <p className="text-sm text-slate-500 leading-relaxed">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}
