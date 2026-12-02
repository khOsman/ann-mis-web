import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import ParticipantLayout from "../../../layouts/ParticipantLayout";
import PageContainer from "../../../layouts/PageContainer";
import QuestCelebration from "../../../components/participants/QuestCelebration";
import { useAlert } from "../../../context/AlertContext";
import { useAuth } from "../../../context/AuthContext";
import { useParticipant } from "../../../hooks";
import { ROUTES } from "../../../constants/routes";
import {
  ASSESSMENT_QUESTIONS,
  ASSESSMENT_QUESTION_COUNT,
  ASSESSMENT_SECTIONS,
} from "../../../constants/assessment";
import { getAssessmentProgress, saveAssessment } from "../../../services/participantQuestService";
import { isEnrolled } from "../../../services/journeyProgress";

const MAX_TEXT = 2000;
const LETTERS = ["A", "B", "C", "D"];

const isAnswered = (answers, question) => Boolean(String(answers[question.id] ?? "").trim());

// Quest 2: the pre-assessment, played one question at a time. Progress is saved
// on the server as the participant moves on, so they can leave and resume. It is
// a starting-level quiz: one attempt, no time limit, no pass mark; finishing it
// is what counts. The participant never sees the answers or a score.
export default function ParticipantPreAssessment() {
  const { appUser } = useAuth();
  const { showAlert } = useAlert();
  const navigate = useNavigate();
  const { data: participant, loading: loadingParticipant } = useParticipant(appUser?.id);

  const [stage, setStage] = useState("loading"); // loading | intro | question | review | done
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(null);

  const enrolled = isEnrolled(participant);

  useEffect(() => {
    if (loadingParticipant || !enrolled) return undefined;

    let cancelled = false;

    getAssessmentProgress()
      .then((state) => {
        if (cancelled) return;

        setAnswers(state.answers || {});
        setStage(state.completed ? "done" : "intro");
      })
      .catch((error) => {
        if (cancelled) return;

        console.error("Failed to load the assessment:", error);
        showAlert("error", error.message || "Could not load the assessment.");
        setStage("intro");
      });

    return () => {
      cancelled = true;
    };
  }, [loadingParticipant, enrolled, showAlert]);

  const question = ASSESSMENT_QUESTIONS[index];
  const answeredCount = useMemo(
    () => ASSESSMENT_QUESTIONS.filter((item) => isAnswered(answers, item)).length,
    [answers]
  );
  const sectionNumber = ASSESSMENT_SECTIONS.indexOf(question?.section) + 1;
  const firstInSection = index === 0 || ASSESSMENT_QUESTIONS[index - 1].section !== question?.section;

  const setAnswer = (id, value) => setAnswers((prev) => ({ ...prev, [id]: value }));

  // Progress is saved whenever the participant moves on. A failed save never
  // blocks them: the answers are still on screen and are saved again next time.
  const saveProgress = async () => {
    try {
      await saveAssessment({ answers, submit: false });
    } catch (error) {
      console.warn("Could not save progress:", error);
      showAlert("warning", "We could not save your progress just now, but you can keep going.");
    }
  };

  const start = () => {
    const firstOpen = ASSESSMENT_QUESTIONS.findIndex((item) => !isAnswered(answers, item));

    setIndex(firstOpen === -1 ? 0 : firstOpen);
    setStage(firstOpen === -1 ? "review" : "question");
  };

  const goNext = async () => {
    setBusy(true);
    await saveProgress();
    setBusy(false);

    if (index >= ASSESSMENT_QUESTION_COUNT - 1) setStage("review");
    else setIndex(index + 1);
  };

  const goBack = () => {
    if (index > 0) setIndex(index - 1);
  };

  const submit = async () => {
    setBusy(true);

    try {
      const result = await saveAssessment({ answers, submit: true });

      setCelebrate({ unlocked: result.classroomUnlocked });
      setStage("done");
    } catch (error) {
      showAlert("error", error.message || "Could not submit the assessment.");
    } finally {
      setBusy(false);
    }
  };

  const shell = (children) => (
    <ParticipantLayout title="Pre-Assessment" subtitle="Quest 2: show us where you are starting from">
      <PageContainer className="py-6 lg:py-8">{children}</PageContainer>
    </ParticipantLayout>
  );

  if (loadingParticipant) {
    return shell(<div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-500">Loading...</div>);
  }

  if (!enrolled) {
    return shell(
      <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
        <p className="text-5xl">🔒</p>
        <h3 className="mt-3 text-lg font-bold text-[var(--ann-text-dark)]">This quest unlocks when you enrol</h3>
        <p className="mt-2 text-sm text-gray-500">
          Once the programme team confirms your enrollment, you can take the pre-assessment here.
        </p>
      </div>
    );
  }

  if (stage === "loading") {
    return shell(<div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-500">Loading your quiz...</div>);
  }

  if (stage === "done") {
    return shell(
      <>
        <div className="bg-white border border-green-200 rounded-2xl p-8 text-center shadow-sm">
          <p className="text-6xl">🧠</p>
          <h3 className="mt-3 text-2xl font-extrabold text-[var(--ann-text-dark)]">Pre-assessment complete</h3>
          <p className="mt-2 text-sm text-gray-600">
            Thank you! Your starting point is saved. You will take the same kind of quiz again later, so you can see how far you have grown.
          </p>
          <p className="mt-4 inline-block rounded-full bg-amber-50 px-4 py-2 text-sm font-bold text-amber-700">
            🏅 Badge earned: Baseline Set
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => navigate(ROUTES.participantHome)}
              className="rounded-xl bg-[var(--ann-pink)] px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
            >
              Back to my journey
            </button>
          </div>
        </div>

        <QuestCelebration
          open={Boolean(celebrate)}
          title="Quest complete!"
          message="You finished the pre-assessment. Great start!"
          badgeIcon="🧠"
          badgeName="Baseline Set"
          unlockMessage={celebrate?.unlocked ? "Classroom is now unlocked! 🎉" : "Choose your batch to unlock Classroom."}
          actionLabel="Back to my journey"
          onContinue={() => navigate(ROUTES.participantHome)}
        />
      </>
    );
  }

  if (stage === "intro") {
    const resuming = answeredCount > 0;

    return shell(
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8 max-w-2xl mx-auto text-center">
        <p className="text-6xl">🧠</p>
        <h3 className="mt-3 text-2xl font-extrabold text-[var(--ann-text-dark)]">Pre-Assessment Quest</h3>
        <p className="mt-3 text-sm text-gray-600">
          {ASSESSMENT_QUESTION_COUNT} questions across {ASSESSMENT_SECTIONS.length} topics. It is not a pass or fail test:
          it shows where you are starting so we can see how much you grow. Answer honestly, take your time, and
          your progress is saved as you go.
        </p>

        <ul className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <li className="rounded-xl bg-gray-50 p-3">One attempt</li>
          <li className="rounded-xl bg-gray-50 p-3">No time limit</li>
          <li className="rounded-xl bg-gray-50 p-3">Save and continue later</li>
        </ul>

        {resuming && (
          <p className="mt-5 text-sm font-semibold text-[var(--ann-pink)]">
            You have answered {answeredCount} of {ASSESSMENT_QUESTION_COUNT}. Pick up where you left off.
          </p>
        )}

        <button
          type="button"
          onClick={start}
          className="mt-6 rounded-xl bg-[var(--ann-pink)] px-8 py-3 text-sm font-bold text-white hover:opacity-90"
        >
          {resuming ? "Continue the quest" : "Start the quest"}
        </button>
      </div>
    );
  }

  if (stage === "review") {
    const missing = ASSESSMENT_QUESTIONS.filter((item) => !isAnswered(answers, item));

    return shell(
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6 sm:p-8 max-w-3xl mx-auto">
        <h3 className="text-xl font-extrabold text-[var(--ann-text-dark)]">Review your answers</h3>
        <p className="mt-1 text-sm text-gray-500">
          {missing.length === 0
            ? "Every question is answered. You can still change any answer before you submit."
            : `${missing.length} question(s) still need an answer. Tap a number to go to it.`}
        </p>

        <div className="mt-5 grid grid-cols-7 sm:grid-cols-10 gap-2">
          {ASSESSMENT_QUESTIONS.map((item, position) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setIndex(position);
                setStage("question");
              }}
              className={`h-10 rounded-lg border text-sm font-bold ${
                isAnswered(answers, item)
                  ? "border-green-200 bg-green-50 text-green-700"
                  : "border-red-200 bg-red-50 text-red-600"
              }`}
            >
              {item.no}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(ASSESSMENT_QUESTION_COUNT - 1);
              setStage("question");
            }}
            className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 hover:border-gray-400"
          >
            Back to questions
          </button>
          <button
            type="button"
            disabled={missing.length > 0 || busy}
            onClick={submit}
            className="rounded-xl bg-[var(--ann-pink)] px-6 py-3 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Submitting..." : "Submit and finish the quest"}
          </button>
        </div>
      </div>
    );
  }

  // stage === "question"
  const answered = isAnswered(answers, question);
  const percent = Math.round((answeredCount / ASSESSMENT_QUESTION_COUNT) * 100);
  const isLast = index === ASSESSMENT_QUESTION_COUNT - 1;

  return shell(
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-gray-600">
          <span>
            Question {index + 1} of {ASSESSMENT_QUESTION_COUNT}
          </span>
          <span>{percent}% answered</span>
        </div>
        <div className="mt-1 h-3 rounded-full bg-gray-200 overflow-hidden">
          <div
            className="h-3 rounded-full bg-gradient-to-r from-[#FF008C] to-[#FFC83D]"
            style={{ width: `${percent}%`, transition: "width 0.4s ease-out" }}
          />
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-bold text-[var(--ann-purple)]">
            Topic {sectionNumber} of {ASSESSMENT_SECTIONS.length}
          </span>
          <span className="text-xs text-gray-500">{question.section}</span>
        </div>

        {firstInSection && (
          <p className="mt-3 rounded-xl bg-pink-50 px-4 py-2 text-sm font-semibold text-[var(--ann-pink)]">
            New topic: {question.section}
          </p>
        )}

        <h3 className="mt-5 text-lg font-bold text-[var(--ann-text-dark)] whitespace-pre-wrap">{question.text}</h3>

        {question.type === "single" ? (
          <div className="mt-5 space-y-3" role="radiogroup" aria-label={`Question ${question.no}`}>
            {question.options.map((option, position) => {
              const selected = answers[question.id] === option.id;

              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswer(question.id, option.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left transition ${
                    selected
                      ? "border-[var(--ann-pink)] bg-pink-50"
                      : "border-gray-200 hover:border-[var(--ann-pink)]"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      selected ? "bg-[var(--ann-pink)] text-white" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {LETTERS[position]}
                  </span>
                  <span className="pt-1 text-sm text-gray-800 whitespace-pre-wrap">{option.text}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-5">
            <textarea
              value={answers[question.id] || ""}
              onChange={(e) => setAnswer(question.id, e.target.value.slice(0, MAX_TEXT))}
              rows={6}
              placeholder="Write your answer here..."
              className="w-full rounded-xl border-2 border-gray-200 px-4 py-3 text-sm focus:border-[var(--ann-pink)] focus:outline-none"
            />
            <p className="mt-1 text-right text-xs text-gray-400">
              {(answers[question.id] || "").length} / {MAX_TEXT}
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            disabled={index === 0 || busy}
            className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 hover:border-gray-400 disabled:opacity-40"
          >
            Back
          </button>

          <button
            type="button"
            onClick={goNext}
            disabled={!answered || busy}
            className="rounded-xl bg-[var(--ann-pink)] px-6 py-3 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Saving..." : isLast ? "Review answers" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
