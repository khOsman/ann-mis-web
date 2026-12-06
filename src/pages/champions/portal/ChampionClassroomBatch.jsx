import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import ChampionLayout from "../../../layouts/ChampionLayout";
import PageContainer from "../../../layouts/PageContainer";
import SessionContent from "../../../components/classroom/SessionContent";
import { useAlert } from "../../../context/AlertContext";
import { useAsyncData } from "../../../hooks/useAsyncData";
import { ROUTES } from "../../../constants/routes";
import {
  SEAT_LABELS,
  SESSION_COUNT,
  getMyClassroomBatch,
  openNextSession,
} from "../../../services/classroomService";

// One batch the Facilitator / Co-Facilitator holds: every session's content,
// and the button that opens the next session for the participants once a class
// is done.
export default function ChampionClassroomBatch() {
  const { batchId } = useParams();
  const { showAlert } = useAlert();

  const result = useAsyncData(() => getMyClassroomBatch(batchId), [batchId]);
  const [opening, setOpening] = useState(false);

  const load = result.refresh;
  const state = { loading: result.loading, error: result.error };
  const batch = result.data?.batch || null;
  const sessions = result.data?.sessions || [];
  const opened = batch?.sessions_unlocked || 0;
  const next = sessions[opened];
  const nextReady = Boolean(next?.title);

  const handleOpen = async () => {
    setOpening(true);

    try {
      await openNextSession(batchId);
      showAlert("success", `Session ${opened + 1} is now open for the participants.`);
    } catch (error) {
      showAlert("error", error.message || "Could not open the session.");
    } finally {
      setOpening(false);
      load();
    }
  };

  return (
    <ChampionLayout
      title={batch ? `${batch.name} (${batch.cohort_code})` : "Classroom"}
      subtitle="Sessions for this batch"
    >
      <PageContainer className="py-6 lg:py-8 space-y-6">
        <Link to={ROUTES.championClassroom} className="text-sm font-semibold text-[var(--ann-pink)]">
          ← Back to Classroom
        </Link>

        {state.loading ? (
          <p className="text-gray-500">Loading...</p>
        ) : state.error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">{state.error}</div>
        ) : (
          <>
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="text-sm text-gray-600 space-y-1">
                  <p>
                    You are the <span className="font-semibold">{SEAT_LABELS[batch.my_seat]}</span> ·{" "}
                    {batch.enrolled_count} participants
                  </p>
                  <p>
                    Starts {batch.start_date || "-"}
                    {batch.session_days ? ` · ${batch.session_days}` : ""}
                    {batch.start_time ? ` · ${batch.start_time}${batch.end_time ? ` to ${batch.end_time}` : ""}` : ""}
                  </p>
                  {batch.venue && <p className="break-all">{batch.venue}</p>}
                  <p>
                    Facilitator: <span className="font-semibold">{batch.facilitator_name || "-"}</span> ·
                    Co-Facilitator: <span className="font-semibold">{batch.co_facilitator_name || "-"}</span>
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-semibold text-gray-700">
                    {opened} of {SESSION_COUNT} sessions open
                  </p>
                  <div className="mt-2 h-2 w-48 rounded-full bg-gray-100">
                    <div
                      className="h-2 rounded-full bg-green-500"
                      style={{ width: `${(opened / SESSION_COUNT) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={opened >= SESSION_COUNT || !nextReady || opening}
                  onClick={handleOpen}
                  className="rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {opened >= SESSION_COUNT
                    ? "All sessions are open"
                    : opening
                    ? "Opening..."
                    : `Open session ${opened + 1} for participants`}
                </button>

                {opened < SESSION_COUNT && !nextReady && (
                  <span className="text-sm text-amber-700">
                    Session {opened + 1} has no content yet. Ask the Youth Coordinator to add it.
                  </span>
                )}
              </div>

              <p className="mt-3 text-xs text-gray-400">
                Open a session once its class is done. Participants see a session only after you open it, and
                sessions open one after the other.
              </p>
            </div>

            <div className="space-y-4">
              {sessions.map((session) => (
                <SessionContent key={session.number} session={session} unlocked={session.number <= opened} />
              ))}
            </div>
          </>
        )}
      </PageContainer>
    </ChampionLayout>
  );
}
