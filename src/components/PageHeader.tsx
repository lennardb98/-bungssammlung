import React from "react";

interface PageHeaderProps {
  /** Seitentitel – entspricht dem Namen im Menü. */
  title: React.ReactNode;
  /** Kurze Erklärung unter dem Titel. */
  description?: React.ReactNode;
  /** Symbol links neben dem Titel (gleiches Symbol wie im Menü). */
  icon?: React.ReactNode;
  /** Kleine Zeile über dem Titel, z. B. Team oder Status. */
  eyebrow?: React.ReactNode;
  /** Buttons rechts oben; die Hauptaktion steht immer ganz rechts. */
  actions?: React.ReactNode;
  /** Zusätzlicher Inhalt unterhalb der Titelzeile (z. B. Filter). */
  children?: React.ReactNode;
  className?: string;
}

/**
 * Einheitlicher Seitenkopf für alle Bereiche der App:
 * weiße Karte, Titel wie im Menü, kurze Beschreibung, Aktionen rechts.
 */
export function PageHeader({ title, description, icon, eyebrow, actions, children, className = "" }: PageHeaderProps) {
  return (
    <header className={`print:hidden bg-white rounded-2xl border border-slate-200/80 shadow-2xs px-4 py-4 sm:px-5 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0 [&_svg]:w-5 [&_svg]:h-5">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            {eyebrow && <div className="text-xs font-medium text-slate-500 mb-0.5">{eyebrow}</div>}
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">{title}</h1>
            {description && <p className="text-sm text-slate-500 mt-0.5 leading-snug">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0">{actions}</div>}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </header>
  );
}
