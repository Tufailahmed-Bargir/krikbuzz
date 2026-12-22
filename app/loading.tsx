export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading match"
      className="mx-auto max-w-6xl space-y-6 px-3 py-4 sm:px-6"
    >
      <div className="skeleton h-11 w-40" />
      <div className="skeleton h-105 rounded-4xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="skeleton h-72 rounded-3xl" />
        <div className="skeleton h-72 rounded-3xl" />
      </div>
    </main>
  );
}
