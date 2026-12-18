"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { Plus } from "lucide-react";
import Link from "next/link";
import { ActivityList } from "@/components/activity-list";
import { PageHeader, primaryButton } from "@/components/ui";

export default withSearchParams(ActivityPage);

function ActivityPage({ query }: { query: ReadonlyURLSearchParams }) {
  const tab = query.get("tab") ?? undefined;
  const newTaskId = query.get("new") ?? undefined;
  return <><PageHeader eyebrow="Aktivitas" title="Kelola seluruh task" description="Pantau pekerjaan berjalan, jadwal mendatang, dan riwayat task Anda." action={<Link href="/create-task" className={primaryButton}><Plus className="size-5" /> Task baru</Link>} /><ActivityList key={`${tab ?? ""}-${newTaskId ?? ""}`} tab={tab} newTaskId={newTaskId} /></>;
}
