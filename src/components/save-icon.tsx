import icon from "@/assets/saves-icon.png.asset.json";

export function SaveIcon({ className = "size-5" }: { className?: string }) {
  return <img src={icon.url} alt="" width={24} height={24} className={`${className} shrink-0 rounded-full object-contain`} />;
}