import { describe, expect, it } from "vitest";
import { SEEDS } from "./seed-definitions";
import { serviceDefinitionSchema } from "./service-contract";
import { WORKFLOWS, getWorkflow, stepInputs } from "./workflows";

describe("workflows", () => {
  it("fills step inputs from the answers and earlier steps", () => {
    const wf = getWorkflow("rent-a-room")!;
    const answers = { place: "Room 4B", landlord: "G".padEnd(56, "A"), deposit: 50, rent: 100 };
    expect(stepInputs(wf.steps[1], answers, {})).toEqual({ title: "Security deposit: Room 4B", receiver: answers.landlord, amount: 50 });
    expect(stepInputs(wf.steps[2], answers, { 2: "CESCROW" })).toEqual({ escrowId: "CESCROW", amount: 50 });
    expect(stepInputs(wf.steps[3], answers, {})).toEqual({ to: answers.landlord, amount: 100, memo: "Rent Room 4B" });
  });

  it("leaves a missing earlier result empty", () => {
    expect(stepInputs(getWorkflow("rent-a-room")!.steps[2], { deposit: 1 }, {})).toEqual({ escrowId: "", amount: 1 });
  });

  it("only refers to earlier steps", () => {
    for (const w of WORKFLOWS) {
      w.steps.forEach((s, i) => {
        for (const tpl of Object.values(s.inputs)) {
          for (const m of tpl.matchAll(/step(\d+)\./g)) expect(Number(m[1])).toBeLessThanOrEqual(i);
        }
      });
    }
  });
});

describe("launch catalogue", () => {
  it("every seeded service passes the service contract", () => {
    for (const s of SEEDS) for (const svc of s.services) expect(serviceDefinitionSchema.safeParse(svc.definition).success, svc.slug).toBe(true);
  });

  it("every workflow step points at a seeded action", () => {
    for (const w of WORKFLOWS) {
      for (const step of w.steps) {
        const p = SEEDS.find((s) => s.provider.slug === step.provider);
        const svc = p?.services.find((s) => s.slug === step.service);
        expect(svc?.definition.actions.some((a) => a.key === step.action), `${w.key}: ${step.title}`).toBe(true);
      }
    }
  });
});
