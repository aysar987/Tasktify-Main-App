import { Star } from "lucide-react";
import type { Rating } from "@/types";

export function ProviderReviews({ ratings }: { ratings: Rating[] }) {
  if (ratings.length === 0)
    return (
      <p className="card p-6 text-center text-meta text-muted">
        Belum ada ulasan.
      </p>
    );
  return (
    <div className="flex flex-col gap-4">
      {ratings.map((item) => (
        <article key={item.id} className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <strong className="text-[15px] font-bold text-ink">{item.clientName}</strong>
              {item.taskTitle && <p className="text-small text-muted">Untuk task: {item.taskTitle}</p>}
            </div>
            <span className="flex items-center gap-1" aria-label={`Rating ${item.score} dari 5`}>
              {Array.from({ length: 5 }, (_, index) => (
                <Star key={index} className={`size-[18px] ${index < item.score ? "fill-star text-star" : "text-field"}`} />
              ))}
            </span>
          </div>
          {item.review && <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{item.review}</p>}
          <p className="mt-3 text-small text-muted">
            {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(item.createdAt))}
          </p>
        </article>
      ))}
    </div>
  );
}
