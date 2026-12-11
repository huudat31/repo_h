export default function ShowroomLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10" role="status">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Showroom 3D</h1>
      <p className="text-base text-slate-600">Đang tải sản phẩm trưng bày…</p>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,23rem)]" aria-hidden="true">
        <div className="aspect-[6/5] min-h-[230px] rounded-xl bg-slate-100 motion-safe:animate-pulse sm:aspect-[7/5] md:aspect-[8/5]" />
        <div className="min-h-56 rounded-xl bg-slate-100 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
