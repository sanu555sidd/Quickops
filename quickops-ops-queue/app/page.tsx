"use client";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { Agent, AssignSummary, QueueRequest } from "../lib/types";

const REASONS: Record<string, string> = {
  no_matching_skill: "No agent has the required skill",
  no_capacity: "Matching agents lack enough capacity",
};

export default function Page() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [requests, setRequests] = useState<QueueRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [assignFilter, setAssignFilter] = useState("all");
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState<AssignSummary | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ title: "", priority: "2", skill: "api", effortPoints: "1" });

  const load = useCallback(async () => {
    try {
      const [a, r] = await Promise.all([fetch("/api/agents"), fetch("/api/requests")]);
      if (!a.ok || !r.ok) throw new Error();
      setAgents((await a.json()).agents);
      setRequests((await r.json()).requests);
      setLoadError("");
    } catch {
      setLoadError("Could not load the queue. Try refreshing.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const agentName = (id: string | null) => agents.find((a) => a.id === id)?.name ?? id ?? "";

  const visible = useMemo(() => {
    return [...requests]
      .filter((r) => priorityFilter === "all" || r.priority === Number(priorityFilter))
      .filter((r) =>
        assignFilter === "all" ? true : assignFilter === "assigned" ? !!r.assignedAgentId : !r.assignedAgentId
      )
      .sort((a, b) => a.priority - b.priority || Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }, [requests, priorityFilter, assignFilter]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setFieldErrors({});
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          priority: Number(form.priority),
          skill: form.skill,
          effortPoints: Number(form.effortPoints),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFieldErrors(data.details ?? {});
        setNotice({ type: "err", text: data.error ?? "Could not create request" });
        return;
      }
      setNotice({ type: "ok", text: `Created ${data.request.id}` });
      setForm({ ...form, title: "" });
      await load();
    } catch {
      setNotice({ type: "err", text: "Network error while creating request" });
    } finally {
      setSaving(false);
    }
  }

  async function onRun() {
    setRunning(true);
    setNotice(null);
    try {
      const res = await fetch("/api/assign", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error ?? "Assignment failed" });
        return;
      }
      setSummary(data.summary);
      setNotice({ type: "ok", text: `Assignment complete: ${data.summary.assignedCount} assigned` });
      await load();
    } catch {
      setNotice({ type: "err", text: "Network error while running assignment" });
    } finally {
      setRunning(false);
    }
  }

  return (
    <main>
      <h1>QuickOps Ops Queue</h1>

      <section>
        <h2>Add request</h2>
        <form onSubmit={onSubmit} noValidate>
          <div className="row">
            <label style={{ flexBasis: 240 }}>
              Title
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              {fieldErrors.title && <span className="field-err">{fieldErrors.title}</span>}
            </label>
            <label>
              Priority
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="1">1 (highest)</option>
                <option value="2">2</option>
                <option value="3">3</option>
              </select>
              {fieldErrors.priority && <span className="field-err">{fieldErrors.priority}</span>}
            </label>
            <label>
              Skill
              <select value={form.skill} onChange={(e) => setForm({ ...form, skill: e.target.value })}>
                {["api", "ui", "data", "security"].map((s) => <option key={s}>{s}</option>)}
              </select>
              {fieldErrors.skill && <span className="field-err">{fieldErrors.skill}</span>}
            </label>
            <label>
              Effort (1-5)
              <input type="number" min={1} max={5} value={form.effortPoints}
                onChange={(e) => setForm({ ...form, effortPoints: e.target.value })} />
              {fieldErrors.effortPoints && <span className="field-err">{fieldErrors.effortPoints}</span>}
            </label>
            <button type="submit" disabled={saving}>{saving ? "Saving…" : "Add request"}</button>
          </div>
        </form>
      </section>

      <section>
        <div className="row">
          <button onClick={onRun} disabled={running}>{running ? "Running…" : "Run assignment"}</button>
          <label>
            Priority
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="all">All</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
            </select>
          </label>
          <label>
            Assignment
            <select value={assignFilter} onChange={(e) => setAssignFilter(e.target.value)}>
              <option value="all">All</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option>
            </select>
          </label>
        </div>
        {notice && <div className={`msg ${notice.type}`} role="status">{notice.text}</div>}
        {summary && (
          <div className="msg ok">
            Assigned {summary.assignedCount}.{" "}
            {summary.unassigned.length === 0
              ? "No requests left unassigned."
              : "Unassigned: " + summary.unassigned.map((u) => `${u.id} (${u.reason})`).join(", ")}
          </div>
        )}
      </section>

      <section>
        <h2>Queue ({visible.length})</h2>
        {loading && <p>Loading…</p>}
        {loadError && <div className="msg err">{loadError}</div>}
        {!loading && !loadError && visible.length === 0 && <p>No requests match the filters.</p>}
        <div className="cards">
          {visible.map((r) => (
            <div className="card" key={r.id}>
              <div className="meta">
                <strong>{r.id}</strong>
                <span className={`badge p${r.priority}`}>Priority {r.priority}</span>
                <span className="badge">{r.skill}</span>
                <span className="badge">{r.effortPoints} pts</span>
              </div>
              <h3>{r.title}</h3>
              {r.assignedAgentId ? (
                <span className="badge assigned">Assigned to {agentName(r.assignedAgentId)}</span>
              ) : (
                <span className="badge unassigned">
                  Unassigned{r.unassignedReason ? `: ${REASONS[r.unassignedReason]}` : ""}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
