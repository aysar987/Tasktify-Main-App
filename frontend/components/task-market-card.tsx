import type { Task } from "@/types";
import { TaskCard } from "./task-card";
import { detailHref } from "@/lib/links";

/** An open task a provider can take; same card as Activity, opening the take-task page. */
export function TaskMarketCard({ task }: { task: Task }) {
  return <TaskCard task={task} href={detailHref("marketplace", task.id)} showStatus={false} />;
}
