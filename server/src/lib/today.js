// Today's card for the family (pure: no Express, no file access).
//
// Every check-in saves its own summary and record once, when it is saved, so
// the card never changes until the next check-in. With more than one check-in
// today the talks are listed in order and the record is merged across them.
// A new day starts empty: only check-ins dated today (Asia/Kolkata) count.

const byTime = (a, b) => String(a.completedAt || a.startedAt || "").localeCompare(String(b.completedAt || b.startedAt || ""));

// One medicine's answer across the day: any "yes" wins, then any "no".
function mergeTaken(values) {
  if (values.includes("yes")) return "yes";
  if (values.includes("no")) return "no";
  return "unclear";
}

// The day's record from all of today's check-ins, oldest first.
// Later answers fill in what earlier ones left unclear.
export function mergeRecords(checkins = []) {
  const list = [...(checkins || [])].filter((c) => c && c.record).sort(byTime);
  if (list.length === 0) return null;
  if (list.length === 1) return list[0].record;

  const meds = new Map();
  for (const c of list) {
    for (const m of c.record.medicines || []) {
      const key = m.id || m.name;
      const prev = meds.get(key);
      meds.set(key, { ...(prev || m), taken: mergeTaken([...(prev ? [prev.taken] : []), m.taken]) });
    }
  }
  const lastKnown = (key) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const v = list[i].record[key];
      if (v !== null && v !== undefined && v !== "") return v;
    }
    return null;
  };
  const pain = [];
  const seenPain = new Set();
  for (const c of list) {
    for (const p of c.record.pain || []) {
      const key = String(p.bodyPart || p.words || "").toLowerCase();
      if (seenPain.has(key)) continue;
      seenPain.add(key);
      pain.push(p);
    }
  }
  const any = (key) => list.some((c) => c.record[key] === true);
  const concat = (key) => {
    const out = [];
    const seen = new Set();
    for (const c of list) {
      for (const q of c.record[key] || []) {
        const k = typeof q === "string" ? q : q && q.text;
        if (k && !seen.has(k)) {
          seen.add(k);
          out.push(q);
        }
      }
    }
    return out;
  };

  return {
    ...list.at(-1).record,
    medicines: [...meds.values()],
    meal: lastKnown("meal"),
    ateWell: lastKnown("ateWell"),
    wentOut: any("wentOut") ? true : lastKnown("wentOut"),
    metPeople: any("metPeople") ? true : lastKnown("metPeople"),
    pain,
    mood: lastKnown("mood"),
    urgent: any("urgent"),
    urgentWords: [...new Set(list.flatMap((c) => c.record.urgentWords || []))],
    askedQuestions: concat("askedQuestions"),
    requests: concat("requests"),
  };
}

// { checkin, talks, record, signals, summary } for today's card.
//   checkin: the latest check-in (what the card flashes on)
//   talks:   [{ id, at, summary }] one per check-in, oldest first
//   record:  the merged record the tiles read
//   signals: from the latest check-in that has a mood
export function buildToday(checkins = [], todayStr) {
  const list = (checkins || []).filter((c) => c && c.date === todayStr).sort(byTime);
  if (list.length === 0) return { checkin: null, talks: [], record: null, signals: null, summary: null };
  const latest = list.at(-1);
  const withMood = [...list].reverse().find((c) => c.signals && typeof c.signals.mood === "number");
  return {
    checkin: latest,
    talks: list.map((c) => ({ id: c.id, at: c.completedAt || c.startedAt || null, summary: c.summary || "", partial: Boolean(c.partial) })),
    record: mergeRecords(list),
    signals: (withMood || latest).signals || null,
    summary: list.map((c) => c.summary).filter(Boolean).join(" "),
  };
}
