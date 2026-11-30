// What each phone says at each step. The family phone follows the whole story
// (1 set up, 2 share the code, 3 wait for the first talk, 4 see the update), so it
// shows step 4 only once today's first check-in is saved. The loved one's phone has
// two steps: 2 (enter the code, then talk) and 3 (tap Orlo and talk); before setup
// it shows step 2 as the next thing to come.
export const HINTS = {
  left: {
    1: "Set up as the family member",
    2: "Share the code with them",
    3: "Waiting for their first talk",
    4: "See the update and alerts",
  },
  right: {
    2: "Enter the code, then talk",
    3: "Tap Orlo and talk",
  },
};

export function activeStep(appState, hasToday) {
  if (!appState || !appState.onboarded) return 1;
  if (!appState.linked) return 2;
  if (!hasToday) return 3;
  return 4;
}

// The step number each role shows for the current step.
export function shownStep(role, step) {
  if (role === "family") return step;
  return step <= 2 ? 2 : 3;
}

// What a showcase phone is called under the frame: neutral until its user has
// chosen who the phone is for.
export function phoneLabel(role, slot) {
  if (role === "family") return "Family app";
  if (role === "loved") return "Loved one's app";
  return `Phone ${slot}`;
}

// The chip for one phone, e.g. "Step 2 · Enter the code, then talk", and whether
// it is the live step. Before a role is chosen both phones show the same hint.
export function phoneChip(role, step) {
  if (!role) return { hint: "Tap Get started, then choose whose phone this is", active: step === 1 };
  const id = shownStep(role, step);
  return { hint: `Step ${id} \u00b7 ${HINTS[role === "family" ? "left" : "right"][id]}`, active: id === step };
}