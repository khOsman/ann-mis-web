import { useNavigate } from "react-router-dom";
import ParticipantLayout from "../../../layouts/ParticipantLayout";
import PageContainer from "../../../layouts/PageContainer";
import { useAuth } from "../../../context/AuthContext";
import { useParticipant } from "../../../hooks";
import { ROUTES } from "../../../constants/routes";
import { formatBDPhone } from "../../../utils/phone";
import { STEP_STATE, computeJourney } from "../../../services/journeyProgress";

const QUEST_ROUTE = {
  batch: ROUTES.participantBatch,
  preAssessment: ROUTES.participantPreAssessment,
};

const NODE_STYLE = {
  [STEP_STATE.DONE]: "bg-gradient-to-br from-[#22C1A6] to-[#13967F] text-white border-transparent shadow-lg",
  [STEP_STATE.ACTIVE]: "bg-white text-[var(--ann-pink)] border-[var(--ann-pink)] shadow-lg ring-4 ring-pink-100",
  [STEP_STATE.WAITING]: "bg-amber-50 text-amber-600 border-amber-200",
  [STEP_STATE.LOCKED]: "bg-gray-100 text-gray-400 border-gray-200",
  [STEP_STATE.STOPPED]: "bg-red-50 text-red-400 border-red-200",
};

const STATE_LABEL = {
  [STEP_STATE.DONE]: "Done",
  [STEP_STATE.ACTIVE]: "Your move",
  [STEP_STATE.WAITING]: "In progress",
  [STEP_STATE.LOCKED]: "Locked",
  [STEP_STATE.STOPPED]: "Ended",
};

// A progress ring: an SVG circle whose stroke grows with the percentage.
function ProgressRing({ percent }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="#FFC83D"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        <span className="text-3xl font-extrabold">{percent}%</span>
        <span className="text-xs opacity-80">complete</span>
      </div>
    </div>
  );
}

export default function ParticipantDashboard() {
  const { appUser } = useAuth();
  const navigate = useNavigate();
  const { data: participant, loading } = useParticipant(appUser?.id);

  const journey = computeJourney(participant);
  const next = journey.next;

  return (
    <ParticipantLayout
      title={`Welcome, ${participant?.name || appUser?.name || "Changemaker"}`}
      subtitle="Your journey with Amra Notun Network"
    >
      <PageContainer className="py-6 lg:py-8 space-y-6">
        {loading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-500">
            Loading your profile...
          </div>
        ) : !participant ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-500">
            We couldn't find your participant record.
          </div>
        ) : (
          <>
            <div className="rounded-3xl bg-gradient-to-br from-[#2B2368] via-[#5B2A9C] to-[#FF008C] p-6 sm:p-8 text-white shadow-xl">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <ProgressRing percent={journey.percent} />

                <div className="text-center sm:text-left">
                  <p className="text-sm font-semibold uppercase tracking-wide text-pink-100">
                    Level
                  </p>
                  <h2 className="text-3xl font-extrabold">{journey.level}</h2>
                  <p className="mt-2 text-sm text-pink-100">
                    {journey.percent === 100
                      ? "You have unlocked everything so far. Welcome to Classroom!"
                      : next
                      ? `Next quest: ${next.label}. Complete it to level up.`
                      : "Your next step is being prepared by the programme team."}
                  </p>

                  {next && QUEST_ROUTE[next.key] && (
                    <button
                      type="button"
                      onClick={() => navigate(QUEST_ROUTE[next.key])}
                      className="mt-4 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[var(--ann-pink)] shadow hover:opacity-90"
                    >
                      Start the {next.label} quest
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Your Quest Map</h3>
              <p className="text-sm text-gray-500 mt-1">
                Finish the batch and pre-assessment quests, in either order, to unlock Classroom.
              </p>

              <ol className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {journey.steps.map((step, index) => {
                  const clickable = step.state === STEP_STATE.ACTIVE && QUEST_ROUTE[step.key];

                  return (
                    <li key={step.key} className="text-center">
                      <button
                        type="button"
                        disabled={!clickable}
                        onClick={() => clickable && navigate(QUEST_ROUTE[step.key])}
                        className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full border-2 text-3xl transition ${NODE_STYLE[step.state]} ${
                          clickable ? "cursor-pointer hover:scale-105" : "cursor-default"
                        }`}
                        aria-label={`${step.label}: ${STATE_LABEL[step.state]}`}
                      >
                        {step.state === STEP_STATE.LOCKED ? "🔒" : step.state === STEP_STATE.DONE ? "✓" : step.icon}
                      </button>
                      <p className="mt-3 text-xs text-gray-400">Step {index + 1}</p>
                      <p className="text-sm font-bold text-[var(--ann-purple)]">{step.label}</p>
                      <p className="text-xs text-gray-500">{STATE_LABEL[step.state]}</p>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Your Badges</h3>
              <p className="text-sm text-gray-500 mt-1">
                {journey.badges.length} of {journey.steps.length} earned.
              </p>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {journey.steps.map((step) => (
                  <div
                    key={step.key}
                    className={`rounded-2xl border p-4 text-center ${
                      step.done ? "border-amber-200 bg-amber-50" : "border-gray-200 bg-gray-50 opacity-60"
                    }`}
                  >
                    <div className={`text-4xl ${step.done ? "" : "grayscale"}`}>{step.icon}</div>
                    <p className="mt-2 text-sm font-bold text-[var(--ann-purple)]">{step.badge}</p>
                    <p className="mt-1 text-xs text-gray-500">{step.done ? step.blurb : "Not earned yet"}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
                <div>
                  <p className="text-gray-500">Participant Code</p>
                  <p className="font-semibold mt-1">{participant.participant_code || "-"}</p>
                </div>
                <div>
                  <p className="text-gray-500">Cohort</p>
                  <p className="font-semibold mt-1">
                    {participant.cohort_name || "-"}
                    {participant.cohort_code ? ` (${participant.cohort_code})` : ""}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Batch</p>
                  <p className="font-semibold mt-1">{participant.batch_name || "Not chosen yet"}</p>
                </div>
                <div>
                  <p className="text-gray-500">Phone</p>
                  <p className="font-semibold mt-1">{formatBDPhone(participant.phone) || "-"}</p>
                </div>
                <div>
                  <p className="text-gray-500">Selection</p>
                  <p className="font-semibold mt-1">{participant.selection_status || "Pending"}</p>
                </div>
                <div>
                  <p className="text-gray-500">Enrollment</p>
                  <p className="font-semibold mt-1">{participant.enrollment_status || "Pending"}</p>
                </div>
                <div>
                  <p className="text-gray-500">Graduation</p>
                  <p className="font-semibold mt-1">{participant.graduation_status || "Pending"}</p>
                </div>
                <div>
                  <p className="text-gray-500">Project</p>
                  <p className="font-semibold mt-1">{participant.project_status || "Pending"}</p>
                </div>
              </div>
            </div>
          </>
        )}
      </PageContainer>
    </ParticipantLayout>
  );
}
