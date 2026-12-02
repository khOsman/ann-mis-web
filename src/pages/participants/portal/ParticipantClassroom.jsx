import { useNavigate } from "react-router-dom";
import ParticipantLayout from "../../../layouts/ParticipantLayout";
import PageContainer from "../../../layouts/PageContainer";
import { useAuth } from "../../../context/AuthContext";
import { useParticipant } from "../../../hooks";
import { ROUTES } from "../../../constants/routes";
import { isEnrolled } from "../../../services/journeyProgress";

// Classroom opens once both quests are done (a batch chosen and the
// pre-assessment completed). The sessions themselves come in a later phase;
// for now this page shows the unlock and the participant's batch.
export default function ParticipantClassroom() {
  const { appUser } = useAuth();
  const navigate = useNavigate();
  const { data: participant, loading } = useParticipant(appUser?.id);

  const unlocked = participant?.classroom_unlocked === true;
  const requirements = [
    { label: "Be enrolled in the programme", done: isEnrolled(participant), route: null },
    { label: "Choose your batch", done: Boolean(participant?.batch_id), route: ROUTES.participantBatch },
    {
      label: "Complete the pre-assessment",
      done: participant?.pre_assessment_status === "Completed",
      route: ROUTES.participantPreAssessment,
    },
  ];

  return (
    <ParticipantLayout title="Classroom" subtitle="Where your learning happens">
      <PageContainer className="py-6 lg:py-8">
        {loading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-500">Loading...</div>
        ) : unlocked ? (
          <div className="bg-white border border-green-200 rounded-2xl shadow-sm p-8 text-center max-w-2xl mx-auto">
            <p className="text-6xl">🏫</p>
            <h3 className="mt-3 text-2xl font-extrabold text-[var(--ann-text-dark)]">Welcome to Classroom!</h3>
            <p className="mt-2 text-sm text-gray-600">
              You have completed both quests. Your sessions and class materials will appear here as your
              batch begins.
            </p>
            <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
              Your batch: <span className="font-bold">{participant.batch_name || "-"}</span>
            </p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8 text-center max-w-2xl mx-auto">
            <p className="text-6xl">🔒</p>
            <h3 className="mt-3 text-2xl font-extrabold text-[var(--ann-text-dark)]">Classroom is locked</h3>
            <p className="mt-2 text-sm text-gray-600">Finish these quests to unlock it:</p>

            <ul className="mt-5 space-y-3 text-left">
              {requirements.map((item) => (
                <li
                  key={item.label}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    item.done ? "border-green-200 bg-green-50" : "border-gray-200"
                  }`}
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-gray-800">
                    <span className={item.done ? "text-green-600" : "text-gray-300"}>{item.done ? "✓" : "○"}</span>
                    {item.label}
                  </span>
                  {!item.done && item.route && isEnrolled(participant) && (
                    <button
                      type="button"
                      onClick={() => navigate(item.route)}
                      className="rounded-lg bg-[var(--ann-pink)] px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                    >
                      Go
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </PageContainer>
    </ParticipantLayout>
  );
}
