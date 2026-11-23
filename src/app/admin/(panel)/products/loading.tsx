export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading products">
      <div className="mb-4 flex items-center justify-between gap-3"><div className="skeleton h-8 w-40 rounded-lg" /><div className="skeleton h-9 w-32 rounded-lg" /></div>
      <div className="mb-3 flex gap-2">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-8 w-24 rounded-full" />)}</div>
      <div className="skeleton mb-4 h-16 w-full rounded-2xl" />
      <div className="dt-card divide-y divide-line">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="flex items-center gap-3 p-3"><div className="skeleton size-11 rounded-lg" /><div className="skeleton h-4 w-1/3 rounded" /><div className="skeleton ms-auto h-4 w-20 rounded" /></div>)}</div>
    </div>
  );
}
