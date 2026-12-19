import { SKILLS, type Skill } from "./types";

export interface NewRequestInput {
  title: string;
  priority: 1 | 2 | 3;
  skill: Skill;
  effortPoints: number;
}

export function validateNewRequest(
  body: unknown
): { ok: true; value: NewRequestInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: { body: "Request body must be a JSON object" } };
  }
  const b = body as Record<string, unknown>;

  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (typeof b.title !== "string" || title.length < 3 || title.length > 120) {
    errors.title = "title must be a string of 3-120 characters";
  }
  if (!(b.priority === 1 || b.priority === 2 || b.priority === 3)) {
    errors.priority = "priority must be 1, 2, or 3";
  }
  if (typeof b.skill !== "string" || !(SKILLS as readonly string[]).includes(b.skill)) {
    errors.skill = "skill must be one of: " + SKILLS.join(", ");
  }
  if (
    typeof b.effortPoints !== "number" ||
    !Number.isInteger(b.effortPoints) ||
    b.effortPoints < 1 ||
    b.effortPoints > 5
  ) {
    errors.effortPoints = "effortPoints must be an integer from 1 to 5";
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      priority: b.priority as 1 | 2 | 3,
      skill: b.skill as Skill,
      effortPoints: b.effortPoints as number,
    },
  };
}
