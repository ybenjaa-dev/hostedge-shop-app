export default function PushLoading() {
  return (
    <div aria-busy aria-label="Loading">
      <div className="mb-6 flex items-end justify-between gap-3"><div className="space-y-2"><div className="skeleton h-9 w-64" /><div className="skeleton h-4 w-80 max-w-full" /></div><div className="skeleton h-11 w-44" /></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-24" />)}</div>
      <div className="card mt-6 space-y-3 p-5">
        <div className="skeleton h-6 w-24" />
        <div className="skeleton h-14" />
        {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-14" />)}
      </div>
    </div>
  );
}
