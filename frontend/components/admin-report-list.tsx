"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getAdminReports, resolveReport } from "@/lib/api";
import { detailHref } from "@/lib/links";
import type { Report } from "@/types";

/** Reports from users (chats and lapak), newest first. */
export function AdminReportList() {
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const [reports, setReports] = useState<Report[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAdminReports(status)
      .then((items) => active && setReports(items))
      .catch((cause: unknown) => active && setError(cause instanceof Error ? cause.message : "Laporan gagal dimuat."));
    return () => {
      active = false;
    };
  }, [status]);

  async function resolve(id: string) {
    try {
      await resolveReport(id);
      setReports((current) => current?.filter((report) => report.id !== id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Laporan gagal diperbarui.");
    }
  }

  return (
    <>
      <div className="mb-6 flex gap-2">
        {(["open", "resolved"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => { setReports(undefined); setStatus(value); }}
            className={`min-h-10 cursor-pointer rounded-full border px-4 text-sm font-bold transition ${status === value ? "border-orange-600 bg-orange-600 text-white" : "border-slate-300 bg-white text-slate-600 hover:border-orange-400"}`}
          >
            {value === "open" ? "Perlu ditinjau" : "Selesai"}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</p>}
      {!reports ? (
        <p className="py-10 text-center text-slate-500">Memuat laporan...</p>
      ) : reports.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-slate-500">Tidak ada laporan.</p>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <article key={report.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <strong className="block">{report.reportedUserName}</strong>
                  <span className="text-xs text-slate-500">
                    Dilaporkan oleh {report.reporterName} · {report.targetType === "listing" ? "Lapak" : "Chat"} ·{" "}
                    {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(report.createdAt))}
                  </span>
                </div>
                {report.status === "open" && (
                  <button type="button" onClick={() => void resolve(report.id)} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-bold hover:bg-slate-50">
                    <Check className="size-4" /> Tandai selesai
                  </button>
                )}
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{report.reason}</p>
              {report.targetType === "listing" && (
                <Link href={detailHref("market", report.targetId)} className="mt-2 inline-block text-sm font-semibold text-blue-700">Buka lapak</Link>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
