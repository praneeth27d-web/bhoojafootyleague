import { Flame } from "lucide-react";

export function Streaks({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul aria-label="Active streaks" className="flex flex-wrap gap-2">
      {items.map((text) => (
        <li key={text} className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Flame className="size-3.5" aria-hidden="true" />{text}
        </li>
      ))}
    </ul>
  );
}
