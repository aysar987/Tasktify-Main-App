import { CalendarDays, MapPin } from "lucide-react";
import Link from "next/link";
import { rupiah } from "@/lib/format";
import type { Task } from "@/types";
import { TaskThumbnail } from "./task-photos";
import { StatusBadge, secondaryButton } from "./ui";
import { detailHref } from "@/lib/links";

/**
 * Task row card (Activity, Task tersedia): photo, status and title, schedule
 * and area, then the budget. The whole card is one link.
 */
export function TaskCard({
  task,
  highlighted = false,
  href = detailHref("tasks", task.id),
  showStatus = true,
}: {
  task: Task;
  highlighted?: boolean;
  href?: string;
  showStatus?: boolean;
}) {
  const role = task.perspective === "provider" ? "Sebagai penyedia" : task.perspective === "client" ? "Sebagai klien" : undefined;
  return (
    <Link
      href={href}
      className={`card-hover focus-ring group flex flex-col gap-4 rounded-card bg-white p-[18px] sm:flex-row sm:items-center sm:gap-5 ${highlighted ? "task-highlight border-[1.5px] border-accent" : "border border-line"}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center sm:gap-5">
        <TaskThumbnail images={task.images} showEmpty className="size-20 rounded-input sm:size-24" />
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {showStatus && <StatusBadge status={task.status} />}
            <span className="text-small text-muted">
              {task.id}
              {role && ` · ${role}`}
            </span>
          </div>
          <h3 className="text-card-title text-ink group-hover:text-link">{task.title}</h3>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-meta text-ink-2">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4 shrink-0 text-muted" strokeWidth={2} />
              {task.date}
            </span>
            {task.location && (
              <span className="flex min-w-0 items-center gap-1.5">
                <MapPin className="size-4 shrink-0 text-muted" strokeWidth={2} />
                <span className="truncate">{task.location}</span>
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-divider pt-4 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <div className="sm:text-right">
          <span className="block text-[12px] text-muted">Anggaran</span>
          <strong className="text-[18px] font-extrabold text-ink">{rupiah(task.budget)}</strong>
        </div>
        <span className={`${secondaryButton} min-h-10 px-5 text-meta`}>Lihat detail</span>
      </div>
    </Link>
  );
}
