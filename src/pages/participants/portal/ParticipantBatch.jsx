import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ParticipantLayout from "../../../layouts/ParticipantLayout";
import PageContainer from "../../../layouts/PageContainer";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import QuestCelebration from "../../../components/participants/QuestCelebration";
import { useAlert } from "../../../context/AlertContext";
import { useAuth } from "../../../context/AuthContext";
import { useParticipant } from "../../../hooks";
import { useLiveCollection } from "../../../realtime/useLive";
import { ROUTES } from "../../../constants/routes";
import { approvedBatchesForCohortQuery, seatsLeft } from "../../../services/batchService";
import { chooseBatch } from "../../../services/participantQuestService";
import { isEnrolled } from "../../../services/journeyProgress";

const mapDoc = (doc) => ({ ...doc.data(), id: doc.id });

const scheduleText = (batch) =>
  [batch.session_days, batch.start_time ? `${batch.start_time}${batch.end_time ? ` to ${batch.end_time}` : ""}` : ""]
    .filter(Boolean)
    .join(" · ");

function BatchDetails({ batch }) {
  return (
    <div className="mt-3 space-y-1 text-sm text-gray-600">
      <p>
        <span className="text-gray-400">Starts</span> {batch.start_date || "-"}
      </p>
      {scheduleText(batch) && (
        <p>
          <span className="text-gray-400">When</span> {scheduleText(batch)}
        </p>
      )}
      {batch.venue && (
        <p className="break-all">
          <span className="text-gray-400">Where</span> {batch.venue}
        </p>
      )}
    </div>
  );
}

// Quest 1: take a seat in one of the cohort's approved batches. First come
// first served; once chosen it is locked, and the Youth Coordinator moves
// people if they must change.
export default function ParticipantBatch() {
  const { appUser } = useAuth();
  const { showAlert } = useAlert();
  const navigate = useNavigate();
  const { data: participant, loading } = useParticipant(appUser?.id);

  // Only an enrolled participant may read batches (see firestore.rules).
  const cohortId = isEnrolled(participant) ? participant.cohort_id || "" : "";
  const { data: batches, loading: loadingBatches } = useLiveCollection(
    cohortId ? `batches:approved:${cohortId}` : null,
    () => approvedBatchesForCohortQuery(cohortId),
    mapDoc,
    [cohortId]
  );

  const [target, setTarget] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const [celebrate, setCelebrate] = useState(null);

  const sorted = [...batches]
    .filter((batch) => batch.is_deleted !== true)
    .sort((a, b) => String(a.start_date || "").localeCompare(String(b.start_date || "")));
  const mine = participant?.batch_id ? batches.find((batch) => batch.id === participant.batch_id) : null;

  const handleChoose = async () => {
    setChoosing(true);

    try {
      const result = await chooseBatch(target.id);

      setTarget(null);
      setCelebrate({ name: target.name, unlocked: result.classroomUnlocked });
    } catch (error) {
      showAlert("error", error.message || "Could not choose this batch.");
      setTarget(null);
    } finally {
      setChoosing(false);
    }
  };

  return (
    <ParticipantLayout title="Choose Your Batch" subtitle="Quest 1: join the group you will learn with">
      <PageContainer className="py-6 lg:py-8 space-y-6">
        {loading || loadingBatches ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-500">Loading...</div>
        ) : !isEnrolled(participant) ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
            <p className="text-5xl">🔒</p>
            <h3 className="mt-3 text-lg font-bold text-[var(--ann-text-dark)]">This quest unlocks when you enrol</h3>
            <p className="mt-2 text-sm text-gray-500">
              Once the programme team confirms your enrollment, you can choose your batch here.
            </p>
          </div>
        ) : participant.batch_id ? (
          <div className="bg-white border border-green-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="text-4xl">👥</span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Quest complete</p>
                <h3 className="text-xl font-extrabold text-[var(--ann-text-dark)]">
                  You are in {participant.batch_name || "your batch"}
                </h3>
              </div>
            </div>
            {mine && <BatchDetails batch={mine} />}
            <p className="mt-4 text-sm text-gray-500">
              Your choice is locked. If you need to change batch, please ask your Youth Coordinator.
            </p>
            <button
              type="button"
              onClick={() => navigate(ROUTES.participantHome)}
              className="mt-5 rounded-xl bg-[var(--ann-pink)] px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
            >
              Back to my journey
            </button>
          </div>
        ) : sorted.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
            <p className="text-5xl">🛠️</p>
            <h3 className="mt-3 text-lg font-bold text-[var(--ann-text-dark)]">Batches are being prepared</h3>
            <p className="mt-2 text-sm text-gray-500">
              The programme team has not published batches for your cohort yet. Please check back soon.
            </p>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-600">
              Pick the batch that suits you. Seats are first come, first served, and once you choose, it is locked.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {sorted.map((batch) => {
                const left = seatsLeft(batch);
                const capacity = Number(batch.capacity) || 0;
                const filled = capacity ? Math.min(100, ((Number(batch.enrolled_count) || 0) / capacity) * 100) : 100;

                return (
                  <div key={batch.id} className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6 flex flex-col">
                    <h3 className="text-lg font-extrabold text-[var(--ann-text-dark)]">{batch.name}</h3>
                    <BatchDetails batch={batch} />

                    <div className="mt-4">
                      <div className="h-2 rounded-full bg-gray-100">
                        <div
                          className={`h-2 rounded-full ${left === 0 ? "bg-red-400" : "bg-[var(--ann-pink)]"}`}
                          style={{ width: `${filled}%` }}
                        />
                      </div>
                      <p className={`mt-1 text-xs font-semibold ${left === 0 ? "text-red-600" : "text-gray-600"}`}>
                        {left === 0 ? "Full" : `${left} of ${capacity} seat${left === 1 ? "" : "s"} left`}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={left === 0}
                      onClick={() => setTarget(batch)}
                      className="mt-5 rounded-xl bg-[var(--ann-pink)] py-3 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
                    >
                      {left === 0 ? "No seats left" : "Choose this batch"}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </PageContainer>

      <ConfirmDialog
        open={Boolean(target)}
        variant="primary"
        title={target ? `Join ${target.name}?` : ""}
        message="Once you choose a batch it is locked. To change it later, your Youth Coordinator has to move you."
        confirmText={choosing ? "Choosing..." : "Yes, join this batch"}
        onConfirm={handleChoose}
        onCancel={() => !choosing && setTarget(null)}
      />

      <QuestCelebration
        open={Boolean(celebrate)}
        title="You're in!"
        message={celebrate ? `You joined ${celebrate.name}. See you in class!` : ""}
        badgeIcon="👥"
        badgeName="Squad Member"
        unlockMessage={celebrate?.unlocked ? "Classroom is now unlocked! 🎉" : ""}
        actionLabel="Back to my journey"
        onContinue={() => navigate(ROUTES.participantHome)}
      />
    </ParticipantLayout>
  );
}
