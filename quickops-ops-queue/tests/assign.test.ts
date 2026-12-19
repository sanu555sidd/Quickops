import { describe, expect, it } from "vitest";
import { runAssignment } from "../lib/assign";
import type { Agent, QueueRequest, Skill } from "../lib/types";

const agents: Agent[] = [
  { id: "A1", name: "Anika", skills: ["api", "ui"], capacity: 4 },
  { id: "A2", name: "Dev", skills: ["api", "data"], capacity: 5 },
  { id: "A3", name: "Mira", skills: ["ui", "data"], capacity: 3 },
];

let n = 0;
const req = (o: Partial<QueueRequest> & { skill: Skill }): QueueRequest => ({
  id: `R${100 + ++n}`,
  title: "Test request",
  priority: 1,
  effortPoints: 1,
  createdAt: "2026-11-10T09:00:00Z",
  assignedAgentId: null,
  unassignedReason: null,
  ...o,
});

const byId = (rs: QueueRequest[], id: string) => rs.find((r) => r.id === id)!;

describe("assignment rules", () => {
  it("records no_matching_skill when no agent has the skill", () => {
    const r = req({ id: "R1", skill: "security" });
    const out = runAssignment(agents, [r]);
    expect(byId(out.requests, "R1").unassignedReason).toBe("no_matching_skill");
    expect(out.summary.unassignedIds).toEqual(["R1"]);
  });

  it("records no_capacity when skilled agents lack capacity", () => {
    const r = req({ id: "R1", skill: "ui", effortPoints: 5 });
    const out = runAssignment(agents, [r]);
    expect(byId(out.requests, "R1").unassignedReason).toBe("no_capacity");
  });

  it("picks the agent with the most capacity remaining after assignment", () => {
    const r = req({ id: "R1", skill: "api", effortPoints: 3 });
    const out = runAssignment(agents, [r]);
    expect(byId(out.requests, "R1").assignedAgentId).toBe("A2");
  });

  it("breaks ties by lowest agent ID", () => {
    const two: Agent[] = [
      { id: "A2", name: "B", skills: ["api"], capacity: 3 },
      { id: "A1", name: "A", skills: ["api"], capacity: 3 },
    ];
    const out = runAssignment(two, [req({ id: "R1", skill: "api" })]);
    expect(byId(out.requests, "R1").assignedAgentId).toBe("A1");
  });

  it("orders by priority, then createdAt, then ID", () => {
    const one: Agent[] = [{ id: "A1", name: "A", skills: ["api"], capacity: 1 }];
    const rs = [
      req({ id: "R3", skill: "api", priority: 2, createdAt: "2026-11-10T08:00:00Z" }),
      req({ id: "R2", skill: "api", priority: 1, createdAt: "2026-11-10T09:00:00Z" }),
      req({ id: "R1", skill: "api", priority: 1, createdAt: "2026-11-10T09:00:00Z" }),
    ];
    const out = runAssignment(one, rs);
    expect(out.summary.assignedIds).toEqual(["R1"]);
    expect(byId(out.requests, "R2").unassignedReason).toBe("no_capacity");
  });

  it("counts existing assignments against capacity and never changes them", () => {
    const existing = req({ id: "R1", skill: "ui", effortPoints: 3, assignedAgentId: "A3" });
    const fresh = req({ id: "R2", skill: "ui", effortPoints: 2 });
    const out = runAssignment(agents, [existing, fresh]);
    expect(byId(out.requests, "R1").assignedAgentId).toBe("A3");
    expect(byId(out.requests, "R2").assignedAgentId).toBe("A1"); // A3 is full
  });

  it("is idempotent on a second run", () => {
    const rs = [
      req({ id: "R1", skill: "api", effortPoints: 3 }),
      req({ id: "R2", skill: "security" }),
      req({ id: "R3", skill: "data", effortPoints: 5 }),
      req({ id: "R4", skill: "data", effortPoints: 5 }),
    ];
    const first = runAssignment(agents, rs);
    const second = runAssignment(agents, first.requests);
    expect(second.requests).toEqual(first.requests);
    expect(second.summary.assignedCount).toBe(0);
  });

  it("produces the expected result for the supplied seed data", () => {
    const seed = [
      ["R101", 1, "09:00", "api", 3], ["R102", 2, "09:10", "ui", 2], ["R103", 1, "09:20", "data", 2],
      ["R104", 3, "09:30", "api", 1], ["R105", 1, "09:40", "security", 1], ["R106", 2, "09:50", "api", 3],
      ["R107", 2, "10:00", "ui", 2], ["R108", 2, "10:10", "data", 3], ["R109", 3, "10:20", "data", 1],
    ].map(([id, p, t, s, e]) =>
      req({ id: id as string, priority: p as 1 | 2 | 3, createdAt: `2026-11-10T${t}:00Z`, skill: s as Skill, effortPoints: e as number })
    );
    const { requests } = runAssignment(agents, seed);
    const got = Object.fromEntries(requests.map((r) => [r.id, r.assignedAgentId ?? r.unassignedReason]));
    expect(got).toEqual({
      R101: "A2", R102: "A1", R103: "A3", R104: "A2", R105: "no_matching_skill",
      R106: "no_capacity", R107: "A1", R108: "no_capacity", R109: "A2",
    });
  });
});
