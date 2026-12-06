import { useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import ChampionLayout from "../../../layouts/ChampionLayout";
import PageContainer from "../../../layouts/PageContainer";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import { useAlert } from "../../../context/AlertContext";
import { useAuth } from "../../../context/AuthContext";
import { useAsyncData } from "../../../hooks/useAsyncData";
import { CHAMPION_ROLES, getChampionRoles } from "../../../constants/champions";
import { ROUTES } from "../../../constants/routes";
import {
  SEATS,
  SEAT_LABELS,
  SESSION_COUNT,
  getClassroomRoster,
  joinClassroomBatch,
  leaveClassroomBatch,
} from "../../../services/classroomService";

const scheduleText = (batch) =>
  [
    batch.session_days,
    batch.start_time ? `${batch.start_time}${batch.end_time ? ` to ${batch.end_time}` : ""}` : "",
  ]
    .filter(Boolean)
    .join(" · ") || "-";

const batchPath = (batchId) => ROUTES.championClassroomBatch.replace(":batchId", batchId);

function SeatLine({ label, name }) {
  return (
    <p className="text-sm">
      <span className="text-gray-400">{label}</span>{" "}
      {name ? <span className="font-semibold text-gray-800">{name}</span> : <span className="text-green-700 font-semibold">Open</span>}
    </p>
  );
}

// The Facilitator's / Co-Facilitator's classroom: the batches they hold, and
// the roster of other open batches they can take a seat in.
export default function ChampionClassroom() {
  const { appUser } = useAuth();
  const { showAlert } = useAlert();

  const roster = useAsyncData(getClassroomRoster, []);
  const [busy, setBusy] = useState("");
  const [leaveTarget, setLeaveTarget] = useState(null);

  const championRoles = getChampionRoles(appUser);
  const allowed =
    championRoles.includes(CHAMPION_ROLES.FACILITATOR) ||
    championRoles.includes(CHAMPION_ROLES.CO_FACILITATOR);

  const load = roster.refresh;
  const batches = useMemo(() => roster.data?.batches || [], [roster.data]);
  const seats = roster.data?.seats || [];
  const state = { loading: roster.loading, error: roster.error, batches, seats };

  const { mine, others } = useMemo(
    () => ({
      mine: batches.filter((batch) => batch.my_seat),
      others: batches.filter((batch) => !batch.my_seat),
    }),
    [batches]
  );

  if (!allowed) {
    return <Navigate to={ROUTES.championHome} replace />;
  }

  const join = async (batch, seat) => {
    setBusy(`${batch.id}-${seat}`);

    try {
      await joinClassroomBatch({ batchId: batch.id, seat: state.seats.length > 1 ? seat : undefined });
      showAlert("success", `You are now the ${SEAT_LABELS[seat]} of ${batch.name} (${batch.cohort_code}).`);
    } catch (error) {
      showAlert("error", error.message || "Could not join this batch.");
    } finally {
      setBusy("");
      load();
    }
  };

  const leave = async () => {
    const batch = leaveTarget;

    setLeaveTarget(null);
    setBusy(`leave-${batch.id}`);

    try {
      await leaveClassroomBatch(batch.id);
      showAlert("success", `You left ${batch.name} (${batch.cohort_code}).`);
    } catch (error) {
      showAlert("error", error.message || "Could not leave this batch.");
    } finally {
      setBusy("");
      load();
    }
  };

  return (
    <ChampionLayout title="Classroom" subtitle="Your batches and the batches open for a seat">
      <PageContainer className="py-6 lg:py-8 space-y-8">
        {state.loading ? (
          <p className="text-gray-500">Loading batches...</p>
        ) : state.error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">{state.error}</div>
        ) : (
          <>
            <section>
              <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">My batches</h3>

              {mine.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
                  You have not joined a batch yet. Pick one from the list below.
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-5 md:grid-cols-2">
                  {mine.map((batch) => (
                    <div key={batch.id} className="rounded-2xl border border-green-200 bg-white p-6 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-green-700">
                        You are the {SEAT_LABELS[batch.my_seat]}
                      </p>
                      <h4 className="mt-1 text-lg font-extrabold text-[var(--ann-text-dark)]">
                        {batch.name} <span className="font-semibold text-gray-400">({batch.cohort_code})</span>
                      </h4>
                      <p className="mt-1 text-sm text-gray-500">
                        Starts {batch.start_date || "-"} · {scheduleText(batch)}
                      </p>
                      <p className="mt-2 text-sm text-gray-600">
                        {batch.sessions_unlocked} of {SESSION_COUNT} sessions open · {batch.enrolled_count} participants
                      </p>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                          to={batchPath(batch.id)}
                          className="rounded-xl bg-[var(--ann-pink)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                        >
                          Open classroom
                        </Link>
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => setLeaveTarget(batch)}
                          className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:border-red-300 hover:text-red-600 disabled:opacity-50"
                        >
                          Leave batch
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Available batches</h3>
              <p className="mt-1 text-sm text-gray-500">
                Take a seat in any approved batch that is still open. Each batch has one Facilitator and one
                Co-Facilitator.
              </p>

              {others.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
                  No other batches are open right now.
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {others.map((batch) => {
                    const holdsSeatHere = Boolean(batch.my_seat);
                    const free = state.seats.filter((seat) =>
                      seat === SEATS.FACILITATOR ? !batch.facilitator_id : !batch.co_facilitator_id
                    );

                    return (
                      <div key={batch.id} className="flex flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                        <h4 className="text-lg font-extrabold text-[var(--ann-text-dark)]">
                          {batch.name} <span className="font-semibold text-gray-400">({batch.cohort_code})</span>
                        </h4>
                        <p className="text-xs text-gray-400">{batch.cohort_name}</p>
                        <p className="mt-2 text-sm text-gray-600">
                          Starts {batch.start_date || "-"} · {scheduleText(batch)}
                        </p>
                        {batch.venue && <p className="break-all text-xs text-gray-500">{batch.venue}</p>}

                        <div className="mt-3 space-y-1">
                          <SeatLine label="Facilitator" name={batch.facilitator_name} />
                          <SeatLine label="Co-Facilitator" name={batch.co_facilitator_name} />
                        </div>

                        <div className="mt-4 flex flex-1 flex-wrap items-end gap-2">
                          {free.length === 0 ? (
                            <span className="text-sm font-semibold text-gray-400">
                              {holdsSeatHere ? "" : "No seat open for your role"}
                            </span>
                          ) : (
                            free.map((seat) => (
                              <button
                                key={seat}
                                type="button"
                                disabled={Boolean(busy)}
                                onClick={() => join(batch, seat)}
                                className="rounded-xl bg-[var(--ann-pink)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                              >
                                {busy === `${batch.id}-${seat}` ? "Joining..." : `Join as ${SEAT_LABELS[seat]}`}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </PageContainer>

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title={leaveTarget ? `Leave ${leaveTarget.name} (${leaveTarget.cohort_code})?` : ""}
        message="Your seat becomes open for someone else. You can join again if it is still free."
        confirmText="Leave"
        onConfirm={leave}
        onCancel={() => setLeaveTarget(null)}
      />
    </ChampionLayout>
  );
}
