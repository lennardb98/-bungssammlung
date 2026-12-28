import React, { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { pictureSrc, type PictureSource } from "../lib/exercisePictures";

interface ExercisePictureProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  /** Übung oder einzelnes Bild einer Übung */
  of: PictureSource;
  /** In langen Listen: erst zeichnen, wenn das Bild in die Nähe des Bildschirms kommt */
  lazy?: boolean;
}

const EMPTY = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/** Bild einer Übung, gezeichnet aus den Zeichnungsdaten oder hochgeladen. */
export function ExercisePicture({ of, lazy = false, ...img }: ExercisePictureProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [visible, setVisible] = useState(!lazy);

  useEffect(() => {
    if (visible || !ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setVisible(true),
      { rootMargin: "300px" },
    );
    observer.observe(ref.current);
    // Beim Drucken müssen auch Bilder außerhalb des Bildschirms da sein
    const showForPrint = () => flushSync(() => setVisible(true));
    window.addEventListener("beforeprint", showForPrint);
    return () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", showForPrint);
    };
  }, [visible]);

  const src = useMemo(() => (visible ? pictureSrc(of) : undefined), [visible, of]);
  return <img ref={ref} {...img} src={visible ? src : EMPTY} />;
}
