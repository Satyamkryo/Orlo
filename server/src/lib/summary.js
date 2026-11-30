// record → one-line English summary for the family dashboard.
// Pure function: no React, Express or file access.

// Body-part words (English, Hindi, Hinglish) mapped to the English name the family reads.
const BODY_PART_NAMES = {
  knee: ["knee", "घुटना", "घुटने", "ghutna", "ghutne"],
  back: ["back", "कमर", "kamar"],
  head: ["head", "सिर", "sir"],
  leg: ["leg", "पैर", "pair"],
  chest: ["chest", "छाती", "सीना"],
  stomach: ["stomach", "पेट", "pet"],
  hand: ["hand", "हाथ", "haath"],
  shoulder: ["shoulder", "कंधा", "kandha"],
  joint: ["joint"],
  eye: ["eye", "आँख", "आंख"],
};

// "ghutna" becomes "knee". Null when the part is unknown or just "body".
export function englishBodyPart(raw) {
  const word = String(raw || "").trim().toLowerCase();
  if (!word) return null;
  for (const [name, words] of Object.entries(BODY_PART_NAMES)) {
    if (words.includes(word)) return name;
  }
  return null;
}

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
    } else if (!((profile.medicines || []).length > 0)) {
      // Only when none are set. A later talk that did not ask about medicines
      // (they were settled earlier today) says nothing about them.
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
  if (record.pain && record.pain.length > 0) {
    const part = englishBodyPart(record.pain[0].bodyPart);
    parts.push(part ? `Mentioned ${part} pain.` : "Mentioned pain.");
  }
  return parts.join(" ");
}
