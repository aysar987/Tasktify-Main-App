import Image from "next/image";
import Link from "next/link";

export function Brand({ compact = false, showLogo = true }: { compact?: boolean; showLogo?: boolean }) {
  return (
    <Link
      href="/dashboard"
      aria-label="Tasktify — buka dashboard"
      className="focus-ring inline-flex min-h-11 items-center gap-3 rounded-nav"
    >
      {showLogo && (
        <Image
          src="/images/logo-tasktify.svg"
          alt=""
          width={534}
          height={720}
          priority
          className="h-10 w-auto shrink-0"
        />
      )}
      {!compact && (
        <Image
          src="/images/wordmark-tasktify.svg"
          alt="Tasktify"
          width={690}
          height={173}
          priority
          className="h-[34px] w-auto"
        />
      )}
    </Link>
  );
}
