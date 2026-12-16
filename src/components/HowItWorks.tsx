const STEPS = [
  { n: "1", title: "Pick a garment", body: "Choose a ready-made piece from our shop, or ship us your own." },
  { n: "2", title: "Send your pattern", body: "Share a reference image and a short description of what you want." },
  { n: "3", title: "We craft by hand", body: "Hand-painting, print, embroidery, thread work — with live photo updates." },
  { n: "4", title: "Delivered", body: "Quality-checked, shipped to your door, and back to you if it's your garment." },
];

// 4-step strip shown on the main pages.
export function HowItWorks() {
  return (
    <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h2 className="mb-6 text-center font-serif text-2xl text-indigo">How it works</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s) => (
          <div key={s.n} className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-terracotta text-sm font-semibold text-white">
              {s.n}
            </div>
            <h3 className="mb-1 font-serif text-lg text-indigo">{s.title}</h3>
            <p className="text-sm leading-relaxed text-mist">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
