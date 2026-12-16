import Link from "next/link";
import { SITE } from "@/lib/site";
import { HowItWorks } from "@/components/HowItWorks";

export default function Home() {
  return (
    <div className="flex flex-col">
      <section className="bg-gradient-to-br from-indigo to-indigo-deep">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-5 px-4 py-16 text-center sm:px-6 sm:py-24">
          <h1 className="max-w-2xl font-serif text-4xl text-cream sm:text-5xl">{SITE.tagline}</h1>
          <p className="max-w-xl text-cream/80">
            Buy ready-made clothing, or ship us your garment for hand-painting, print, embroidery
            and thread work. Follow every stage with live photos.
          </p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/customize"
              className="rounded-full bg-terracotta px-6 py-3 font-medium text-white transition-colors hover:bg-terracotta-deep"
            >
              Customize a garment
            </Link>
            <Link
              href="/shop"
              className="rounded-full border border-cream/40 px-6 py-3 font-medium text-cream transition-colors hover:bg-cream/10"
            >
              Shop ready-made
            </Link>
          </div>
        </div>
      </section>

      <HowItWorks />

      <footer className="border-t border-sand py-8 text-center text-sm text-mist">
        {SITE.name} · Handmade in India
      </footer>
    </div>
  );
}
