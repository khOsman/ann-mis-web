import { safeUrl } from "../../services/classroomService";

// One session: its topic, description, details and material links. Used by the
// Facilitator view (which sees every session's content) and the participant
// view (where a locked session arrives with a title only, so nothing else
// shows). Links are only ever web links.
export default function SessionContent({ session, unlocked, emptyTitle = "Topic coming soon" }) {
  const materials = (session.materials || []).filter((item) => safeUrl(item.url));
  const hasContent = Boolean(session.description || session.details || materials.length > 0);

  return (
    <div
      className={`rounded-2xl border bg-white p-6 shadow-sm ${
        unlocked ? "border-green-200" : "border-gray-200"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
              unlocked ? "bg-green-500 text-white" : "bg-gray-200 text-gray-500"
            }`}
          >
            {unlocked ? session.number : "🔒"}
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Session {session.number}</p>
            <h4 className={`text-lg font-extrabold ${unlocked ? "text-[var(--ann-text-dark)]" : "text-gray-400"}`}>
              {session.title || emptyTitle}
            </h4>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            unlocked ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
          }`}
        >
          {unlocked ? "Open" : "Locked"}
        </span>
      </div>

      {hasContent && (
        <div className={`mt-4 space-y-4 ${unlocked ? "" : "opacity-60"}`}>
          {session.description && (
            <p className="whitespace-pre-wrap text-sm leading-6 text-gray-700">{session.description}</p>
          )}

          {session.details && (
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Details</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-gray-700">{session.details}</p>
            </div>
          )}

          {materials.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Materials</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {materials.map((item, index) => (
                  <li key={index}>
                    <a
                      href={safeUrl(item.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--ann-pink)] px-3 py-2 text-sm font-semibold text-[var(--ann-pink)] hover:bg-pink-50"
                    >
                      {item.label} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
