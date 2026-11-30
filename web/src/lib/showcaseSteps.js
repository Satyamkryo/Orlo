// What each phone says at each step. The family phone follows the whole story
// (1 set up, 2 share the code, 3 wait for the first talk, 4 see the update), so it
// shows step 4 only once today's first check-in is saved. The loved one's phone has
// two steps: 2 (enter the code, then talk) and 3 (tap Orlo and talk); before setup
// it shows step 2 as the next thing to come.
export const HINTS = {
  left: {
    1: "Choose Family and set up",
    2: "Share the code with them",
    3: "Waiting for their first talk",
    4: "See the update and alerts",
  },
  right: {
    2: "Choose Loved one, enter the code",
    3: "Tap Orlo and talk",
  },
};

export function activeStep(appState, hasToday) {
  if (!appState || !appState.onboarded) return 1;
  if (!appState.linked) return 2;
  if (!hasToday) return 3;
  return 4;
}

// The step number each phone shows for the current step.
export function shownStep(side, step) {
  if (side === "left") return step;
  return step <= 2 ? 2 : 3;
}
// The chip for one phone: "Step 2 · Enter the code, then talk" and whether it is the live step.
export function phoneChip(side, step) {
  const id = shownStep(side, step);
  return { hint: `Step ${id} \u00b7 ${HINTS[side][id]}`, active: id === step };
}