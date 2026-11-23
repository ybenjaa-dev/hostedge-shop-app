export default function OrderLoading() {
  return (
    <div aria-busy aria-label="Loading order">
      <div className="skeleton mb-3 h-5 w-20" />
      <div className="skeleton mb-6 h-9 w-64" />
      <div className="grid gap-5 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-5"><div className="skeleton h-64" /><div className="skeleton h-32" /><div className="skeleton h-72" /></div>
        <div className="space-y-5"><div className="skeleton h-72" /><div className="skeleton h-48" /></div>
      </div>
    </div>
  );
}
