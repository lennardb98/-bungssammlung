import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// „text-2xs“ ist eine eigene Schriftgröße (siehe src/index.css)
const twMerge = extendTailwindMerge({ extend: { theme: { text: ["2xs"] } } })

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
