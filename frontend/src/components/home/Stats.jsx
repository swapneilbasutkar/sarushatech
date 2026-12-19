const STATS = [
  { v: "13+", l: "Product segments" },
  { v: "30+", l: "Brand partners" },
  { v: "24/7", l: "Support window" },
  { v: "100%", l: "Genuine licensing" },
];

export const Stats = () => (
  <section data-testid="stats-strip" className="bg-[#0B0F17] text-white">
    <div className="mx-auto grid max-w-7xl grid-cols-2 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
      {STATS.map((s, i) => (
        <div key={s.l} className={`py-8 lg:py-10 ${i % 2 ? "pl-6" : ""} ${i > 0 ? "lg:border-l lg:border-white/10 lg:pl-8" : ""} ${i % 2 ? "border-l border-white/10" : ""} ${i > 1 ? "border-t border-white/10 lg:border-t-0" : ""}`}>
          <p className="font-display text-4xl font-bold tracking-tight sm:text-5xl" data-testid={`stat-value-${i}`}>{s.v}</p>
          <p className="mt-1 font-mono text-xs uppercase tracking-[0.16em] text-zinc-400">{s.l}</p>
        </div>
      ))}
    </div>
  </section>
);
