import Navbar from "@/components/Navbar";

export default function Loading() {
  return (
    <div className="bg-jabar-canvas min-h-screen text-[#0B2545]">
      <Navbar />
      <main className="mx-auto max-w-6xl animate-pulse px-6 py-10">
        <div className="h-8 w-64 rounded bg-slate-200/80" />
        <div className="mt-3 h-4 w-96 max-w-full rounded bg-slate-200/60" />
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl border border-[#E4E4E0] bg-white p-6"
            />
          ))}
        </div>
      </main>
    </div>
  );
}
