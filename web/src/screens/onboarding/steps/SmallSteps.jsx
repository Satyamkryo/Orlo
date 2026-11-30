import { useState } from "react";
import { CALL_NAMES, RELATIONSHIPS, SITUATIONS, RELATIONSHIP_OTHER_MAX, SITUATION_OTHER_MAX, phoneOk } from "../../../lib/profileOptions.js";
import { Chip, TextField } from "../../../components/onb/fields.jsx";
import { phoneInput } from "../../../lib/phoneInput.js";

// The small question screens of the setup wizard. Each returns the content
// and a `valid` flag through the shared `STEPS` table in Setup.jsx.

export function NameStep({ form, set }) {
  return (
    <TextField id="childName" label="Your name" value={form.childName} onChange={(e) => set("childName", e.target.value)} placeholder="e.g. Rahul" suggestions={["Rahul", "Priya"]} autoFocus />
  );
}

export function LovedStep({ form, set }) {
  const bad = !phoneOk(form.parentPhone);
  return (
    <>
      <TextField id="parentName" label="Their name" value={form.parentName} onChange={(e) => set("parentName", e.target.value)} placeholder="e.g. Sarojini" suggestions={["Sarojini", "Lakshmi"]} autoFocus />
      <TextField
        id="parentPhone"
        className="mt-4"
        label="Their phone (optional)"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        maxLength={16}
        value={form.parentPhone || ""}
        onChange={(e) => set("parentPhone", phoneInput(e.target.value))}
        placeholder="e.g. +91 98765 43210"
        suggestions={["+910000000000"]}
        aria-invalid={bad}
        helper={bad ? "Use digits, with an optional + at the start." : "Used for the Call button when something worries Orlo. Stays private."}
      />
    </>
  );
}

export function CallStep({ form, set }) {
  const current = form.parentCallName || "";
  const [other, setOther] = useState(Boolean(current) && !CALL_NAMES.includes(current));
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Common names">
        {CALL_NAMES.map((n) => (
          <Chip
            key={n}
            selected={!other && current === n}
            onClick={() => {
              setOther(false);
              set("parentCallName", n);
            }}
          >
            {n}
          </Chip>
        ))}
        <Chip
          selected={other}
          onClick={() => {
            setOther(true);
            if (CALL_NAMES.includes(current)) set("parentCallName", "");
          }}
        >
          Something else
        </Chip>
      </div>
      {other && (
        <TextField
          id="parentCallName"
          label="What should Orlo call them?"
          value={current}
          maxLength={30}
          onChange={(e) => set("parentCallName", e.target.value)}
          placeholder="e.g. Bua"
          suggestions={["Bua", "Dadi"]}
          autoFocus
        />
      )}
    </>
  );
}

export function RelationshipStep({ form, set }) {
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Relationship">
        {RELATIONSHIPS.map(([id, label]) => (
          <Chip key={id} selected={form.relationship === id} onClick={() => set("relationship", id)}>
            {label}
          </Chip>
        ))}
      </div>
      {form.relationship === "other" && (
        <TextField
          id="relationshipOther"
          className="mt-4"
          label="Who are they to you?"
          value={form.relationshipOther || ""}
          maxLength={RELATIONSHIP_OTHER_MAX}
          onChange={(e) => set("relationshipOther", e.target.value)}
          placeholder="e.g. Aunt, neighbour, mother-in-law"
          suggestions={["Aunt", "Neighbour"]}
          autoFocus
        />
      )}
    </>
  );
}

export function SituationsStep({ form, set }) {
  const list = form.situations || [];
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="What they are going through">
        {SITUATIONS.map(([id, label]) => (
          <Chip
            key={id}
            selected={list.includes(id)}
            onClick={() => set("situations", list.includes(id) ? list.filter((s) => s !== id) : [...list, id])}
          >
            {label}
          </Chip>
        ))}
      </div>
      {list.includes("other") && (
        <TextField
          id="situationOther"
          className="mt-4"
          label="What are they going through?"
          value={form.situationOther || ""}
          maxLength={SITUATION_OTHER_MAX}
          onChange={(e) => set("situationOther", e.target.value)}
          placeholder="e.g. Recovering from a fall"
          suggestions={["Recovering from a fall"]}
          helper="In your own words. Never said to them."
          autoFocus
        />
      )}
    </>
  );
}

const PRESET_TIMES = [
  ["07:00", "7:00 AM"],
  ["08:00", "8:00 AM"],
  ["09:00", "9:00 AM"],
];

const UPDATE_PRESET_TIMES = [
  ["18:00", "6:00 PM"],
  ["19:00", "7:00 PM"],
  ["20:00", "8:00 PM"],
];

export function TimeStep({ form, set }) {
  const isPreset = PRESET_TIMES.some(([t]) => t === form.checkinTime);
  const [custom, setCustom] = useState(!isPreset);
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Check-in time">
        {PRESET_TIMES.map(([t, label]) => (
          <Chip
            key={t}
            selected={!custom && form.checkinTime === t}
            onClick={() => {
              setCustom(false);
              set("checkinTime", t);
            }}
          >
            {label}
          </Chip>
        ))}
        <Chip selected={custom} onClick={() => setCustom(true)}>
          Custom
        </Chip>
      </div>
      {custom && (
        <TextField id="checkinTime" label="Time" type="time" value={form.checkinTime} onChange={(e) => set("checkinTime", e.target.value)} />
      )}
    </>
  );
}

// The family's daily update time (spec 2.24): validated HH:MM like the check-in time.
export function UpdateTimeStep({ form, set }) {
  const value = form.familyUpdateTime || "20:00";
  const isPreset = UPDATE_PRESET_TIMES.some(([t]) => t === value);
  const [custom, setCustom] = useState(!isPreset);
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Daily update time">
        {UPDATE_PRESET_TIMES.map(([t, label]) => (
          <Chip
            key={t}
            selected={!custom && value === t}
            onClick={() => {
              setCustom(false);
              set("familyUpdateTime", t);
            }}
          >
            {label}
          </Chip>
        ))}
        <Chip selected={custom} onClick={() => setCustom(true)}>
          Custom
        </Chip>
      </div>
      {custom && (
        <TextField id="familyUpdateTime" label="Time" type="time" value={value} onChange={(e) => set("familyUpdateTime", e.target.value)} />
      )}
    </>
  );
}
