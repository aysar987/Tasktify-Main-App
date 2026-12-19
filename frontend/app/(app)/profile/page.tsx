"use client";
/* eslint-disable @next/next/no-img-element */

import {
  ArrowRight,
  Camera,
  IdCard,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import { ProviderReviews } from "@/components/provider-reviews";
import { FieldLabelText, PageHeader, RequiredNote, inputClass, outlineButton, primaryButton, secondaryButton } from "@/components/ui";
import { VerificationUnlocks } from "@/components/verification-gate";
import { userErrorMessage } from "@/lib/errors";
import { UsernameField, type UsernameStatus } from "@/components/username-field";
import {
  ApiError,
  getOwnProviderKtpUrl,
  getProfile,
  getProviderRatings,
  submitAccountVerification,
  updateProfile,
  uploadAvatar,
} from "@/lib/api";
import type { AccountVerificationStatus, Profile, Rating } from "@/types";
import { DeleteAccountSection } from "@/components/delete-account";

const VERIFICATION_META: Record<AccountVerificationStatus, { icon: typeof ShieldCheck; label: string; className: string }> = {
  unverified: { icon: ShieldQuestion, label: "Belum terverifikasi", className: "bg-warn-bg text-warn-fg" },
  pending: { icon: ShieldQuestion, label: "Sedang ditinjau · biasanya 1×24 jam", className: "bg-tint text-link" },
  verified: { icon: ShieldCheck, label: "Akun terverifikasi", className: "bg-success-bg text-success-fg" },
  rejected: { icon: ShieldAlert, label: "Verifikasi ditolak", className: "bg-danger-bg text-danger-fg" },
};

const noSubscribe = () => () => undefined;

const VERIFICATION_SENT =
  "Verifikasi akun berhasil dikirim. Kami akan meninjau dalam 1×24 jam dan memberi tahu Anda lewat notifikasi.";

/** `?next=` from a gate screen: where to return after approval (in-app paths only). */
function readReturnTo() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile>();
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [ktpPreview, setKtpPreview] = useState<string>();
  // Username is checked while typing; usernames saved under older rules stay valid until changed.
  const [usernameDraft, setUsernameDraft] = useState<string>();
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [usernameError, setUsernameError] = useState("");
  const [usernameRecheck, setUsernameRecheck] = useState(0);
  // Result of sending the verification, shown inside the "Verifikasi akun" section.
  const [verificationFeedback, setVerificationFeedback] = useState<{ tone: "success" | "error"; text: string }>();
  const returnTo = useSyncExternalStore(noSubscribe, readReturnTo, () => undefined);
  useEffect(() => {
    getProfile()
      .then(setProfile)
      .catch((cause: unknown) => setError(userErrorMessage(cause, "Profil gagal dimuat. Coba lagi.")));
  }, []);
  useEffect(() => {
    const providerId = profile?.provider?.id;
    if (!providerId) return;
    getProviderRatings(providerId).then(setRatings).catch(() => undefined);
  }, [profile?.provider?.id]);
  useEffect(() => {
    if (!profile?.provider?.hasKtp) return;
    let objectUrl: string | undefined;
    getOwnProviderKtpUrl()
      .then((url) => {
        objectUrl = url;
        setKtpPreview(url);
      })
      .catch(() => undefined);
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [profile?.provider?.hasKtp]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    setUsernameError("");
    const form = new FormData(event.currentTarget);
    if (usernameStatus === "taken" || usernameStatus === "invalid") {
      setUsernameError(usernameStatus === "taken" ? "Username sudah dipakai." : "Periksa kembali username Anda.");
      setSaving(false);
      return;
    }
    try {
      await updateProfile({
        username: String(form.get("username")),
        fullName: String(form.get("fullName")),
        phone: String(form.get("phone")),
        email: String(form.get("email")),
        address: String(form.get("address")),
      });
      setMessage("Profil berhasil disimpan.");
      setProfile(await getProfile());
    } catch (cause) {
      if (cause instanceof ApiError && cause.field === "username") {
        // Shown under the field; check again for fresh suggestions.
        setUsernameError(cause.message);
        setUsernameRecheck((count) => count + 1);
      } else {
        setError(userErrorMessage(cause, "Profil gagal disimpan. Coba lagi."));
      }
    } finally {
      setSaving(false);
    }
  }
  async function avatarChanged(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setSaving(true);
    setError("");
    try {
      await uploadAvatar(file);
      setProfile(await getProfile());
      setMessage("Foto profil berhasil diperbarui.");
    } catch (cause) {
      setError(userErrorMessage(cause, "Foto gagal diunggah. Coba lagi."));
    } finally {
      setSaving(false);
    }
  }
  async function verificationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Keep the element: React clears event.currentTarget once an await resumes.
    const formElement = event.currentTarget;
    const ktpFile = new FormData(formElement).get("ktp");
    if (!(ktpFile instanceof File) || ktpFile.size === 0) {
      setVerificationFeedback({ tone: "error", text: "Unggah foto KTP terlebih dahulu." });
      return;
    }
    setSaving(true);
    setVerificationFeedback(undefined);
    setError("");
    setMessage("");
    try {
      await submitAccountVerification(ktpFile, returnTo);
    } catch (cause) {
      // Nothing was sent: keep the chosen file so the user can try again.
      setVerificationFeedback({ tone: "error", text: userErrorMessage(cause, "Verifikasi akun gagal dikirim. Coba lagi.") });
      setSaving(false);
      return;
    }
    // Sent. What follows only refreshes the screen, so a problem here must
    // never be reported as a failed submit.
    setVerificationFeedback({ tone: "success", text: VERIFICATION_SENT });
    setProfile((current) =>
      current && { ...current, verification: { ...current.verification, status: "pending", note: undefined } },
    );
    formElement.reset();
    try {
      setProfile(await getProfile());
    } catch (cause) {
      // The status shown above is already "pending"; the next visit loads the rest.
      console.error(cause);
    }
    setSaving(false);
  }
  const identityComplete = Boolean(profile?.phone) && Boolean(profile?.email);
  const verification = profile?.verification;
  const verificationStatus = verification?.status ?? "unverified";
  const canSubmitVerification = verificationStatus === "unverified" || verificationStatus === "rejected";
  // After approval, offer to continue what the user was doing (e.g. taking a task).
  const continueTo = returnTo ?? verification?.returnTo;
  const initials = (profile?.fullName || profile?.username || "U")
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <>
      <PageHeader
        title="Profil pengguna"
      />
      <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="card flex flex-col items-center p-6 text-center lg:sticky lg:top-6">
          <div className="relative size-24">
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={`Foto ${profile.fullName}`}
                className="size-24 rounded-full object-cover"
              />
            ) : (
              <span className="grid size-24 place-items-center rounded-full bg-ink text-2xl font-bold text-white">
                {initials}
              </span>
            )}
          </div>
            <label className={`${secondaryButton} mt-4 min-h-10 px-4 text-meta focus-within:ring-4 focus-within:ring-focus`}>
              <Camera className="size-4" strokeWidth={2} />
              <span>Unggah foto profil</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={avatarChanged}
                className="sr-only"
              />
            </label>
          <h2 className="mt-5 text-[20px] font-extrabold text-ink">
            {profile?.fullName || "Memuat..."}
          </h2>
          <p className="mt-1 text-meta text-muted">
            @{profile?.username || "pengguna"}
          </p>
          <div className="badge mt-4 bg-success-bg text-success-fg">
            <ShieldCheck className="size-4" /> Email terverifikasi
          </div>
        </aside>
        <div className="flex min-w-0 flex-col gap-6">
          <form
            onSubmit={submit}
            className="card p-6 sm:p-8"
          >
            <h2 className="text-[20px] font-extrabold text-ink">
              Informasi pribadi
            </h2>
            <RequiredNote className="mt-1" />
            {profile && (
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <Field
                  icon={UserRound}
                  label="Nama lengkap"
                  name="fullName"
                  placeholder="Contoh: Boy Steven"
                  defaultValue={profile.fullName}
                  required
                  minLength={2}
                  maxLength={100}
                />
                <label className="block text-[15px] font-bold text-ink">
                  <FieldLabelText label="Username" required />
                  <UsernameField
                    value={usernameDraft ?? profile.username}
                    onChange={(next) => {
                      setUsernameDraft(next);
                      setUsernameError("");
                    }}
                    onStatus={setUsernameStatus}
                    fullName={profile.fullName}
                    currentUsername={profile.username}
                    serverError={usernameError}
                    recheck={usernameRecheck}
                    inputClassName={inputClass}
                  />
                </label>
                <Field
                  icon={Phone}
                  label="Nomor telepon"
                  name="phone"
                  type="tel"
                  placeholder="Contoh: +62 812 3456 7890"
                  defaultValue={profile.phone}
                  maxLength={30}
                />
                <Field
                  icon={Mail}
                  label="Email"
                  name="email"
                  type="email"
                  placeholder="nama@email.com"
                  defaultValue={profile.email}
                  maxLength={254}
                />
                <Field
                  icon={MapPin}
                  label="Alamat"
                  name="address"
                  placeholder="Contoh: Jakarta Selatan"
                  defaultValue={profile.address}
                  maxLength={500}
                />
              </div>
            )}
            <div className="mt-7 flex justify-end border-t border-divider pt-6">
              <button
                disabled={saving || !profile}
                className={`${primaryButton} min-h-[52px] px-8 text-base`}
              >
                {saving && <LoaderCircle className="size-5 animate-spin" />}
                Simpan perubahan
              </button>
            </div>
          </form>
          <form
            id="verifikasi-akun"
            onSubmit={verificationSubmit}
            className="card scroll-mt-24 p-6 sm:p-8"
          >
            <div className="flex items-center gap-3">
              <span className="icon-box size-12 rounded-icon-sm"><ShieldCheck className="size-6" strokeWidth={2} /></span>
              <div>
                <h2 className="text-[20px] font-extrabold text-ink">
                  Verifikasi akun
                </h2>
                <p className="text-meta text-muted">
                  Cukup sekali untuk menerima task dan membuka lapak.
                </p>
              </div>
            </div>
            {profile && (() => {
              const meta = VERIFICATION_META[verificationStatus];
              const StatusIcon = meta.icon;
              return (
                <span className={`badge mt-5 min-h-8 px-3 text-small ${meta.className}`}>
                  <StatusIcon className="size-4" />
                  {meta.label}
                </span>
              );
            })()}
            {verificationStatus === "rejected" && verification?.note && (
              <p className="mt-3 rounded-input bg-danger-bg p-4 text-[15px] text-danger-fg">
                <strong>Alasan ditolak:</strong> {verification.note}
              </p>
            )}
            <div className="mt-5 rounded-help bg-soft-blue p-2">
              <p className="px-3.5 pb-1 pt-3 text-[15px] font-bold text-ink">
                {verificationStatus === "verified" ? "Sudah terbuka untuk Anda:" : "Yang Anda dapatkan setelah terverifikasi:"}
              </p>
              <VerificationUnlocks />
              {verificationStatus === "verified" && (
                <div className="flex flex-wrap gap-3 px-3.5 pb-3 pt-2">
                  {continueTo ? (
                    <Link href={continueTo} className={primaryButton}>
                      Lanjutkan <ArrowRight className="size-5" />
                    </Link>
                  ) : (
                    <>
                      <Link href="/penyedia" className={primaryButton}>Cari task</Link>
                      <Link href="/manage-listing" className={outlineButton}>Kelola lapak</Link>
                    </>
                  )}
                </div>
              )}
            </div>
            {verificationFeedback?.tone === "success" ? (
              <p role="status" className="mt-4 rounded-input bg-success-bg p-4 text-[15px] font-semibold text-success-fg">
                {verificationFeedback.text}
              </p>
            ) : verificationStatus === "pending" && (
              <p className="mt-4 rounded-input bg-warn-bg p-4 text-[15px] text-warn-fg">
                Verifikasi sedang ditinjau admin. Biasanya selesai dalam 1×24 jam. Anda akan mendapat notifikasi, jadi tidak perlu mengirim ulang.
              </p>
            )}
            {canSubmitVerification && (
              <>
                <div className="mt-6 grid gap-5 md:grid-cols-2">
                  <div>
                    <span className="block text-[15px] font-bold text-ink">Nama lengkap</span>
                    <p className="mt-2 flex min-h-12 items-center rounded-input border-[1.5px] border-line bg-canvas px-5 text-ink-2">{profile?.fullName || "-"}</p>
                  </div>
                  <div>
                    <span className="block text-[15px] font-bold text-ink">Username</span>
                    <p className="mt-2 flex min-h-12 items-center rounded-input border-[1.5px] border-line bg-canvas px-5 text-ink-2">@{profile?.username || "-"}</p>
                  </div>
                  <div>
                    <span className="block text-[15px] font-bold text-ink">Nomor HP</span>
                    <p className="mt-2 flex min-h-12 items-center rounded-input border-[1.5px] border-line bg-canvas px-5 text-ink-2">{profile?.phone || "Belum diisi"}</p>
                  </div>
                  <div>
                    <span className="block text-[15px] font-bold text-ink">Email</span>
                    <p className="mt-2 flex min-h-12 items-center rounded-input border-[1.5px] border-line bg-canvas px-5 text-ink-2">{profile?.email || "Belum diisi"}</p>
                  </div>
                </div>
                {!identityComplete && (
                  <p className="mt-4 rounded-input bg-warn-bg p-4 text-[15px] font-semibold text-warn-fg">
                    Lengkapi nomor HP dan email di bagian &quot;Informasi pribadi&quot; di atas sebelum Verifikasi akun.
                  </p>
                )}
                <label className="mt-5 block text-[15px] font-bold text-ink">
                  <FieldLabelText label="Foto KTP" required />
                  <span className="mt-2 flex items-center gap-3 rounded-input border-[1.5px] border-dashed border-field bg-canvas px-5 py-5 focus-within:border-accent focus-within:ring-4 focus-within:ring-focus">
                    <IdCard className="size-6 shrink-0 text-accent" strokeWidth={2} />
                    <input type="file" name="ktp" accept="image/png,image/jpeg,image/webp" required disabled={!identityComplete} className="w-full cursor-pointer text-meta font-normal text-ink-2 file:mr-3 file:cursor-pointer file:rounded-pill file:border-0 file:bg-tint file:px-4 file:py-2 file:font-bold file:text-link disabled:cursor-not-allowed" />
                  </span>
                  <span className="mt-2 block text-small font-normal text-muted">JPG, PNG, atau WebP, maksimal 5 MB. Dipakai admin untuk verifikasi identitas, tidak ditampilkan ke publik.</span>
                </label>
              </>
            )}
            {ktpPreview && verificationStatus !== "verified" && (
              <div className="mt-4">
                <span className="block text-[15px] font-bold text-ink">KTP yang terkirim</span>
                <img src={ktpPreview} alt="Foto KTP" className="mt-2 max-h-48 rounded-input border border-line object-contain" />
              </div>
            )}
            {verificationFeedback?.tone === "error" && (
              <p role="alert" className="mt-4 rounded-input bg-danger-bg p-4 text-[15px] font-semibold text-danger-fg">
                {verificationFeedback.text}
              </p>
            )}
            {canSubmitVerification && (
              <div className="mt-7 flex justify-end border-t border-divider pt-6">
                <button disabled={saving || !profile || !identityComplete} className={`${primaryButton} min-h-[52px] px-8 text-base`}>
                  {saving && <LoaderCircle className="size-5 animate-spin" />}
                  {verificationStatus === "rejected" ? "Kirim ulang verifikasi" : "Kirim verifikasi"}
                </button>
              </div>
            )}
          </form>
          {profile?.provider && (
            <div>
              <h2 className="mb-4 text-[20px] font-extrabold text-ink">
                Ulasan yang Anda terima ({ratings.length})
              </h2>
              <ProviderReviews ratings={ratings} />
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-input bg-danger-bg p-4 text-[15px] font-semibold text-danger-fg"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="rounded-input bg-success-bg p-4 text-[15px] font-semibold text-success-fg"
            >
              {message}
            </p>
          )}
          <DeleteAccountSection />
        </div>
      </div>
    </>
  );
}
function Field({
  icon: Icon,
  label,
  name,
  type = "text",
  defaultValue,
  placeholder,
  required = false,
  minLength,
  maxLength,
}: {
  icon: typeof UserRound;
  label: string;
  name: string;
  type?: string;
  defaultValue: string;
  placeholder: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
}) {
  return (
    <label className="block text-[15px] font-bold text-ink">
      <FieldLabelText label={label} required={required} />
      <span className="relative block">
        <Icon className="pointer-events-none absolute left-5 top-[calc(50%+.25rem)] size-5 -translate-y-1/2 text-muted" strokeWidth={2} />
        <input
          name={name}
          type={type}
          defaultValue={defaultValue}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          className={`${inputClass} pl-[52px]`}
        />
      </span>
    </label>
  );
}
