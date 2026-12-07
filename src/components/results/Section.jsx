export function SectionCard({ title, description, children, right }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          {description && <p className="mt-1 max-w-2xl text-sm text-navy-500">{description}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function NoneFound({ children }) {
  return <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-navy-500">{children}</p>;
}
