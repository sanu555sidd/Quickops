import type { Agent, AssignSummary, QueueRequest } from "./types";

const cmpId = (a: string, b: string) =>
  a.localeCompare(b, "en", { numeric: true });

/**
 * Pure assignment. Does not mutate inputs. Existing assignments are never
 * changed; they only consume capacity. Only unassigned requests are processed.
 */
export function runAssignment(
  agents: Agent[],
  requests: QueueRequest[]
): { requests: QueueRequest[]; summary: AssignSummary } {
  const remaining = new Map<string, number>(agents.map((a) => [a.id, a.capacity]));
  for (const r of requests) {
    if (r.assignedAgentId && remaining.has(r.assignedAgentId)) {
      remaining.set(r.assignedAgentId, remaining.get(r.assignedAgentId)! - r.effortPoints);
    }
  }

  const sortedAgents = [...agents].sort((a, b) => cmpId(a.id, b.id));
  const pending = requests
    .filter((r) => !r.assignedAgentId)
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
        cmpId(a.id, b.id)
    );

  const updates = new Map<string, QueueRequest>();
  const assignedIds: string[] = [];
  const unassigned: AssignSummary["unassigned"] = [];

  for (const req of pending) {
    const skilled = sortedAgents.filter((a) => a.skills.includes(req.skill));
    if (skilled.length === 0) {
      updates.set(req.id, { ...req, assignedAgentId: null, unassignedReason: "no_matching_skill" });
      unassigned.push({ id: req.id, reason: "no_matching_skill" });
      continue;
    }
    const eligible = skilled.filter((a) => remaining.get(a.id)! >= req.effortPoints);
    if (eligible.length === 0) {
      updates.set(req.id, { ...req, assignedAgentId: null, unassignedReason: "no_capacity" });
      unassigned.push({ id: req.id, reason: "no_capacity" });
      continue;
    }
    // eligible is already ordered by agent ID, so strict ">" keeps the lowest ID on ties
    let best = eligible[0];
    for (const a of eligible) {
      if (remaining.get(a.id)! > remaining.get(best.id)!) best = a;
    }
    remaining.set(best.id, remaining.get(best.id)! - req.effortPoints);
    updates.set(req.id, { ...req, assignedAgentId: best.id, unassignedReason: null });
    assignedIds.push(req.id);
  }

  return {
    requests: requests.map((r) => updates.get(r.id) ?? r),
    summary: {
      assignedCount: assignedIds.length,
      assignedIds,
      unassigned,
      unassignedIds: unassigned.map((u) => u.id),
    },
  };
}
