import { ArrowLeft, CheckCircle2, Search, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { taskStatusLabel } from "@/lib/task-status";

// Shared class strings for the base components. The styles themselves are
// design tokens / utilities in app/globals.css (btn-*, chip, input-field …).
export const inputClass = "input-field mt-2";
/** Inputs on the login, register and account-setup cards. */
export const authInputClass = "input-field mt-2 min-h-[52px] rounded-nav";
export const primaryButton = "btn btn-primary";
export const secondaryButton = "btn btn-secondary";
export const outlineButton = "btn btn-outline";
export const neutralButton = "btn btn-neutral";
export const dangerButton = "btn btn-danger";
export const chipClass = "chip";
export const chipActiveClass = "chip chip-active";

/**
 * One horizontal band of a full-bleed page (see AppShell): background across
 * the whole content area, content in the usual centred 1100px column.
 */
export function PageSection({ className = "", innerClassName = "", children }: { className?: string; innerClassName?: string; children: ReactNode }) {
  return (
    <section className={`px-4 sm:px-6 lg:px-10 ${className}`}>
      <div className={`mx-auto w-full max-w-[1100px] ${innerClassName}`}>{children}</div>
    </section>
  );
}

/** Hero band with the page title and a large search pill (Market, Task tersedia). */
export function SearchHero({
  title,
  label,
  value,
  placeholder,
  maxLength,
  onChange,
}: {
  title: string;
  label: string;
  value: string;
  placeholder: string;
  maxLength?: number;
  onChange: (value: string) => void;
}) {
  return (
    <PageSection className="bg-gradient-hero pb-8 pt-8 lg:pb-10 lg:pt-11" innerClassName="flex flex-col gap-6">
      <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ink md:text-h1">{title}</h1>
      {/* Results update while typing; "Cari" also confirms the search. */}
      <form role="search" onSubmit={(event) => event.preventDefault()} className="relative flex h-[60px] items-center rounded-pill bg-white shadow-search focus-within:ring-4 focus-within:ring-focus">
        <label className="flex h-full min-w-0 flex-1 items-center">
          <span className="sr-only">{label}</span>
          <Search className="pointer-events-none ml-5 size-5 shrink-0 text-muted" strokeWidth={2} />
          <input
            value={value}
            maxLength={maxLength}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            className="h-full min-w-0 flex-1 bg-transparent pl-3 pr-3 text-base text-ink outline-none placeholder:text-placeholder"
          />
        </label>
        <button type="submit" className={`${primaryButton} mr-[7px] min-h-[46px] px-6`}>Cari</button>
      </form>
    </PageSection>
  );
}

/**
 * Page title row: h1 on the left, the page's action (if any) on the right,
 * aligned to the bottom. Pages with an action get a divider underneath.
 * No eyebrow and no subtitle, by design.
 */
export function PageHeader({
  title,
  action,
  backHref,
  meta,
  size = "page",
}: {
  title: string;
  action?: ReactNode;
  backHref?: string;
  /** Data shown under the title on detail pages (status, ID). Not a subtitle. */
  meta?: ReactNode;
  /** "detail" = 36px title for detail pages. */
  size?: "page" | "detail";
}) {
  return (
    <div className={`flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between ${action ? "border-b border-line pb-7" : ""}`}>
      <div className={`flex min-w-0 gap-4 ${meta ? "items-start" : "items-center"}`}>
        {backHref && (
          <Link href={backHref} aria-label="Kembali" className="focus-ring grid size-[46px] shrink-0 place-items-center rounded-full bg-white text-ink shadow-round transition hover:bg-canvas active:scale-[0.94]">
            <ArrowLeft className="size-5" strokeWidth={2} />
          </Link>
        )}
        <div className="flex min-w-0 flex-col gap-2.5">
          <h1 className={`min-w-0 break-words font-extrabold leading-[1.1] tracking-[-0.02em] text-ink ${size === "detail" ? "text-[28px] md:text-[36px]" : "text-[32px] md:text-h1"}`}>{title}</h1>
          {meta && <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">{meta}</div>}
        </div>
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-3">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  // Blue tint by default; colour only where the status itself is a warning,
  // a success or an end.
  const styles: Record<string, string> = {
    awaiting_payment: "bg-warn-bg text-warn-fg",
    waiting: "bg-warn-bg text-warn-fg",
    history: "bg-success-bg text-success-fg",
    cancelled: "bg-danger-bg text-danger-fg",
    rejected: "bg-danger-bg text-danger-fg",
  };
  // Labels come from the one shared mapping (lib/task-status.ts).
  return <span className={`badge ${styles[status] ?? "bg-tint text-link"}`}><CheckCircle2 className="size-3.5" strokeWidth={2.2} />{taskStatusLabel(status)}</span>;
}

/**
 * Label text with the app's one required/optional marking: a red asterisk
 * for required fields, "(opsional)" for optional ones on forms where most
 * fields are required. Forms take `required` from their validation rules, so
 * the mark and the check can't drift apart.
 */
export function FieldLabelText({ label, required, optional }: { label: string; required?: boolean; optional?: boolean }) {
  return (
    <>
      {label}
      {required && (
        <>
          {" "}
          <span className="text-required" aria-hidden="true">*</span>
          <span className="sr-only"> (wajib diisi)</span>
        </>
      )}
      {optional && <span className="font-normal text-muted"> (opsional)</span>}
    </>
  );
}

/** One icon + label + value row of a detail page (Lokasi, Jadwal …). */
export function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: ReactNode }) {
  return (
    <div className="flex gap-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-icon-sm bg-tint text-accent">
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <span className="block text-small text-muted">{label}</span>
        <strong className="mt-0.5 block break-words text-[15px] font-bold text-ink">{value}</strong>
      </div>
    </div>
  );
}

/** "* wajib diisi" note shown at the top of forms that mark required fields. */
export function RequiredNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-small text-muted ${className}`}>
      <span className="text-required" aria-hidden="true">*</span> wajib diisi
    </p>
  );
}
