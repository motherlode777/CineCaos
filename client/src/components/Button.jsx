export default function Button({
  children,
  variant = "primary",
  className = "",
  disabled,
  ...rest
}) {
  const base =
    "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold tracking-wide transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-950";
  const variants = {
    primary:
      "bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white shadow-lg shadow-fuchsia-500/30 hover:from-fuchsia-400 hover:to-indigo-500 focus:ring-fuchsia-400",
    secondary:
      "bg-slate-800 text-slate-100 hover:bg-slate-700 focus:ring-slate-500 border border-slate-700",
    ghost:
      "bg-transparent text-slate-200 hover:bg-slate-800/60 focus:ring-slate-500",
    danger:
      "bg-rose-600 text-white hover:bg-rose-500 focus:ring-rose-400",
  };
  return (
    <button
      {...rest}
      disabled={disabled}
      className={`${base} ${variants[variant] || variants.primary} ${className}`}
    >
      {children}
    </button>
  );
}
