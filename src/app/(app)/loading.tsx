export default function Loading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Chargement">
      <div className="h-9 w-64 rounded-lg bg-line" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-[14px] bg-line/70" />)}</div>
      <div className="h-72 rounded-[14px] bg-line/70" />
    </div>
  );
}
