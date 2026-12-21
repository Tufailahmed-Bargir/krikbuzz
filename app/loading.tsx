export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading match"
      className="mx-auto max-w-4xl space-y-5 p-6"
    >
      <div className="skeleton" />
      <div className="skeleton h-72" />
      <div className="skeleton h-44" />
    </main>
  );
}
