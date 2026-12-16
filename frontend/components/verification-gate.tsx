import { Briefcase, Check, Clock, IdCard, Mail, Phone, ShieldAlert, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import type { AccountVerification } from "@/types";
import { primaryButton } from "./ui";

/** Where the "Verifikasi akun" form lives; `next` is where to come back to after approval. */
export function verificationHref(returnTo?: string) {
  return `/profile${returnTo ? `?next=${encodeURIComponent(returnTo)}` : ""}#verifikasi-akun`;
}

/** What a verified account unlocks; shown on the gate and on the profile. Place it in a tinted box. */
export function VerificationUnlocks() {
  const items = [
    { icon: Briefcase, text: "Menerima dan mengerjakan task dari klien" },
    { icon: Store, text: "Membuka lapak dan menjual jasa di marketplace" },
  ];
  return (
    <ul className="flex flex-col text-left">
      {items.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-3 px-3.5 py-3 text-[15px] font-semibold text-ink">
          <span className="grid size-10 shrink-0 place-items-center rounded-icon-sm bg-white">
            <Icon className="size-5 text-accent" strokeWidth={2} />
          </span>
          {text}
        </li>
      ))}
    </ul>
  );
}

/**
 * Shown when an unverified account tries to take a task or open a lapak.
 * One "Verifikasi akun" unlocks both. `returnTo` is where the approval
 * notification sends the user back to.
 */
export function VerificationGate({ verification, returnTo, children }: { verification: AccountVerification; returnTo?: string; children?: React.ReactNode }) {
  const submitted = verification.submittedAt
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(verification.submittedAt))
    : undefined;
  return (
    <section className="card-form mx-auto flex w-full max-w-[640px] flex-col items-center gap-6 px-6 py-10 text-center sm:px-12 sm:pb-10 sm:pt-11">
      {children}
      {verification.status === "pending" ? (
        <>
          <span className="grid size-[72px] place-items-center rounded-icon-lg bg-warn-bg text-warn-fg">
            <Clock className="size-8" strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-h2">Verifikasi sedang ditinjau</h2>
            <p className="mt-3 text-body text-ink-2">
              Biasanya selesai dalam 1×24 jam. Kami akan memberi tahu kamu lewat notifikasi begitu akunmu terverifikasi.
            </p>
            {submitted && <p className="mt-2 text-meta text-muted">Dikirim {submitted}</p>}
          </div>
        </>
      ) : verification.status === "rejected" ? (
        <>
          <span className="grid size-[72px] place-items-center rounded-icon-lg bg-danger-bg text-danger-fg">
            <ShieldAlert className="size-8" strokeWidth={2} />
          </span>
          <div className="w-full">
            <h2 className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-h2">Verifikasi akun ditolak</h2>
            {verification.note ? (
              <p className="mt-4 rounded-input bg-danger-bg p-4 text-left text-[15px] text-danger-fg">
                <strong>Alasan:</strong> {verification.note}
              </p>
            ) : (
              <p className="mt-3 text-body text-ink-2">Admin belum dapat menyetujui verifikasi akunmu.</p>
            )}
            <p className="mt-3 text-[15px] text-ink-2">Perbaiki lalu kirim ulang foto KTP untuk ditinjau kembali.</p>
          </div>
          <Link href={verificationHref(returnTo)} className={`${primaryButton} h-[54px] w-full text-base shadow-btn-lg`}>
            Kirim ulang verifikasi
          </Link>
        </>
      ) : (
        <>
          <span className="grid size-[72px] place-items-center rounded-icon-lg bg-gradient-icon text-white shadow-icon">
            <ShieldCheck className="size-8" strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-h2">Verifikasi akun dulu, yuk</h2>
            <p className="mt-3 text-body text-ink-2">
              Verifikasi akun untuk mulai menerima task dan membuka lapak. Cukup sekali, kamu bisa melakukan keduanya.
            </p>
          </div>
          <div className="w-full rounded-help bg-soft-blue p-2">
            <VerificationUnlocks />
          </div>
          <ul className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { icon: IdCard, text: "Foto KTP" },
              { icon: Phone, text: "Nomor HP di profil" },
              { icon: Mail, text: "Email di profil" },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 rounded-input border border-line p-3.5 text-left sm:flex-col sm:items-start sm:gap-2">
                <Icon className="size-[22px] text-accent" strokeWidth={2} />
                <span className="text-meta font-bold text-ink">{text}</span>
              </li>
            ))}
          </ul>
          <Link href={verificationHref(returnTo)} className={`${primaryButton} h-[54px] w-full text-base shadow-btn-lg`}>
            <Check className="size-5" strokeWidth={2.4} /> Verifikasi sekarang
          </Link>
        </>
      )}
    </section>
  );
}
