"use client";

import { Banknote, CreditCard, ImagePlus, LoaderCircle } from "lucide-react";
import Image from "next/image";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ApiError, createTask } from "@/lib/api";
import { TASK_LIMITS, charCount, nowForPicker, taskLabel, validateTaskField } from "@/lib/forms/task";
import { rupiah } from "@/lib/format";
import { midtransClientKey, midtransSnapScriptUrl } from "@/lib/midtrans";
import type { PaymentMethod } from "@/types";
import { LocationPicker, type LocationValue } from "./location-picker";
import { FieldLabelText, RequiredNote, inputClass, neutralButton, primaryButton, secondaryButton } from "./ui";
import { detailHref } from "@/lib/links";

type TaskFields = { title: string; location: string; budget: string; schedule: string; note: string };
const initialFields: TaskFields = { title: "", location: "", budget: "", schedule: "", note: "" };
const REVIEW_STEP = 7;
const PAYMENT_STEP = 8;
const TOTAL_STEPS = PAYMENT_STEP;
/** Step that holds each field, for showing a server-side error where it belongs. */
const FIELD_STEPS: Record<string, number> = { title: 1, location: 2, budget: 3, schedule: 4, note: 5, image: 6, method: PAYMENT_STEP };
/** Step names for the progress row, in step order. */
const STEP_NAMES = [
  taskLabel("title").label,
  taskLabel("location").label,
  taskLabel("budget").label,
  taskLabel("schedule").label,
  taskLabel("note").label,
  taskLabel("image").label,
  "Ringkasan pesanan",
  "Metode pembayaran",
];
/** Field each input step fills, to keep "Lanjut" inactive until it has a value. */
const STEP_FIELDS: Partial<Record<number, keyof TaskFields>> = { 1: "title", 2: "location", 3: "budget", 4: "schedule", 5: "note" };

/** Shared look of the task and order wizard cards. */
export const wizardCard = "card-form flex flex-col gap-6 px-5 pb-7 pt-7 sm:px-10 sm:pb-8 sm:pt-9";

/** "Langkah X dari N · nama" + "Berikutnya: …" and a segmented bar, one segment per step. */
export function StepProgress({ step, names }: { step: number; names: readonly string[] }) {
  const total = names.length;
  const next = names[step];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-[15px] font-bold text-ink">
          Langkah {step} dari {total}
          <span className="font-medium text-muted"> · {names[step - 1]}</span>
        </p>
        {next && <p className="text-meta text-muted">Berikutnya: {next}</p>}
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} aria-hidden="true">
        {names.map((name, index) => (
          <span key={name} className={`h-1.5 rounded-pill transition-colors duration-300 ${index < step ? "bg-accent" : "bg-progress-idle"}`} />
        ))}
      </div>
    </div>
  );
}

function formatSchedule(value: string) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short" }).format(new Date(value));
}

export function RequestTaskForm({ providerId }: { providerId?: string }) {
  const router = useRouter();
  const [method, setMethod] = useState<PaymentMethod>("online");
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [fields, setFields] = useState<TaskFields>(initialFields);
  // Map point of the address (optional); the address text itself is fields.location.
  const [place, setPlace] = useState<Omit<LocationValue, "address">>({});
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const update = (name: keyof TaskFields, value: string) => {
    setFields((current) => ({ ...current, [name]: value }));
    setError("");
  };

  function pickImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setImage(file);
    setImagePreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return file ? URL.createObjectURL(file) : "";
    });
  }

  // Rules (required flags, limits, messages) live in lib/forms/task.ts and
  // match the backend. The schedule is checked against the current time, so
  // checking again before sending catches a form left open past the schedule.
  function validate(current: number) {
    if (current === 1) return validateTaskField("title", fields.title);
    if (current === 2) return validateTaskField("location", fields.location);
    if (current === 3) return validateTaskField("budget", fields.budget);
    if (current === 4) return validateTaskField("schedule", fields.schedule);
    if (current === 5) return validateTaskField("note", fields.note);
    return "";
  }

  // Before sending, re-check every step (a field may have been changed via "Ubah").
  function firstInvalidStep() {
    for (const current of [1, 2, 3, 4, 5]) {
      const message = validate(current);
      if (message) return { step: current, message };
    }
    return undefined;
  }

  function next() {
    const message = validate(step);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setDirection("forward");
    setStep((current) => Math.min(current + 1, TOTAL_STEPS));
  }

  function previous() {
    setError("");
    setDirection("backward");
    setStep((current) => Math.max(current - 1, 1));
  }

  // Jump back from the review step to fix a single field.
  function editStep(target: number) {
    setError("");
    setDirection("backward");
    setStep(target);
  }

  const budget = Number(fields.budget) || 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enter in a field submits the form; only send from the payment step so the
    // review and payment choice can never be skipped.
    if (step !== PAYMENT_STEP) {
      next();
      return;
    }
    const invalid = firstInvalidStep();
    if (invalid) {
      // Go back to the step with the problem; everything typed stays as it is.
      editStep(invalid.step);
      setError(invalid.message);
      return;
    }
    setLoading(true);
    setError("");
    if (method === "online" && !midtransClientKey) {
      setError("Pembayaran online belum dikonfigurasi. Hubungi admin atau pilih tunai.");
      setLoading(false);
      return;
    }
    try {
      const { task, payment } = await createTask({
        title: fields.title.trim(),
        location: fields.location.trim(),
        point: place.point,
        placeId: place.placeId,
        budget: Number(fields.budget),
        schedule: new Date(fields.schedule).toISOString(),
        note: fields.note.trim(),
        providerId,
        method,
        image: image ?? undefined,
      });
      if (method === "online" && payment?.snapToken && window.snap) {
        window.snap.pay(payment.snapToken, {
          onSuccess: () => router.push(detailHref("tasks", task.id)),
          onPending: () => router.push(detailHref("tasks", task.id)),
          onError: () => router.push(detailHref("tasks", task.id)),
          onClose: () => router.push(detailHref("tasks", task.id)),
        });
        return;
      }
      if (method === "online") {
        router.push(detailHref("tasks", task.id));
        return;
      }
      router.push(`/task-submitted?task=${encodeURIComponent(task.id)}`);
    } catch (cause) {
      setLoading(false);
      // A field the server rejected: show its message on that field's step.
      const fieldStep = cause instanceof ApiError && cause.field ? FIELD_STEPS[cause.field] : undefined;
      if (fieldStep && fieldStep !== step) editStep(fieldStep);
      setError(cause instanceof Error ? cause.message : "Task gagal dikirim.");
    }
  }

  // Steps 1-6 show their error under the field; review and payment below the step.
  const fieldError = step <= 6 ? error : "";
  // "Lanjut" looks inactive until the step's required field has a value; a click still shows why.
  const stepField = STEP_FIELDS[step];
  const stepIncomplete = Boolean(stepField && !fields[stepField].trim());
  const fieldProps = (name: keyof TaskFields) => ({
    name,
    value: fields[name],
    "aria-invalid": Boolean(fieldError) || undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(name, event.target.value),
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-7">
      <Script src={midtransSnapScriptUrl} data-client-key={midtransClientKey} strategy="afterInteractive" />
      <StepProgress step={step} names={STEP_NAMES} />
      <div>
        <div className={`${wizardCard} overflow-hidden`}>
          <RequiredNote />
          <div key={step} className={direction === "forward" ? "wizard-slide-forward" : "wizard-slide-backward"}>
            <div className="flex flex-col">
              <fieldset className="flex-1">
                {step === 1 && (
                  <StepField {...taskLabel("title")} error={fieldError} counter={{ count: charCount(fields.title), max: TASK_LIMITS.titleMax }}>
                    <input {...fieldProps("title")} required maxLength={TASK_LIMITS.titleMax} className={inputClass} placeholder="Contoh: Perbaiki pipa wastafel bocor" autoFocus />
                  </StepField>
                )}
                {step === 2 && (
                  <LocationPicker
                    {...taskLabel("location")}
                    value={{ address: fields.location, ...place }}
                    onChange={({ address, ...rest }) => {
                      update("location", address);
                      setPlace(rest);
                    }}
                    error={fieldError}
                    maxLength={TASK_LIMITS.locationMax}
                    placeholder="Alamat pengerjaan"
                    autoFocus
                  />
                )}
                {step === 3 && (
                  <StepField {...taskLabel("budget")} helper="Minimal Rp15.000, kelipatan Rp500" error={fieldError}>
                    <input {...fieldProps("budget")} required type="number" min={TASK_LIMITS.budgetMin} step={TASK_LIMITS.budgetStep} className={inputClass} placeholder="Rp 500000" autoFocus />
                  </StepField>
                )}
                {step === 4 && (
                  <StepField {...taskLabel("schedule")} helper="Waktu mengikuti zona waktu perangkat Anda." error={fieldError}>
                    <input {...fieldProps("schedule")} required type="datetime-local" min={nowForPicker()} className={inputClass} autoFocus />
                  </StepField>
                )}
                {step === 5 && (
                  <StepField
                    {...taskLabel("note")}
                    helper="Semakin detail catatan Anda, semakin cepat penyedia yang tepat mengambil task ini."
                    error={fieldError}
                    counter={{ count: charCount(fields.note), max: TASK_LIMITS.noteMax }}
                  >
                    <textarea {...fieldProps("note")} required maxLength={TASK_LIMITS.noteMax} rows={5} className={`${inputClass} py-3`} placeholder="Jelaskan masalah, kondisi lokasi, dan hasil yang Anda harapkan..." autoFocus />
                  </StepField>
                )}
                {step === 6 && (
                  <StepField {...taskLabel("image")} helper="Bantu penyedia memahami kondisi pekerjaan lewat foto." error={fieldError}>
                    <span className="mt-2 flex items-center gap-4">
                      <span className="relative flex h-24 w-36 shrink-0 items-center justify-center overflow-hidden rounded-input border-[1.5px] border-dashed border-field bg-image-empty">
                        {imagePreview ? (
                          <Image src={imagePreview} alt="" fill className="object-cover" unoptimized />
                        ) : (
                          <ImagePlus className="size-6 text-muted" />
                        )}
                      </span>
                      <span className="flex flex-col gap-2">
                        <span className={`${secondaryButton} relative w-fit focus-within:ring-4 focus-within:ring-focus`}>
                          Pilih foto
                          <input
                            name="image"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={pickImage}
                            className="absolute inset-0 cursor-pointer opacity-0"
                          />
                        </span>
                        <span className="text-small font-normal text-muted">JPG, PNG, atau WebP. Maksimal 5 MB.</span>
                      </span>
                    </span>
                  </StepField>
                )}
                {step === REVIEW_STEP && (
                  <section aria-labelledby="task-review-title">
                    <h2 id="task-review-title" className="mb-1 text-[26px] font-extrabold tracking-[-0.02em] text-ink">
                      Ringkasan pesanan
                    </h2>
                    <p className="mb-5 text-[15px] font-normal text-muted">Periksa kembali task Anda sebelum memilih pembayaran.</p>
                    {imagePreview && (
                      <span className="relative mb-4 block h-40 w-full overflow-hidden rounded-card border border-line">
                        <Image src={imagePreview} alt="Foto task" fill className="object-cover" unoptimized />
                      </span>
                    )}
                    <dl className="divide-y divide-divider overflow-hidden rounded-help border border-line text-[15px]">
                      <ReviewRow label="Nama task" value={fields.title.trim()} onEdit={() => editStep(1)} />
                      <ReviewRow label="Lokasi" value={fields.location.trim()} onEdit={() => editStep(2)} />
                      <ReviewRow label="Jadwal" value={fields.schedule ? formatSchedule(fields.schedule) : "-"} onEdit={() => editStep(4)} />
                      <ReviewRow label="Catatan" value={fields.note.trim()} onEdit={() => editStep(5)} />
                      <ReviewRow label="Foto" value={image ? image.name : "Tidak ada foto"} onEdit={() => editStep(6)} />
                      <ReviewRow label="Subtotal" value={rupiah(budget)} onEdit={() => editStep(3)} />
                      <div className="flex items-center justify-between gap-3 bg-canvas px-5 py-4">
                        <dt className="font-bold text-ink">Total</dt>
                        <dd className="text-[20px] font-extrabold text-ink">{rupiah(budget)}</dd>
                      </div>
                    </dl>
                  </section>
                )}
                {step === PAYMENT_STEP && (
                  <>
                    <PaymentOptions method={method} setMethod={setMethod} />
                    <div className="mt-5 flex items-center justify-between gap-3 rounded-help bg-canvas px-5 py-4">
                      <span className="text-[15px] font-bold text-ink">Total pembayaran</span>
                      <strong className="text-[20px] font-extrabold text-ink">{rupiah(budget)}</strong>
                    </div>
                    <p className="mt-3 text-small font-normal text-muted">
                      {method === "online"
                        ? "Setelah dikirim, Anda akan diarahkan ke halaman pembayaran. Dana ditahan platform dan dicairkan saat task selesai."
                        : "Task langsung dipublikasikan ke penyedia. Pembayaran dilakukan tunai saat bertemu."}
                    </p>
                  </>
                )}
              </fieldset>
              {error && !fieldError && <p role="alert" className="mt-4 text-small font-semibold text-required">{error}</p>}
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-divider pt-6">
                {step > 1 ? (
                  <button type="button" onClick={previous} className={`${neutralButton} min-h-[52px] px-6`}>
                    Kembali
                  </button>
                ) : (
                  <span />
                )}
                {step < TOTAL_STEPS ? (
                  <button
                    type="button"
                    onClick={next}
                    aria-disabled={stepIncomplete || undefined}
                    className={`${primaryButton} min-h-[52px] px-10 text-base`}
                  >
                    Lanjut
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className={`${primaryButton} min-h-[52px] px-10 text-base`}
                  >
                    {loading && <LoaderCircle className="size-5 animate-spin" />}
                    Kirim
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-3.5">
      <dt className="shrink-0 font-normal text-muted">{label}</dt>
      <dd className="flex min-w-0 items-start gap-3 text-right">
        <span className="min-w-0 break-words font-semibold text-ink">{value}</span>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Ubah ${label.toLowerCase()}`}
          className="focus-ring shrink-0 cursor-pointer rounded text-meta font-bold text-link hover:text-link-hover hover:underline"
        >
          Ubah
        </button>
      </dd>
    </div>
  );
}

export function StepField({
  label,
  helper,
  required = true,
  error,
  counter,
  children,
}: {
  label: string;
  helper?: string;
  required?: boolean;
  /** Shown under the field. */
  error?: string;
  /** Character counter, e.g. 12/160 (count after trimming spaces). */
  counter?: { count: number; max: number };
  children: React.ReactNode;
}) {
  return (
    <label className="block text-base font-bold text-ink">
      <FieldLabelText label={label} required={required} />
      {children}
      {(error || helper || counter) && (
        <span className="mt-2 flex items-start justify-between gap-3">
          <span className="flex min-w-0 flex-col gap-1">
            {error && <span role="alert" className="text-small font-semibold text-required">{error}</span>}
            {helper && <span className="text-small font-normal text-muted">{helper}</span>}
          </span>
          {counter && (
            <span className={`shrink-0 text-small font-normal tabular-nums ${counter.count > counter.max ? "text-required" : "text-muted"}`}>
              {counter.count}/{counter.max}
            </span>
          )}
        </span>
      )}
    </label>
  );
}

export function PaymentOptions({ method, setMethod }: { method: PaymentMethod; setMethod: (method: PaymentMethod) => void }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-4 text-[26px] font-extrabold tracking-[-0.02em] text-ink">Metode pembayaran</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMethod("online")}
          aria-pressed={method === "online"}
          className={`focus-ring flex cursor-pointer items-center gap-3.5 rounded-input border-[1.5px] p-4 text-left transition ${method === "online" ? "border-accent bg-tint" : "border-field bg-white hover:border-muted"}`}
        >
          <CreditCard className="size-6 shrink-0 text-accent" strokeWidth={2} />
          <span>
            <strong className="block text-[15px] text-ink">Bayar online</strong>
            <span className="mt-0.5 block text-small font-normal text-muted">Ditahan platform, dicairkan saat task selesai</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMethod("cash")}
          aria-pressed={method === "cash"}
          className={`focus-ring flex cursor-pointer items-center gap-3.5 rounded-input border-[1.5px] p-4 text-left transition ${method === "cash" ? "border-accent bg-tint" : "border-field bg-white hover:border-muted"}`}
        >
          <Banknote className="size-6 shrink-0 text-accent" strokeWidth={2} />
          <span>
            <strong className="block text-[15px] text-ink">Bayar tunai</strong>
            <span className="mt-0.5 block text-small font-normal text-muted">Dibayar langsung saat bertemu</span>
          </span>
        </button>
      </div>
    </fieldset>
  );
}
