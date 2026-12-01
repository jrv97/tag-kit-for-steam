import { describe, expect, it } from "vitest";
import { make } from "../../tests/helpers/factory";
import { fake } from "../../tests/helpers/fakes";
import { pageTransition } from "../../tests/helpers/surfaces";
import { framePhases, type PageTransitions, pageTransitions } from "./dom";

describe("framePhases", () => {
  it("runs the reads queued for a frame before any write they return", () => {
    const frames = fake.queue();
    const phases = framePhases(frames.frame);
    const steps: unknown[] = [];
    const passes = Array.from({ length: 2 }, () => {
      const write = () => steps.push(write);
      const read = () => {
        steps.push(read);
        return write;
      };
      return { read, write };
    });
    for (const { read } of passes) {
      phases.read(read);
    }
    expect(frames.size).toBe(1);
    frames.run();
    expect(steps).toStrictEqual([
      ...passes.map((each) => each.read),
      ...passes.map((each) => each.write),
    ]);
  });

  it("reports a read or a write that throws and runs the rest of the pass", () => {
    const frames = fake.queue();
    const report = fake.spy((_problem: unknown) => undefined);
    const phases = framePhases(frames.frame, report);
    const [inRead, inWrite] = [new Error(make.text.note()), new Error(make.text.note())];
    const write = fake.spy(() => undefined);
    phases.read(() => {
      throw inRead;
    });
    phases.read(() => () => {
      throw inWrite;
    });
    phases.read(() => write);
    frames.run();
    expect(report.mock.calls).toStrictEqual([[inRead], [inWrite]]);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("leaves a read queued during a pass for the next frame", () => {
    const frames = fake.queue();
    const phases = framePhases(frames.frame);
    const later = fake.spy(() => undefined);
    phases.read(() => () => {
      phases.read(later);
    });
    frames.run();
    expect(later).not.toHaveBeenCalled();
    frames.run();
    expect(later).toHaveBeenCalledTimes(1);
  });
});

describe("pageTransitions", () => {
  const keep = () => undefined;
  const stop = (transitions: PageTransitions) => {
    transitions.unlisten();
  };

  it.each(
    [
      ["pauses once on pagehide", "pagehide", true, keep, [1, 0]],
      ["resumes on a pageshow from the bfcache", "pageshow", true, keep, [0, 1]],
      ["stays paused on a fresh pageshow", "pageshow", false, keep, [0, 0]],
      ["hears nothing once it stops listening", "pagehide", true, stop, [0, 0]],
    ] as const,
  )("%s", (_name, type, persisted, after, calls) => {
    const pause = fake.spy();
    const resume = fake.spy();
    const transitions = pageTransitions(window, pause, resume);
    transitions.listen();
    transitions.listen();
    after(transitions);
    window.dispatchEvent(pageTransition(type, persisted));
    transitions.unlisten();
    expect([pause.mock.calls.length, resume.mock.calls.length]).toStrictEqual(calls);
  });
});
