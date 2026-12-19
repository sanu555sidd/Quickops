import fs from "fs";
import path from "path";
import { runAssignment } from "./assign";
import type { Agent, AssignSummary, QueueRequest } from "./types";
import type { NewRequestInput } from "./validate";

interface Data {
  agents: Agent[];
  requests: QueueRequest[];
}

const DATA_DIR = process.env.QUICKOPS_DATA_DIR || path.join(process.cwd(), "data");
const SEED_FILE = path.join(DATA_DIR, "seed.json");
const STORE_FILE = path.join(DATA_DIR, "store.json");

function loadSeed(): Data {
  const seed = JSON.parse(fs.readFileSync(SEED_FILE, "utf8"));
  return {
    agents: (seed.agents ?? []).map((a: any) => ({
      id: String(a.id),
      name: String(a.name),
      skills: a.skills ?? [],
      capacity: Number(a.capacity ?? a.capacityPoints),
    })),
    requests: (seed.requests ?? []).map((r: any) => ({
      id: String(r.id),
      title: String(r.title),
      priority: Number(r.priority) as 1 | 2 | 3,
      skill: r.skill,
      effortPoints: Number(r.effortPoints),
      createdAt: String(r.createdAt),
      assignedAgentId: null,
      unassignedReason: null,
    })),
  };
}

function save(data: Data) {
  const tmp = STORE_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, STORE_FILE); // atomic replace
}

function load(): Data {
  if (!fs.existsSync(STORE_FILE)) {
    const seeded = loadSeed();
    save(seeded);
    return seeded;
  }
  return JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
}

export function getData(): Data {
  return load();
}

export function addRequest(input: NewRequestInput): QueueRequest {
  const data = load();
  const maxNum = data.requests.reduce((m, r) => {
    const n = parseInt(r.id.replace(/\D/g, ""), 10);
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 100);
  const req: QueueRequest = {
    id: `R${maxNum + 1}`,
    ...input,
    createdAt: new Date().toISOString(),
    assignedAgentId: null,
    unassignedReason: null,
  };
  data.requests.push(req);
  save(data);
  return req;
}

export function runAndSave(): AssignSummary {
  const data = load();
  const { requests, summary } = runAssignment(data.agents, data.requests);
  save({ ...data, requests });
  return summary;
}
