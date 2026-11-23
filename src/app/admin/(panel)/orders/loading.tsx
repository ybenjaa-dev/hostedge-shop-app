export default function OrdersLoading() {
  return (
    <div aria-busy aria-label="Loading orders">
      <div className="skeleton mb-6 h-9 w-40" />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-24" />)}</div>
      <div className="mb-4 flex gap-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-9 w-24 rounded-full" />)}</div>
      <div className="skeleton mb-4 h-16" />
      <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-14" />)}</div>
    </div>
  );
}
