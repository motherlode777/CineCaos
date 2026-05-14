export default function Card({
  imageUrl,
  promptText,
  author,
  votes,
  highlighted,
  dimmed,
  onClick,
  disabled,
  badge,
  className = "",
}) {
  const clickable = Boolean(onClick) && !disabled;
  return (
    <div
      onClick={clickable ? onClick : undefined}
      className={`group relative rounded-2xl overflow-hidden border bg-slate-900/60 backdrop-blur transition shadow-xl ${
        highlighted
          ? "border-amber-400 ring-4 ring-amber-400/50 shadow-amber-400/30"
          : "border-slate-700/80"
      } ${dimmed ? "opacity-60" : ""} ${
        clickable ? "cursor-pointer hover:-translate-y-1 hover:border-fuchsia-400/80" : ""
      } ${disabled ? "cursor-not-allowed" : ""} ${className}`}
    >
      {badge && (
        <div className="absolute top-2 left-2 z-10 px-2 py-1 rounded-md text-xs font-semibold bg-slate-950/80 border border-slate-700 backdrop-blur">
          {badge}
        </div>
      )}
      <div className="aspect-square w-full bg-slate-800 relative overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={promptText || "cena"}
            className="w-full h-full object-cover transition group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-500 text-sm">
            sem imagem
          </div>
        )}
        {typeof votes === "number" && (
          <div className="absolute bottom-2 right-2 px-2 py-1 rounded-md text-xs font-bold bg-slate-950/80 border border-slate-700 text-amber-300">
            {votes} voto{votes === 1 ? "" : "s"}
          </div>
        )}
      </div>
      <div className="p-3 text-sm">
        <p className="text-slate-200 line-clamp-4 min-h-[3.5rem]">
          {promptText || <span className="italic text-slate-500">(sem prompt)</span>}
        </p>
        {author && (
          <p className="mt-2 text-xs uppercase tracking-wider text-fuchsia-300">
            por {author.name}
          </p>
        )}
      </div>
    </div>
  );
}
