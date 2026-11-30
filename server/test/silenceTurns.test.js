// When nothing is heard (spec 2.10): Orlo waits as long as before, asks again
// up to three times in all, then shows the typing box. Once they have said
// anything, the turn ends after a short pause.
import { describe, it, expect } from "vitest";
import { reducer, initialState, buildQuestions } from "../../web/src/checkin/machine.js";
import { endPauseFor, SHORT_PAUSE_MS, LONG_PAUSE_MS } from "../../web/src/speech/vad.js";

const start = () => reducer(initialState(), { type: "START", questions: buildQuestions({ medicines: [{ id: "m1", name: "BP tablet" }] }), language: "en-IN" });
const toListen = (st) => {
  for (let i = 0; i < 6 && st.phase !== "listen"; i++) st = reducer(st, { type: "SPOKEN" });
  return st;
};

describe("nothing heard", () => {
  it("asks again twice, slower, then offers the typing box on the third silence", () => {
    let st = toListen(start());
    const q = st.qIndex;
    st = reducer(st, { type: "SILENCE" });
    expect(st.say).toMatchObject({ line: "retry_silence", slow: true });
    st = toListen(st);
    st = reducer(st, { type: "SILENCE" });
    expect(st.say).toMatchObject({ line: "retry_silence" });
    st = toListen(st);
    expect(st.offerTyping).toBeFalsy();
    st = reducer(st, { type: "SILENCE" });
    expect(st.phase).toBe("listen");
    expect(st.offerTyping).toBe(true);
    expect(st.qIndex).toBe(q); // never skips the question by itself
  });

  it("a typed answer then moves on, and the next question listens again", () => {
    let st = toListen(start());
    for (let i = 0; i < 3; i++) st = toListen(reducer(st, { type: "SILENCE" }));
    expect(st.offerTyping).toBe(true);
    st = reducer(st, { type: "HEARD", text: "yes", inputMethod: "typed", prompt: "q" });
    st = toListen(reducer(st, { type: "SPOKEN" }));
    st = reducer(st, { type: "HEARD_CONFIRM", text: "yes", inputMethod: "typed", prompt: "q" });
    st = toListen(st);
    expect(st.offerTyping).toBe(false);
    expect(st.silences).toBe(0);
  });
});

describe("after they speak", () => {
  it("ends a short answer after a short pause, a longer one after a little more", () => {
    expect(endPauseFor(600)).toBe(SHORT_PAUSE_MS);
    expect(endPauseFor(4000)).toBe(LONG_PAUSE_MS);
    expect(LONG_PAUSE_MS).toBeLessThan(3000);
  });
});
