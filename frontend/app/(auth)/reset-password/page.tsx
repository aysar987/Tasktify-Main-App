"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { AuthForm } from "@/components/auth-form";

export default withSearchParams(ResetPasswordPage);

function ResetPasswordPage({ query }: { query: ReadonlyURLSearchParams }) {
  const update = query.get("update");
  return <AuthForm mode={update === "true" ? "update" : "reset"} />;
}
