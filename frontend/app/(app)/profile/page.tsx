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
import { FieldLabelText, PageHeader, RequiredNote, inputClass, primaryButton, secondaryButton } from "@/components/ui";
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
  unverified: { icon: ShieldQuestion, label: "Belum terverifikasi", className: "border-slate-200 bg-slate-50 text-slate-700" },
  pending: { icon: ShieldQuestion, label: "Sedang ditinjau · biasanya 1×24 jam", className: "border-amber-200 bg-amber-50 text-amber-800" },
  verified: { icon: ShieldCheck, label: "Akun terverifikasi", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  rejected: { icon: ShieldAlert, label: "Verifikasi ditolak", className: "border-red-200 bg-red-50 text-red-700" },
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
        eyebrow="Akun"
        title="Profil pengguna"
        description="Kelola data diri dan Verifikasi akun Anda."
      />
      <div className="grid gap-6 xl:grid-cols-[300px_1fr]">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <div className="relative mx-auto size-28">
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={`Foto ${profile.fullName}`}
                className="size-28 rounded-3xl object-cover"
              />
            ) : (
              <span className="grid size-28 place-items-center rounded-3xl bg-slate-900 text-2xl font-bold text-white">
                {initials}
              </span>
            )}
            <label className="absolute -bottom-2 -right-2 grid size-11 cursor-pointer place-items-center rounded-xl border-4 border-white bg-orange-600 text-white">
              <Camera className="size-5" />
              <span className="sr-only">Unggah foto profil</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={avatarChanged}
                className="sr-only"
              />
            </label>
          </div>
          <h2 className="mt-6 font-[var(--font-manrope)] text-xl font-extrabold">
            {profile?.fullName || "Memuat..."}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            @{profile?.username || "pengguna"}
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
            <ShieldCheck className="size-4" /> Email terverifikasi
          </div>
        </aside>
        <div className="space-y-6">
          <form
            onSubmit={submit}
            className="rounded-2xl border border-slate-200 bg-white p-5 md:p-7"
          >
            <h2 className="font-[var(--font-manrope)] text-xl font-extrabold">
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
                <label className="block text-sm font-bold text-slate-700">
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
            <div className="mt-7 flex justify-end border-t border-slate-200 pt-6">
              <button
                disabled={saving || !profile}
                className={`${primaryButton} disabled:opacity-50`}
              >
                {saving && <LoaderCircle className="size-5 animate-spin" />}
                Simpan perubahan
              </button>
            </div>
          </form>
          <form
            id="verifikasi-akun"
            onSubmit={verificationSubmit}
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 md:p-7"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-6 text-orange-600" />
              <div>
                <h2 className="font-[var(--font-manrope)] text-xl font-extrabold">
                  Verifikasi akun
                </h2>
                <p className="text-sm text-slate-500">
                  Cukup sekali untuk menerima task dan membuka lapak.
                </p>
              </div>
            </div>
            {profile && (() => {
              const meta = VERIFICATION_META[verificationStatus];
              const StatusIcon = meta.icon;
              return (
                <span className={`mt-5 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${meta.className}`}>
                  <StatusIcon className="size-4" />
                  {meta.label}
                </span>
              );
            })()}
            {verificationStatus === "rejected" && verification?.note && (
              <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <strong>Alasan ditolak:</strong> {verification.note}
              </p>
            )}
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="mb-3 text-sm font-bold text-slate-900">
                {verificationStatus === "verified" ? "Sudah terbuka untuk Anda:" : "Yang Anda dapatkan setelah terverifikasi:"}
              </p>
              <VerificationUnlocks />
              {verificationStatus === "verified" && (
                <div className="mt-4 flex flex-wrap gap-3">
                  {continueTo ? (
                    <Link href={continueTo} className={primaryButton}>
                      Lanjutkan <ArrowRight className="size-5" />
                    </Link>
                  ) : (
                    <>
                      <Link href="/penyedia" className={primaryButton}>Cari task</Link>
                      <Link href="/manage-listing" className={secondaryButton}>Kelola lapak</Link>
                    </>
                  )}
                </div>
              )}
            </div>
            {verificationFeedback?.tone === "success" ? (
              <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
                {verificationFeedback.text}
              </p>
            ) : verificationStatus === "pending" && (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                Verifikasi sedang ditinjau admin. Biasanya selesai dalam 1×24 jam. Anda akan mendapat notifikasi, jadi tidak perlu mengirim ulang.
              </p>
            )}
            {canSubmitVerification && (
              <>
                <div className="mt-6 grid gap-5 md:grid-cols-2">
                  <div>
                    <span className="block text-sm font-bold text-slate-700">Nama lengkap</span>
                    <p className="mt-2 flex min-h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-slate-700">{profile?.fullName || "-"}</p>
                  </div>
                  <div>
                    <span className="block text-sm font-bold text-slate-700">Username</span>
                    <p className="mt-2 flex min-h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-slate-700">@{profile?.username || "-"}</p>
                  </div>
                  <div>
                    <span className="block text-sm font-bold text-slate-700">Nomor HP</span>
                    <p className="mt-2 flex min-h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-slate-700">{profile?.phone || "Belum diisi"}</p>
                  </div>
                  <div>
                    <span className="block text-sm font-bold text-slate-700">Email</span>
                    <p className="mt-2 flex min-h-12 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-slate-700">{profile?.email || "Belum diisi"}</p>
                  </div>
                </div>
                {!identityComplete && (
                  <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">
                    Lengkapi nomor HP dan email di bagian &quot;Informasi pribadi&quot; di atas sebelum Verifikasi akun.
                  </p>
                )}
                <label className="mt-5 block text-sm font-bold text-slate-700">
                  <FieldLabelText label="Foto KTP" required />
                  <span className="mt-2 flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-3">
                    <IdCard className="size-5 shrink-0 text-slate-400" />
                    <input type="file" name="ktp" accept="image/png,image/jpeg,image/webp" required disabled={!identityComplete} className="w-full text-sm" />
                  </span>
                  <span className="mt-2 block text-xs font-normal text-slate-500">JPG, PNG, atau WebP, maksimal 5 MB. Dipakai admin untuk verifikasi identitas, tidak ditampilkan ke publik.</span>
                </label>
              </>
            )}
            {ktpPreview && verificationStatus !== "verified" && (
              <div className="mt-4">
                <span className="block text-sm font-bold text-slate-700">KTP yang terkirim</span>
                <img src={ktpPreview} alt="Foto KTP" className="mt-2 max-h-48 rounded-xl border border-slate-200 object-contain" />
              </div>
            )}
            {verificationFeedback?.tone === "error" && (
              <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
                {verificationFeedback.text}
              </p>
            )}
            {canSubmitVerification && (
              <div className="mt-7 flex justify-end border-t border-slate-200 pt-6">
                <button disabled={saving || !profile || !identityComplete} className={`${primaryButton} disabled:opacity-50`}>
                  {saving && <LoaderCircle className="size-5 animate-spin" />}
                  {verificationStatus === "rejected" ? "Kirim ulang verifikasi" : "Kirim verifikasi"}
                </button>
              </div>
            )}
          </form>
          {profile?.provider && (
            <div>
              <h2 className="mb-4 font-[var(--font-manrope)] text-xl font-extrabold">
                Ulasan yang Anda terima ({ratings.length})
              </h2>
              <ProviderReviews ratings={ratings} />
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700"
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
    <label className="block text-sm font-bold text-slate-700">
      <FieldLabelText label={label} required={required} />
      <span className="relative block">
        <Icon className="absolute left-4 top-[calc(50%+.25rem)] size-5 -translate-y-1/2 text-slate-400" />
        <input
          name={name}
          type={type}
          defaultValue={defaultValue}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          className={`${inputClass} pl-12`}
        />
      </span>
    </label>
  );
}
