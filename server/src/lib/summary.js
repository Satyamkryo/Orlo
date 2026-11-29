// record → one-line English summary for the family dashboard.
// Pure function: no React, Express or file access.

export function buildSummary(record = {}, profile = {}) {
  const name = profile.parentCallName || "Maa";
  const parts = [];
  const meds = record.medicines || [];
  const missed = meds.filter((m) => m.taken === "no");
  if (missed.length === 0) {
    if (meds.length === 2) {
      parts.push(`${name} took her ${meds[0].name} and ${meds[1].name}.`);
    } else if (meds.length === 1) {
      parts.push(`${name} took her ${meds[0].name}.`);
    } else {
      parts.push(`${name} has no medicines to take.`);
    }
  } else {
    for (const m of missed) parts.push(`${name} missed her ${m.name}.`);
    const taken = meds.filter((m) => m.taken === "yes");
    if (taken.length === 1) parts.push(`Took her ${taken[0].name}.`);
    else if (taken.length > 1) {
      parts.push(`Took her ${taken.map((m) => m.name).join(" and ")}.`);
    }
  }
  if (record.meal) parts.push(`Ate ${record.meal}.`);
  if (record.wentOut === true) parts.push("Went out.");
  else if (record.wentOut === false) parts.push("Did not go out.");
  if (record.pain && record.pain.length > 0) parts.push("Mentioned knee pain.");
  return parts.join(" ");
}
