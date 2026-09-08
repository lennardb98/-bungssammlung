import * as React from "react";
import { cn } from "@/lib/utils";

export interface AutoResizeInputProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "rows"> {
  minRows?: number;
  maxRows?: number;
  preventEnterNewlines?: boolean;
}

export const AutoResizeInput = React.forwardRef<HTMLTextAreaElement, AutoResizeInputProps>(
  (
    {
      className,
      minRows = 1,
      maxRows = 10,
      preventEnterNewlines = true,
      value,
      onChange,
      onKeyDown,
      ...props
    },
    forwardedRef
  ) => {
    const internalRef = React.useRef<HTMLTextAreaElement | null>(null);

    const setRefs = React.useCallback(
      (node: HTMLTextAreaElement | null) => {
        internalRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          (forwardedRef as React.MutableRefObject<HTMLTextAreaElement | null>).current = node;
        }
      },
      [forwardedRef]
    );

    const adjustHeight = React.useCallback(() => {
      const el = internalRef.current;
      if (!el) return;
      el.style.height = "auto";
      const scrollHeight = el.scrollHeight;
      el.style.height = `${scrollHeight}px`;
    }, []);

    React.useLayoutEffect(() => {
      adjustHeight();
    }, [value, adjustHeight]);

    React.useEffect(() => {
      const handleResize = () => adjustHeight();
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }, [adjustHeight]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (preventEnterNewlines && e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.currentTarget.blur();
      }
      onKeyDown?.(e);
    };

    return (
      <textarea
        ref={setRefs}
        data-slot="auto-resize-input"
        rows={minRows}
        value={value}
        onChange={(e) => {
          adjustHeight();
          onChange?.(e);
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          "w-full resize-none overflow-hidden transition-all bg-transparent focus:outline-none field-sizing-content",
          className
        )}
        style={{
          fieldSizing: "content",
        } as React.CSSProperties}
        {...props}
      />
    );
  }
);

AutoResizeInput.displayName = "AutoResizeInput";
