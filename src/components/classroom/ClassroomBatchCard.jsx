import { useState } from "react";
import ConfirmDialog from "../common/ConfirmDialog";
import { useAlert } from "../../context/AlertContext";
import { getChampionRoles } from "../../constants/champions";
import {
  SEATS,
  SEAT_FIELDS,
  SEAT_LABELS,
  SESSION_COUNT,
  assignFacilitator,
  removeFacilitator,
  stepBatchSessions,
} from "../../services/classroomService";

const SEAT_ROLE = {
  [SEATS.FACILITATOR]: "facilitator",
  [SEATS.CO_FACILITATOR]: "co_facilitator",
};

const scheduleText = (batch) =>
  [
    batch.session_days,
    batch.start_time ? `${batch.start_time}${batch.end_time ? ` to ${batch.end_time}` : ""}` : "",
  ]
    .filter(Boolean)
    .join(" · ") || "-";

// One approved batch in the staff view: who the Facilitator and Co-Facilitator
// are (assign or remove), and how far through its 10 sessions it is (open the
// next, or close the latest again).
export default function ClassroomBatchCard({ batch, sessions, champions }) {
  const { showAlert } = useAlert();

  const [picked, setPicked] = useState({});
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(null); // { title, message, run }

  const opened = Number(batch.sessions_unlocked) || 0;
  const nextSession = sessions[opened]; // the one that would open next
  const nextReady = Boolean(nextSession?.title);

  const run = async (key, task, success) => {
    setBusy(key);

    try {
      await task();
      showAlert("success", success);
    } catch (error) {
      showAlert("error", error.message || "That did not work.");
    } finally {
      setBusy("");
    }
  };

  // Champions who could fill a seat: active, holding the role, and not already
  // in the batch's other seat.
  const options = (seat) => {
    const otherId = batch[SEAT_FIELDS[seat === SEATS.FACILITATOR ? SEATS.CO_FACILITATOR : SEATS.FACILITATOR].id];

    return champions
      .filter(
        (champion) =>
          champion.member_status === "Active" &&
          champion.account_status === "Active" &&
          getChampionRoles(champion).includes(SEAT_ROLE[seat]) &&
          champion.id !== otherId
      )
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">{batch.name}</h3>
          <p className="mt-1 text-sm text-gray-500">
            Starts {batch.start_date || "-"} · {scheduleText(batch)} · {Number(batch.enrolled_count) || 0} /{" "}
            {Number(batch.capacity) || 0} seats taken
          </p>
        </div>
        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
          {opened} of {SESSION_COUNT} sessions open
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[SEATS.FACILITATOR, SEATS.CO_FACILITATOR].map((seat) => {
          const fields = SEAT_FIELDS[seat];
          const holder = batch[fields.name];
          const list = options(seat);

          return (
            <div key={seat} className="rounded-xl border border-gray-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{SEAT_LABELS[seat]}</p>

              {batch[fields.id] ? (
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="font-semibold text-[var(--ann-text-dark)]">{holder || "Assigned"}</p>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      setConfirm({
                        title: `Remove ${holder || "this person"}?`,
                        message: `They will no longer be the ${SEAT_LABELS[seat]} of ${batch.name}.`,
                        run: () =>
                          run(`remove-${seat}`, () => removeFacilitator({ batchId: batch.id, seat }), "Removed."),
                      })
                    }
                    className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex gap-2">
                  <select
                    value={picked[seat] || ""}
                    onChange={(e) => setPicked((prev) => ({ ...prev, [seat]: e.target.value }))}
                    className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:border-[var(--ann-pink)]"
                  >
                    <option value="">{list.length ? "Choose a person" : "No one available"}</option>
                    {list.map((champion) => (
                      <option key={champion.id} value={champion.id}>
                        {champion.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!picked[seat] || Boolean(busy)}
                    onClick={() =>
                      run(
                        `assign-${seat}`,
                        () => assignFacilitator({ batchId: batch.id, championId: picked[seat], seat }),
                        "Assigned."
                      ).then(() => setPicked((prev) => ({ ...prev, [seat]: "" })))
                    }
                    className="rounded-xl bg-[var(--ann-pink)] px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    Assign
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-gray-700">Sessions</p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={opened >= SESSION_COUNT || !nextReady || Boolean(busy)}
              onClick={() =>
                run("open", () => stepBatchSessions({ batchId: batch.id, action: "open" }), `Session ${opened + 1} is open.`)
              }
              title={!nextReady && opened < SESSION_COUNT ? `Write session ${opened + 1} first` : ""}
              className="rounded-xl bg-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
            >
              {opened >= SESSION_COUNT ? "All sessions open" : `Open session ${opened + 1}`}
            </button>

            {opened > 0 && (
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  setConfirm({
                    title: `Close session ${opened}?`,
                    message: "Participants of this batch will no longer see its content until it is opened again.",
                    run: () =>
                      run("close", () => stepBatchSessions({ batchId: batch.id, action: "close" }), `Session ${opened} is closed.`),
                  })
                }
                className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:border-red-300 hover:text-red-600 disabled:opacity-50"
              >
                Close session {opened}
              </button>
            )}
          </div>
        </div>

        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {sessions.map((session) => {
            const isOpen = session.number <= opened;

            return (
              <li
                key={session.number}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm ${
                  isOpen ? "border-green-200 bg-green-50" : "border-gray-200 bg-gray-50"
                }`}
              >
                <span className={isOpen ? "text-green-600" : "text-gray-300"}>{isOpen ? "✓" : "🔒"}</span>
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{session.number}.</span>{" "}
                  {session.title || <span className="text-gray-400">not written yet</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title || ""}
        message={confirm?.message || ""}
        confirmText="Yes"
        onConfirm={() => {
          const task = confirm?.run;
          setConfirm(null);
          task?.();
        }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
