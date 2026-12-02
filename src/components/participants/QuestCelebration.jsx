import { useMemo } from "react";

const COLORS = ["#FF008C", "#2B2368", "#FFC83D", "#22C1A6", "#4F8CFF", "#FF6B6B", "#FFFFFF"];
const PIECES = 60;

// Deterministic pseudo-random in [0, 1), so the confetti layout is stable.
const seeded = (seed) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;

  return x - Math.floor(x);
};

// A full-screen "quest complete" celebration: confetti, the badge just earned,
// and one button to carry on. Motion is pure CSS and switches off for people
// who have asked their device to reduce motion.
export default function QuestCelebration({
  open,
  title,
  message,
  badgeIcon = "🏅",
  badgeName = "",
  unlockMessage = "",
  actionLabel = "Continue",
  onContinue,
}) {
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, index) => ({
        id: index,
        left: seeded(index + 1) * 100,
        size: 6 + seeded(index + 101) * 8,
        color: COLORS[index % COLORS.length],
        delay: seeded(index + 201) * 3,
        duration: 3.5 + seeded(index + 301) * 3.5,
        round: index % 3 === 0,
        drift: (seeded(index + 401) - 0.5) * 120,
      })),
    []
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#2B2368]/95 via-[#5B2A9C]/95 to-[#FF008C]/95 px-4">
      <style>{`
        @keyframes qc-fall {
          0% { transform: translate3d(0, -12vh, 0) rotate(0deg); opacity: 0; }
          8% { opacity: 1; }
          100% { transform: translate3d(var(--drift), 112vh, 0) rotate(720deg); opacity: 0.9; }
        }
        @keyframes qc-pop {
          0% { transform: scale(0); opacity: 0; }
          60% { transform: scale(1.18); opacity: 1; }
          100% { transform: scale(1); }
        }
        @keyframes qc-rise {
          from { transform: translateY(16px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .qc-fall { animation: qc-fall linear infinite; }
        .qc-pop { animation: qc-pop 0.7s cubic-bezier(0.2, 0.9, 0.3, 1.2) both; }
        .qc-rise { animation: qc-rise 0.6s ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .qc-fall { display: none; }
          .qc-pop, .qc-rise { animation: none; }
        }
      `}</style>

      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {pieces.map((piece) => (
          <span
            key={piece.id}
            className="qc-fall absolute top-0 block"
            style={{
              left: `${piece.left}%`,
              width: `${piece.size}px`,
              height: `${piece.round ? piece.size : piece.size * 1.6}px`,
              backgroundColor: piece.color,
              borderRadius: piece.round ? "9999px" : "2px",
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              "--drift": `${piece.drift}px`,
            }}
          />
        ))}
      </div>

      <div role="status" className="relative z-10 w-full max-w-md rounded-3xl bg-white/95 p-8 text-center shadow-2xl">
        <div className="qc-pop mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#FFC83D] to-[#FF8A00] text-5xl shadow-lg">
          {badgeIcon}
        </div>

        <h2 className="qc-rise mt-6 text-3xl font-extrabold text-[#2B2368]" style={{ animationDelay: "0.4s" }}>
          {title}
        </h2>

        {message && (
          <p className="qc-rise mt-3 text-base text-gray-700" style={{ animationDelay: "0.55s" }}>
            {message}
          </p>
        )}

        {badgeName && (
          <p
            className="qc-rise mt-5 inline-block rounded-full bg-pink-50 px-4 py-2 text-sm font-bold text-[#FF008C]"
            style={{ animationDelay: "0.7s" }}
          >
            New badge: {badgeName}
          </p>
        )}

        {unlockMessage && (
          <p className="qc-rise mt-4 text-sm font-semibold text-green-700" style={{ animationDelay: "0.85s" }}>
            {unlockMessage}
          </p>
        )}

        <button
          type="button"
          onClick={onContinue}
          className="qc-rise mt-7 w-full rounded-xl bg-[var(--ann-pink)] py-3 font-semibold text-white hover:opacity-90"
          style={{ animationDelay: "1s" }}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
