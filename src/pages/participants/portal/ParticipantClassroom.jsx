import { useNavigate } from "react-router-dom";
import ParticipantLayout from "../../../layouts/ParticipantLayout";
import PageContainer from "../../../layouts/PageContainer";
import { useAuth } from "../../../context/AuthContext";
import { useParticipant } from "../../../hooks";
import { ROUTES } from "../../../constants/routes";
import { isEnrolled } from "../../../services/journeyProgress";
import { useAsyncData } from "../../../hooks/useAsyncData";
import SessionContent from "../../../components/classroom/SessionContent";
import { SESSION_COUNT, getParticipantClassroom } from "../../../services/classroomService";

// The unlocked classroom: the participant's batch and its 10 sessions. A
// session shows its content only once the batch's Facilitator has opened it;
// later ones are locked, so they open in order as the classes happen.
function Sessions() {
  const state = useAsyncData(getParticipantClassroom, []);

  if (state.loading) {
    return <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-500">Loading your sessions...</div>;
  }

  if (state.error) {
    return <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">{state.error}</div>;
  }

  const { batch, sessions } = state.data;
  const opened = batch.sessions_unlocked;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-[#2B2368] via-[#5B2A9C] to-[#FF008C] p-6 sm:p-8 text-white shadow-xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-pink-100">Your classroom</p>
        <h2 className="mt-1 text-3xl font-extrabold">{batch.name} batch</h2>
        <p className="mt-2 text-sm text-pink-100">
          Starts {batch.start_date || "-"}
          {batch.session_days ? ` · ${batch.session_days}` : ""}
          {batch.start_time ? ` · ${batch.start_time}${batch.end_time ? ` to ${batch.end_time}` : ""}` : ""}
        </p>
        {batch.venue && <p className="mt-1 break-all text-sm text-pink-100">{batch.venue}</p>}
        {(batch.facilitator_name || batch.co_facilitator_name) && (
          <p className="mt-3 text-sm">
            {batch.facilitator_name && <span>Facilitator: <b>{batch.facilitator_name}</b></span>}
            {batch.facilitator_name && batch.co_facilitator_name && <span> · </span>}
            {batch.co_facilitator_name && <span>Co-Facilitator: <b>{batch.co_facilitator_name}</b></span>}
          </p>
        )}

        <div className="mt-5">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span>
              {opened} of {SESSION_COUNT} sessions open
            </span>
            <span>{Math.round((opened / SESSION_COUNT) * 100)}%</span>
          </div>
          <div className="mt-2 h-3 rounded-full bg-white/25">
            <div className="h-3 rounded-full bg-[#FFC83D]" style={{ width: `${(opened / SESSION_COUNT) * 100}%` }} />
          </div>
        </div>
      </div>

      {opened === 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Your first session has not opened yet. Your Facilitator opens each session as the classes happen.
        </p>
      )}

      <div className="space-y-4">
        {sessions.map((session) => (
          <SessionContent key={session.number} session={session} unlocked={session.unlocked} />
        ))}
      </div>
    </div>
  );
}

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
          <Sessions />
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
