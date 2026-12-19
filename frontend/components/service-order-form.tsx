"use client";

import { LoaderCircle, Minus, Plus } from "lucide-react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { createTask, getMarketplaceListing, getProfile } from "@/lib/api";
import { nowForPicker, validateSchedule } from "@/lib/forms/task";
import { rupiah, serviceUnitLabels } from "@/lib/format";
import { midtransClientKey, midtransSnapScriptUrl } from "@/lib/midtrans";
import type { MarketplaceListing, MarketplaceListingService, PaymentMethod } from "@/types";
import { PaymentOptions, StepField, StepProgress, wizardCard } from "./request-task-form";
import { LocationPicker, type LocationValue } from "./location-picker";
import { RequiredNote, inputClass, neutralButton, primaryButton, secondaryButton } from "./ui";
import { detailHref } from "@/lib/links";

// Must match the backend's minimum task budget (createTaskInput.Budget).
const MINIMUM_ORDER = 15000;
const STEPS = ["Tempat & waktu", "Pembayaran", "Ringkasan"] as const;

function formatSchedule(value: string) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short" }).format(new Date(value));
}

/**
 * Ordering flow for a service picked on a lapak page: the service name and
 * price come from the listing, so the buyer only chooses where/when,
 * how to pay, and confirms a summary before the order is sent.
 */
export function ServiceOrderForm({ listingId, serviceIndex }: { listingId: string; serviceIndex: number }) {
  const router = useRouter();
  const [listing, setListing] = useState<MarketplaceListing>();
  const [service, setService] = useState<MarketplaceListingService>();
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [location, setLocation] = useState("");
  // Map point of the address (optional).
  const [place, setPlace] = useState<Omit<LocationValue, "address">>({});
  const [schedule, setSchedule] = useState("");
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [method, setMethod] = useState<PaymentMethod>("online");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getMarketplaceListing(listingId)
      .then((loaded) => {
        const picked = loaded.services?.filter((item) => item.isActive)[serviceIndex];
        if (!picked) throw new Error("Jenis jasa ini sudah tidak tersedia. Silakan pilih jasa lain di halaman lapak.");
        if (!loaded.providerId) throw new Error("Lapak ini belum bisa menerima pesanan.");
        setListing(loaded);
        setService(picked);
      })
      .catch((cause: unknown) => setLoadError(cause instanceof Error ? cause.message : "Lapak gagal dimuat."));
    // Start from the buyer's saved address; they can still change it.
    getProfile()
      .then((profile) => setLocation((current) => current || profile.address || ""))
      .catch(() => undefined);
  }, [listingId, serviceIndex]);

  if (loadError) {
    return (
      <div className={wizardCard}>
        <p role="alert" className="font-semibold text-danger-fg">{loadError}</p>
        <Link href={detailHref("market", listingId)} className={`${secondaryButton} w-fit`}>
          Kembali ke lapak
        </Link>
      </div>
    );
  }
  if (!listing || !service) {
    return <p className="py-16 text-center font-semibold text-muted">Memuat pesanan...</p>;
  }

  const unitLabel = serviceUnitLabels[service.unit] ?? service.unit;
  // "Sekali datang" is a flat visit fee, so it is always ordered once.
  const quantityAdjustable = service.unit !== "sekali_datang";
  const total = service.price * quantity;

  function validate(current: number) {
    if (current === 0) {
      if (!location.trim()) return "Tempat pengerjaan wajib diisi.";
      if (location.trim().length > 200) return "Tempat pengerjaan maksimal 200 karakter.";
      // Same date/time rule as "Buat Task" (lib/forms/task.ts).
      const scheduleError = validateSchedule(schedule);
      if (scheduleError) return scheduleError;
    }
    if (current === 2 && total < MINIMUM_ORDER) {
      return `Total pesanan minimal ${rupiah(MINIMUM_ORDER)}.${quantityAdjustable ? " Tambah jumlah pesanan." : ""}`;
    }
    return "";
  }

  function go(next: number) {
    if (next > step) {
      const message = validate(step);
      if (message) {
        setError(message);
        return;
      }
    }
    setError("");
    setDirection(next > step ? "forward" : "backward");
    setStep(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!listing || !service) return;
    const message = validate(0) || validate(2);
    if (message) {
      setError(message);
      return;
    }
    if (method === "online" && !midtransClientKey) {
      setError("Pembayaran online belum dikonfigurasi. Hubungi admin atau pilih tunai.");
      return;
    }
    setLoading(true);
    setError("");
    const orderLine = `Pesanan jasa "${service.name}" dari ${listing.name}: ${quantity} × ${rupiah(service.price)} (${unitLabel}) = ${rupiah(total)}.`;
    try {
      const { task, payment } = await createTask({
        title: `${service.name} - ${listing.name}`.slice(0, 160),
        location: location.trim(),
        point: place.point,
        placeId: place.placeId,
        budget: total,
        schedule: new Date(schedule).toISOString(),
        note: (note.trim() ? `${orderLine}\n\nCatatan pembeli: ${note.trim()}` : orderLine).slice(0, 2000),
        providerId: listing.providerId,
        marketplaceListingId: listing.id,
        method,
      });
      if (method === "online") {
        const open = () => router.push(detailHref("tasks", task.id));
        if (payment?.snapToken && window.snap) {
          window.snap.pay(payment.snapToken, { onSuccess: open, onPending: open, onError: open, onClose: open });
        } else {
          open();
        }
        return;
      }
      router.push(`/task-submitted?task=${encodeURIComponent(task.id)}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pesanan gagal dikirim.");
      setLoading(false);
    }
  }

  const last = step === STEPS.length - 1;

  return (
    <form onSubmit={submit} className="flex flex-col gap-7">
      <Script src={midtransSnapScriptUrl} data-client-key={midtransClientKey} strategy="afterInteractive" />
      <StepProgress step={step + 1} names={STEPS} />
      <div>
        <div className={`${wizardCard} overflow-hidden`}>
          <RequiredNote />
          <div className="flex items-start justify-between gap-3 rounded-help bg-tint p-5">
            <div className="min-w-0">
              <p className="text-small font-semibold text-link">{listing.name}</p>
              <p className="truncate text-[17px] font-extrabold text-ink">{service.name}</p>
            </div>
            <p className="shrink-0 text-right text-[17px] font-extrabold text-ink">
              {rupiah(service.price)}
              <span className="block text-small font-normal text-muted">{unitLabel}</span>
            </p>
          </div>

          <div key={step} className={direction === "forward" ? "wizard-slide-forward" : "wizard-slide-backward"}>
            {step === 0 && (
              <fieldset className="space-y-5">
                <LocationPicker
                  label="Tempat pengerjaan"
                  helper="Diisi dari alamat di profil Anda. Ubah jika pengerjaan di tempat lain."
                  value={{ address: location, ...place }}
                  onChange={({ address, ...rest }) => {
                    setLocation(address);
                    setPlace(rest);
                    setError("");
                  }}
                  maxLength={200}
                  placeholder="Alamat lengkap atau patokan lokasi"
                />
                <StepField label="Jadwal yang diinginkan">
                  <input
                    type="datetime-local"
                    value={schedule}
                    min={nowForPicker()}
                    onChange={(event) => {
                      setSchedule(event.target.value);
                      setError("");
                    }}
                    className={inputClass}
                  />
                </StepField>
                <StepField label="Catatan untuk penjual" required={false} helper="Misalnya ukuran, kondisi barang, atau permintaan khusus.">
                  <textarea
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    rows={3}
                    maxLength={1500}
                    className={`${inputClass} py-3`}
                    placeholder="Opsional"
                  />
                </StepField>
              </fieldset>
            )}

            {step === 1 && <PaymentOptions method={method} setMethod={setMethod} />}

            {step === 2 && (
              <section aria-labelledby="order-summary-title">
                <h2 id="order-summary-title" className="mb-5 text-[26px] font-extrabold tracking-[-0.02em] text-ink">
                  Ringkasan pesanan
                </h2>
                <dl className="divide-y divide-divider overflow-hidden rounded-help border border-line text-[15px]">
                  <SummaryRow label="Jasa" value={service.name} />
                  <SummaryRow label="Lapak" value={listing.name} />
                  <SummaryRow label="Harga" value={`${rupiah(service.price)} ${unitLabel}`} />
                  {quantityAdjustable && (
                    <div className="flex items-center justify-between gap-3 px-5 py-3">
                      <dt className="text-muted">Jumlah</dt>
                      <dd className="flex items-center gap-3">
                        <button
                          type="button"
                          aria-label="Kurangi jumlah"
                          disabled={quantity <= 1}
                          onClick={() => {
                            setQuantity((current) => Math.max(1, current - 1));
                            setError("");
                          }}
                          className="focus-ring grid size-10 cursor-pointer place-items-center rounded-full border-[1.5px] border-field text-ink hover:border-accent hover:text-link disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="size-4" />
                        </button>
                        <span className="min-w-6 text-center font-bold text-ink" aria-live="polite">{quantity}</span>
                        <button
                          type="button"
                          aria-label="Tambah jumlah"
                          disabled={quantity >= 99}
                          onClick={() => {
                            setQuantity((current) => Math.min(99, current + 1));
                            setError("");
                          }}
                          className="focus-ring grid size-10 cursor-pointer place-items-center rounded-full border-[1.5px] border-field text-ink hover:border-accent hover:text-link disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="size-4" />
                        </button>
                      </dd>
                    </div>
                  )}
                  <SummaryRow label="Tempat" value={location.trim()} />
                  <SummaryRow label="Jadwal" value={schedule ? formatSchedule(schedule) : "-"} />
                  {note.trim() && <SummaryRow label="Catatan" value={note.trim()} />}
                  <SummaryRow label="Pembayaran" value={method === "online" ? "Bayar online" : "Bayar tunai saat bertemu"} />
                  <div className="flex items-center justify-between gap-3 bg-canvas px-5 py-4">
                    <dt className="font-bold text-ink">Total</dt>
                    <dd className="text-[20px] font-extrabold text-ink">{rupiah(total)}</dd>
                  </div>
                </dl>
                {total < MINIMUM_ORDER && (
                  <p className="mt-4 rounded-input bg-warn-bg p-4 text-[15px] font-semibold text-warn-fg">
                    Total pesanan minimal {rupiah(MINIMUM_ORDER)}.
                    {quantityAdjustable ? " Tambah jumlah pesanan untuk melanjutkan." : " Hubungi penjual lewat chat untuk pesanan ini."}
                  </p>
                )}
                <p className="mt-3 text-small text-muted">
                  {method === "online"
                    ? "Setelah dikirim, Anda akan diarahkan ke halaman pembayaran. Dana ditahan platform dan dicairkan saat jasa selesai."
                    : "Pesanan dikirim ke penjual untuk dikonfirmasi. Pembayaran dilakukan tunai saat bertemu."}
                </p>
              </section>
            )}
          </div>

          {error && <p role="alert" className="text-small font-semibold text-required">{error}</p>}

          <div className="flex items-center justify-between gap-3 border-t border-divider pt-6">
            {step > 0 ? (
              <button type="button" onClick={() => go(step - 1)} className={`${neutralButton} min-h-[52px] px-6`}>
                Kembali
              </button>
            ) : (
              <span />
            )}
            {/* Distinct keys make React mount a new element instead of turning the
                clicked "Lanjut" button into a submit button mid-click, which
                would make the browser submit the order on entering the summary. */}
            {last ? (
              <button
                key="submit"
                type="submit"
                disabled={loading || Boolean(validate(2))}
                className={`${primaryButton} min-h-[52px] px-10 text-base`}
              >
                {loading && <LoaderCircle className="size-5 animate-spin" />}
                Kirim pesanan
              </button>
            ) : (
              <button
                key="next"
                type="button"
                onClick={() => go(step + 1)}
                disabled={Boolean(validate(step))}
                className={`${primaryButton} min-h-[52px] px-10 text-base`}
              >
                Lanjut
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-3.5">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold text-ink">{value}</dd>
    </div>
  );
}
