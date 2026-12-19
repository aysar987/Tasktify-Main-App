"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { primaryButton } from "@/components/ui";

export default withSearchParams(VerifyPage);

function VerifyPage({ query }: { query: ReadonlyURLSearchParams }) {
  const email = query.get("email");
  return <div className="text-center"><span className="icon-box mx-auto"><MailCheck className="size-7 text-white" /></span><h1 className="mt-6 text-h2 font-extrabold tracking-tight">Periksa kotak masuk Anda</h1><p className="mt-3 text-body leading-7 text-ink-2">Kami mengirim tautan konfirmasi ke {email ? <strong>{email}</strong> : "email Anda"}. Klik tautan tersebut sebelum masuk.</p><Link href="/login" className={`${primaryButton} mt-7 min-h-[52px] w-full`}>Kembali ke login</Link></div>;
}
