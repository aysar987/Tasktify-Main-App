import Link from "next/link";
import { Brand } from "@/components/brand";

type LegalSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
};

export function LegalPage({
  title,
  summary,
  sections,
}: {
  title: string;
  summary: string;
  sections: LegalSection[];
}) {
  return (
    <main className="min-h-dvh bg-canvas px-4 py-8 text-ink sm:px-6 sm:py-12">
      <div className="mx-auto max-w-[820px]">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Brand />
          <Link href="/register" className="btn btn-outline min-h-11 px-5 text-meta">
            Kembali ke pendaftaran
          </Link>
        </header>
        <article className="card mt-8 p-6 sm:p-12">
          <h1 className="text-[32px] font-extrabold leading-tight tracking-tight sm:text-h1">{title}</h1>
          <p className="mt-5 text-body leading-[1.7] text-ink-2">{summary}</p>
          <p className="mt-3 text-meta text-muted">Berlaku sejak 4 Oktober 2026</p>
          <nav aria-label="Daftar isi" className="mt-8 rounded-help bg-soft-blue p-5 sm:p-6">
            <h2 className="text-meta font-bold text-ink">Daftar isi</h2>
            <ol className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {sections.map((section, index) => (
                <li key={section.title}>
                  <a href={`#legal-section-${index}`} className="focus-ring rounded text-meta font-semibold text-link hover:underline">
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="mt-10 flex flex-col gap-10">
            {sections.map((section, index) => (
              <section key={section.title} aria-labelledby={`legal-section-${index}`} className="scroll-mt-6">
                <h2 id={`legal-section-${index}`} className="scroll-mt-6 text-[20px] font-extrabold text-ink">{section.title}</h2>
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="mt-3 text-body leading-[1.7] text-ink-2">{paragraph}</p>
                ))}
                {section.bullets && (
                  <ul className="mt-3 list-disc space-y-2 pl-6 text-body leading-[1.7] text-ink-2">
                    {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                  </ul>
                )}
              </section>
            ))}
          </div>
          <p className="mt-12 border-t border-line pt-6 text-meta leading-6 text-ink-2">
            Pertanyaan tentang dokumen ini? Hubungi <a className="focus-ring rounded font-semibold text-link underline" href="mailto:admin@tasktify.id">admin@tasktify.id</a>.
          </p>
        </article>
        <footer className="flex flex-wrap gap-x-6 gap-y-2 px-2 py-6 text-meta font-semibold text-ink-2">
          <Link href="/privacy-policy" className="focus-ring rounded hover:text-link">Kebijakan Privasi</Link>
          <Link href="/terms-of-service" className="focus-ring rounded hover:text-link">Syarat Layanan</Link>
          <Link href="/login" className="focus-ring rounded hover:text-link">Masuk</Link>
        </footer>
      </div>
    </main>
  );
}
