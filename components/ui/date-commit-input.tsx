import React, { useEffect, useRef, useState } from "react";

interface DateCommitInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  value: string;
  onCommit: (date: string) => void;
}

/**
 * Datumsfeld, das erst ein fertiges Datum meldet: sofort bei Auswahl im Kalender,
 * beim Tippen erst mit Enter oder beim Verlassen des Feldes. Übernimmt der Aufrufer
 * das Datum nicht, springt das Feld auf den bisherigen Wert zurück.
 */
export function DateCommitInput({ value, onCommit, ...props }: DateCommitInputProps) {
  const [draft, setDraft] = useState(value);
  const typing = useRef(false);

  useEffect(() => setDraft(value), [value]);

  const commit = (date: string) => {
    typing.current = false;
    if (date && date !== value) onCommit(date);
    setDraft(value);
  };

  return (
    <input
      {...props}
      type="date"
      value={draft}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit(draft);
        else if (e.key !== "Tab") typing.current = true;
      }}
      onPointerDown={() => {
        typing.current = false;
      }}
      onChange={(e) => {
        setDraft(e.target.value);
        if (!typing.current) commit(e.target.value);
      }}
      onBlur={() => commit(draft)}
    />
  );
}
