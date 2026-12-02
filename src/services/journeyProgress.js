// The participant's journey as a game: six milestones, a percentage, a level
// and a badge for each milestone reached. Pure functions of the participant
// record, so the participant's dashboard and the staff progress page agree.
//
//   Registered -> Selected -> Enrolled -> [Batch chosen + Pre-assessment] -> Classroom
//
// Batch and pre-assessment are two quests available once enrolled, in either
// order; Classroom unlocks when both are done.

export const STEP_STATE = {
  DONE: "done",
  ACTIVE: "active", // the participant can do this now
  WAITING: "waiting", // a programme step that staff complete
  LOCKED: "locked",
  STOPPED: "stopped", // the journey ended here (rejected / cancelled)
};

export const MILESTONES = [
  { key: "registered", label: "Registered", badge: "Changemaker", icon: "🌱", blurb: "You joined the programme." },
  { key: "selected", label: "Selected", badge: "Chosen One", icon: "⭐", blurb: "The committee selected you." },
  { key: "enrolled", label: "Enrolled", badge: "Enrolled Hero", icon: "🎒", blurb: "Your place is confirmed." },
  { key: "batch", label: "Batch chosen", badge: "Squad Member", icon: "👥", blurb: "You picked your batch." },
  { key: "preAssessment", label: "Pre-assessment", badge: "Baseline Set", icon: "🧠", blurb: "You completed the starting quiz." },
  { key: "classroom", label: "Classroom", badge: "Classroom Unlocked", icon: "🏫", blurb: "Classroom is open for you." },
];

export const PRE_ASSESSMENT = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
};

export const preAssessmentStatusOf = (participant) =>
  participant?.pre_assessment_status === PRE_ASSESSMENT.COMPLETED
    ? PRE_ASSESSMENT.COMPLETED
    : PRE_ASSESSMENT.NOT_STARTED;

export const isEnrolled = (participant) => participant?.enrollment_status === "Enrolled";

const LEVELS = [
  { min: 100, name: "Changemaker" },
  { min: 67, name: "Pathfinder" },
  { min: 34, name: "Challenger" },
  { min: 0, name: "Explorer" },
];

export const levelFor = (percent) => LEVELS.find((level) => percent >= level.min).name;

// Returns { steps: [{ ...milestone, done, state }], percent, level, badges,
// next } for one participant record.
export const computeJourney = (participant) => {
  const p = participant || {};
  const enrolled = isEnrolled(p);
  const ended = ["Rejected", "Cancelled"].includes(p.selection_status) || p.enrollment_status === "Cancelled";

  const done = {
    registered: p.registration_status === "Registered" || Boolean(p.participant_code),
    selected: p.selection_status === "Selected",
    enrolled,
    batch: Boolean(p.batch_id),
    preAssessment: p.pre_assessment_status === PRE_ASSESSMENT.COMPLETED,
    classroom: p.classroom_unlocked === true,
  };

  const stateOf = (key) => {
    if (done[key]) return STEP_STATE.DONE;

    switch (key) {
      case "selected":
      case "enrolled":
        return ended ? STEP_STATE.STOPPED : STEP_STATE.WAITING;
      case "batch":
      case "preAssessment":
        return enrolled ? STEP_STATE.ACTIVE : STEP_STATE.LOCKED;
      default:
        return STEP_STATE.LOCKED;
    }
  };

  const steps = MILESTONES.map((milestone) => ({
    ...milestone,
    done: done[milestone.key],
    state: stateOf(milestone.key),
  }));

  const doneCount = steps.filter((step) => step.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);

  return {
    steps,
    percent,
    level: levelFor(percent),
    badges: steps.filter((step) => step.done),
    next: steps.find((step) => step.state === STEP_STATE.ACTIVE) || null,
  };
};
