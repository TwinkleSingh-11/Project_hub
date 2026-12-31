import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  CheckCircle2,
  FolderKanban,
  GripVertical,
  HelpCircle,
  Layers,
  ListChecks,
  LogOut,
  MessageSquarePlus,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { apiFetch, getToken, setToken } from "./api";
import type { Doubt, Project, Task, User, Workspace } from "./types";

interface DoubtSummary {
  problem: string;
  discussion: string;
  resolution: string;
}

interface DraftTaskItem {
  title: string;
  description: string;
  priority: "low" | "medium" | "high" | "critical";
}

interface RagSource {
  source_type: string;
  source_id: number;
  title: string;
}

const TASK_COLUMNS: {
  key: Task["status"];
  label: string;
  headerPill: string;
  columnTint: string;
}[] = [
    {
      key: "todo",
      label: "To Do",
      headerPill: "bg-purple-100 text-purple-700 border-purple-200",
      columnTint: "bg-white/75 border-purple-200/80",
    },
    {
      key: "in_progress",
      label: "In Progress",
      headerPill: "bg-pink-100 text-pink-700 border-pink-200",
      columnTint: "bg-white/75 border-pink-200/80",
    },
    {
      key: "blocked",
      label: "Blocked",
      headerPill: "bg-rose-100 text-rose-700 border-rose-200",
      columnTint: "bg-rose-50/70 border-rose-200",
    },
    {
      key: "in_review",
      label: "In Review",
      headerPill: "bg-amber-100 text-amber-800 border-amber-200",
      columnTint: "bg-white/75 border-amber-200/80",
    },
    {
      key: "done",
      label: "Done",
      headerPill: "bg-emerald-100 text-emerald-800 border-emerald-200",
      columnTint: "bg-white/75 border-emerald-200/80",
    },
  ];

const PRIORITY_STYLES: Record<string, string> = {
  low: "bg-sky-100 text-sky-700 border-sky-200",
  medium: "bg-purple-100 text-purple-700 border-purple-200",
  high: "bg-amber-100 text-amber-800 border-amber-200",
  critical: "bg-rose-100 text-rose-700 border-rose-200",
};

const HEALTH_STYLES: Record<string, { label: string; badge: string }> = {
  on_track: { label: "On Track", badge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  at_risk: { label: "At Risk", badge: "bg-amber-100 text-amber-800 border-amber-200" },
  delayed: { label: "Delayed", badge: "bg-rose-100 text-rose-700 border-rose-200" },
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"board" | "doubts" | "ai">("board");

  const [tasks, setTasks] = useState<Task[]>([]);
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState("medium");
  const [taskFilter, setTaskFilter] = useState("");

  const [newDoubtTitle, setNewDoubtTitle] = useState("");
  const [newDoubtBody, setNewDoubtBody] = useState("");
  const [doubtSearch, setDoubtSearch] = useState("");
  const [doubtStatusFilter, setDoubtStatusFilter] = useState<"all" | "open" | "answered" | "resolved">("all");
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [doubtSummaries, setDoubtSummaries] = useState<Record<number, DoubtSummary>>({});
  const [summarizingId, setSummarizingId] = useState<number | null>(null);

  // Gemini AI state: Draft Tasks, Knowledge Indexing, RAG Q&A
  const [notesInput, setNotesInput] = useState("");
  const [draftTasks, setDraftTasks] = useState<DraftTaskItem[]>([]);
  const [draftingTasks, setDraftingTasks] = useState(false);

  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState("spec");
  const [docContent, setDocContent] = useState("");
  const [docStatusMsg, setDocStatusMsg] = useState<string | null>(null);
  const [indexingDoc, setIndexingDoc] = useState(false);

  const [questionInput, setQuestionInput] = useState("");
  const [ragAnswer, setRagAnswer] = useState<string | null>(null);
  const [ragSources, setRagSources] = useState<RagSource[]>([]);
  const [askingRag, setAskingRag] = useState(false);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  async function loadProjectsForWorkspace(wsId: number, preferredProjectId?: number | null) {
    const projList = await apiFetch<Project[]>(`/workspaces/${wsId}/projects`);
    setProjects(projList);
    if (projList.length === 0) {
      setSelectedProjectId(null);
      setTasks([]);
      setDoubts([]);
      return;
    }
    const nextId =
      preferredProjectId && projList.some((p) => p.id === preferredProjectId)
        ? preferredProjectId
        : projList[0].id;
    setSelectedProjectId(nextId);
  }

  async function loadInitialData() {
    setError(null);
    const me = await apiFetch<User>("/auth/me");
    setUser(me);
    const wsList = await apiFetch<Workspace[]>("/workspaces");
    setWorkspaces(wsList);
    if (wsList.length > 0) {
      const wsId = wsList[0].id;
      setSelectedWorkspaceId(wsId);
      await loadProjectsForWorkspace(wsId);
    } else {
      setSelectedWorkspaceId(null);
      setProjects([]);
      setSelectedProjectId(null);
    }
  }

  async function refreshProjectDetails(projectId: number) {
    const [taskList, doubtList] = await Promise.all([
      apiFetch<Task[]>(`/projects/${projectId}/tasks`),
      apiFetch<Doubt[]>(`/projects/${projectId}/doubts`),
    ]);
    setTasks(taskList);
    setDoubts(doubtList);

    if (selectedWorkspaceId) {
      const updatedProjects = await apiFetch<Project[]>(`/workspaces/${selectedWorkspaceId}/projects`);
      setProjects(updatedProjects);
    }
  }

  useEffect(() => {
    if (getToken()) {
      loadInitialData().catch((err) => {
        setToken(null);
        setUser(null);
        setError(err.message);
      });
    }
  }, []);

  useEffect(() => {
    if (selectedWorkspaceId) {
      loadProjectsForWorkspace(selectedWorkspaceId, selectedProjectId).catch((err) => setError(err.message));
    }
  }, [selectedWorkspaceId]);

  useEffect(() => {
    if (selectedProjectId) {
      refreshProjectDetails(selectedProjectId).catch((err) => setError(err.message));
    } else {
      setTasks([]);
      setDoubts([]);
    }
  }, [selectedProjectId]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
      const body = authMode === "login" ? { email, password } : { email, full_name: fullName, password };
      const data = await apiFetch<{ access_token: string; user: User }>(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setToken(data.access_token);
      await loadInitialData();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleCreateWorkspace(e: FormEvent) {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    setError(null);
    try {
      const created = await apiFetch<Workspace>("/workspaces", {
        method: "POST",
        body: JSON.stringify({ name: newWorkspaceName.trim() }),
      });
      setNewWorkspaceName("");
      setWorkspaces((prev) => [...prev, created]);
      setSelectedWorkspaceId(created.id);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleDeleteWorkspace() {
    if (!selectedWorkspaceId) return;
    const ws = workspaces.find((w) => w.id === selectedWorkspaceId);
    if (!ws) return;
    if (!window.confirm(`Delete workspace "${ws.name}" and all its projects, tasks, and doubts?`)) return;

    setError(null);
    try {
      await apiFetch(`/workspaces/${selectedWorkspaceId}`, { method: "DELETE" });
      const remaining = workspaces.filter((w) => w.id !== selectedWorkspaceId);
      setWorkspaces(remaining);
      const nextWsId = remaining.length > 0 ? remaining[0].id : null;
      setSelectedWorkspaceId(nextWsId);
      if (nextWsId) {
        await loadProjectsForWorkspace(nextWsId);
      } else {
        setProjects([]);
        setSelectedProjectId(null);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    if (!newProjectName.trim() || !selectedWorkspaceId) return;
    setError(null);
    try {
      const created = await apiFetch<Project>("/workspaces/projects", {
        method: "POST",
        body: JSON.stringify({ workspace_id: selectedWorkspaceId, name: newProjectName.trim() }),
      });
      setProjects((prev) => [...prev, created]);
      setSelectedProjectId(created.id);
      setNewProjectName("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleDeleteProject() {
    if (!selectedWorkspaceId || !selectedProject) return;
    if (!window.confirm(`Delete project "${selectedProject.name}"?`)) return;
    setError(null);
    try {
      await apiFetch(`/workspaces/${selectedWorkspaceId}/projects/${selectedProject.id}`, { method: "DELETE" });
      await loadProjectsForWorkspace(selectedWorkspaceId);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || !newTaskTitle.trim()) return;
    await apiFetch<Task>(`/projects/${selectedProjectId}/tasks`, {
      method: "POST",
      body: JSON.stringify({ title: newTaskTitle.trim(), priority: newTaskPriority, status: "todo" }),
    });
    setNewTaskTitle("");
    await refreshProjectDetails(selectedProjectId);
  }

  async function handleTaskStatusChange(taskId: number, status: string) {
    if (!selectedProjectId) return;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    await apiFetch<Task>(`/projects/${selectedProjectId}/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await refreshProjectDetails(selectedProjectId);
  }

  async function handleCreateDoubt(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || !newDoubtTitle.trim() || !newDoubtBody.trim()) return;
    await apiFetch<Doubt>(`/projects/${selectedProjectId}/doubts`, {
      method: "POST",
      body: JSON.stringify({ title: newDoubtTitle.trim(), body: newDoubtBody.trim() }),
    });
    setNewDoubtTitle("");
    setNewDoubtBody("");
    await refreshProjectDetails(selectedProjectId);
  }

  async function handleAddReply(doubtId: number) {
    const text = (replyDrafts[doubtId] || "").trim();
    if (!selectedProjectId || !text) return;
    await apiFetch(`/projects/${selectedProjectId}/doubts/${doubtId}/replies`, {
      method: "POST",
      body: JSON.stringify({ body: text }),
    });
    setReplyDrafts((prev) => ({ ...prev, [doubtId]: "" }));
    await refreshProjectDetails(selectedProjectId);
  }

  async function handleAcceptSolution(doubtId: number, replyId: number) {
    if (!selectedProjectId) return;
    await apiFetch(`/projects/${selectedProjectId}/doubts/${doubtId}/accept/${replyId}`, {
      method: "POST",
    });
    await refreshProjectDetails(selectedProjectId);
  }

  async function handleConvertDoubtToTask(doubtId: number) {
    if (!selectedProjectId) return;
    await apiFetch(`/projects/${selectedProjectId}/doubts/${doubtId}/convert-to-task`, {
      method: "POST",
    });
    await refreshProjectDetails(selectedProjectId);
    setActiveTab("board");
  }

  async function handleSummarizeDoubt(doubtId: number) {
    if (!selectedProjectId) return;
    setError(null);
    setSummarizingId(doubtId);
    try {
      const summary = await apiFetch<DoubtSummary>(`/projects/${selectedProjectId}/ai/summarize-doubt`, {
        method: "POST",
        body: JSON.stringify({ doubt_id: doubtId }),
      });
      setDoubtSummaries((prev) => ({ ...prev, [doubtId]: summary }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSummarizingId(null);
    }
  }

  async function handleGenerateDraftTasks(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || !notesInput.trim()) return;
    setError(null);
    setDraftingTasks(true);
    try {
      const res = await apiFetch<{ tasks: DraftTaskItem[] }>(`/projects/${selectedProjectId}/ai/draft-tasks`, {
        method: "POST",
        body: JSON.stringify({ notes: notesInput.trim() }),
      });
      setDraftTasks(res.tasks || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDraftingTasks(false);
    }
  }

  async function handleApproveDraftTask(item: DraftTaskItem) {
    if (!selectedProjectId) return;
    await apiFetch<Task>(`/projects/${selectedProjectId}/tasks`, {
      method: "POST",
      body: JSON.stringify({
        title: item.title,
        description: item.description,
        priority: item.priority,
        status: "todo",
      }),
    });
    setDraftTasks((prev) => prev.filter((t) => t.title !== item.title));
    await refreshProjectDetails(selectedProjectId);
  }

  async function handleIndexKnowledge(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || !docTitle.trim() || !docContent.trim()) return;
    setError(null);
    setDocStatusMsg(null);
    setIndexingDoc(true);
    try {
      await apiFetch(`/projects/${selectedProjectId}/ai/index-knowledge`, {
        method: "POST",
        body: JSON.stringify({
          source_type: docType,
          source_id: 0,
          title: docTitle.trim(),
          content: docContent.trim(),
        }),
      });
      setDocTitle("");
      setDocContent("");
      setDocStatusMsg("Indexed into pgvector with Gemini embeddings!");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIndexingDoc(false);
    }
  }

  async function handleAskProject(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || !questionInput.trim()) return;
    setError(null);
    setAskingRag(true);
    try {
      const res = await apiFetch<{ answer: string; sources: RagSource[] }>(
        `/projects/${selectedProjectId}/ai/ask`,
        {
          method: "POST",
          body: JSON.stringify({ question: questionInput.trim() }),
        }
      );
      setRagAnswer(res.answer);
      setRagSources(res.sources || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAskingRag(false);
    }
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setWorkspaces([]);
    setSelectedWorkspaceId(null);
    setProjects([]);
    setTasks([]);
    setDoubts([]);
  }

  const filteredTasks = useMemo(() => {
    const q = taskFilter.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter((t) => t.title.toLowerCase().includes(q) || t.priority.toLowerCase().includes(q));
  }, [tasks, taskFilter]);

  const filteredDoubts = useMemo(() => {
    const q = doubtSearch.trim().toLowerCase();
    return doubts.filter((d) => {
      const matchesStatus = doubtStatusFilter === "all" || d.status === doubtStatusFilter;
      const matchesText = !q || d.title.toLowerCase().includes(q) || d.body.toLowerCase().includes(q);
      return matchesStatus && matchesText;
    });
  }, [doubts, doubtSearch, doubtStatusFilter]);

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-rose-200 via-purple-100 to-sky-200 text-slate-800 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white/90 backdrop-blur-xl border border-white rounded-3xl p-7 shadow-xl shadow-purple-900/10 space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-rose-500 to-violet-600 flex items-center justify-center text-white shadow-md shadow-rose-500/25">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Project Hub</h1>
              <p className="text-xs text-slate-500">Happy, structured teamwork powered by Gemini</p>
            </div>
          </div>

          {error && (
            <div className="text-xs text-rose-700 bg-rose-100 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {authMode === "register" && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  placeholder="Your name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full rounded-xl bg-purple-50/60 border border-purple-200 focus:border-violet-500 focus:bg-white focus:outline-none px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-xl bg-purple-50/60 border border-purple-200 focus:border-violet-500 focus:bg-white focus:outline-none px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
              <input
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl bg-purple-50/60 border border-purple-200 focus:border-violet-500 focus:bg-white focus:outline-none px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-rose-500 via-pink-500 to-violet-600 hover:brightness-105 active:scale-[0.99] text-white transition rounded-xl py-2.5 text-sm font-bold shadow-lg shadow-pink-500/25 cursor-pointer"
            >
              {authMode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div className="pt-2 border-t border-purple-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {authMode === "login" ? "New here?" : "Already have an account?"}
            </span>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setAuthMode(authMode === "login" ? "register" : "login");
              }}
              className="text-violet-600 hover:text-rose-500 font-bold transition cursor-pointer"
            >
              {authMode === "login" ? "Create an account" : "Sign in"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const healthMeta = selectedProject
    ? HEALTH_STYLES[selectedProject.status_health] || HEALTH_STYLES.on_track
    : HEALTH_STYLES.on_track;

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-100/90 via-purple-50 to-sky-100/90 text-slate-800 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-white/80 bg-white/80 backdrop-blur-xl px-5 py-3 shadow-sm shadow-purple-900/5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5 pr-2">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-rose-500 to-violet-600 flex items-center justify-center text-white shadow-md shadow-rose-500/20">
                <Layers className="w-4 h-4" />
              </div>
              <span className="font-extrabold tracking-tight text-base bg-gradient-to-r from-rose-600 to-violet-700 bg-clip-text text-transparent">
                Project Hub
              </span>
            </div>

            {/* Workspace Switcher + Create + Delete */}
            <div className="flex items-center gap-1.5 bg-purple-50/90 border border-purple-200/80 rounded-xl px-2.5 py-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-600 px-1">
                Workspace
              </span>
              <select
                value={selectedWorkspaceId ?? ""}
                onChange={(e) => setSelectedWorkspaceId(e.target.value ? Number(e.target.value) : null)}
                className="bg-transparent text-sm font-semibold text-slate-800 focus:outline-none pr-1 cursor-pointer"
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id} className="bg-white">
                    {w.name}
                  </option>
                ))}
              </select>
              {selectedWorkspaceId && (
                <button
                  type="button"
                  onClick={handleDeleteWorkspace}
                  title="Delete current workspace"
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-100 rounded-lg transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <form onSubmit={handleCreateWorkspace} className="hidden sm:flex items-center gap-1.5">
              <input
                type="text"
                placeholder="New workspace..."
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                className="w-36 bg-white border border-purple-200 focus:border-violet-500 focus:outline-none rounded-xl px-3 py-1.5 text-xs text-slate-800"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 bg-violet-600 hover:bg-violet-500 text-white rounded-xl px-3 py-1.5 text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Workspace
              </button>
            </form>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden md:block">
              <div className="text-xs font-bold text-slate-800">{user.full_name}</div>
              <div className="text-[11px] text-slate-500">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-rose-600 bg-white hover:bg-rose-50 border border-purple-200 rounded-xl px-3 py-1.5 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div className="max-w-7xl w-full mx-auto px-5 pt-4">
          <div className="flex items-center gap-2 text-xs font-medium text-rose-800 bg-rose-100 border border-rose-200 rounded-2xl px-4 py-3">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Project Selector Strip */}
      <div className="border-b border-white/70 bg-white/55 backdrop-blur-md px-5 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 mr-1 inline-flex items-center gap-1">
              <FolderKanban className="w-3.5 h-3.5 text-rose-500" /> Projects:
            </span>
            {projects.map((p) => {
              const active = p.id === selectedProjectId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProjectId(p.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${active
                    ? "bg-gradient-to-r from-rose-500 to-violet-600 text-white border-transparent shadow-md shadow-rose-500/20"
                    : "bg-white/90 text-slate-700 border-purple-200/80 hover:border-violet-400"
                    }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleCreateProject} className="flex items-center gap-2">
            <input
              type="text"
              placeholder="New project name..."
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              disabled={!selectedWorkspaceId}
              className="w-44 bg-white border border-purple-200 focus:border-rose-400 focus:outline-none rounded-xl px-3 py-1.5 text-xs text-slate-800 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!selectedWorkspaceId}
              className="inline-flex items-center gap-1 bg-gradient-to-r from-rose-500 to-pink-500 hover:brightness-105 text-white disabled:opacity-40 rounded-xl px-3.5 py-1.5 text-xs font-bold shadow-sm transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create Project
            </button>
          </form>
        </div>
      </div>

      {/* Main Content */}
      {selectedProject ? (
        <main className="max-w-7xl w-full mx-auto px-5 py-6 space-y-6 flex-1">
          {/* Project Summary & Mode Switcher */}
          <div className="bg-white/85 backdrop-blur-md border border-white rounded-3xl p-5 shadow-lg shadow-purple-900/5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                  {selectedProject.name}
                </h2>
                <span className={`text-[11px] font-bold px-3 py-0.5 rounded-full border ${healthMeta.badge}`}>
                  {healthMeta.label}
                </span>
                <button
                  type="button"
                  onClick={handleDeleteProject}
                  title="Delete project"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 px-2.5 py-1 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Delete Project
                </button>
              </div>
              <div className="max-w-md space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Completion Rollup</span>
                  <span className="font-extrabold text-violet-700">{selectedProject.progress_pct}%</span>
                </div>
                <div className="h-2.5 w-full bg-purple-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500 transition-all duration-300 rounded-full"
                    style={{ width: `${selectedProject.progress_pct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 bg-purple-50/90 p-1.5 rounded-2xl border border-purple-200/80 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab("board")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === "board"
                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/20"
                  : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                <FolderKanban className="w-3.5 h-3.5" /> Task Board ({tasks.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("doubts")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === "doubts"
                  ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                <HelpCircle className="w-3.5 h-3.5" /> Doubt Hub ({doubts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("ai")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === "ai"
                  ? "bg-gradient-to-r from-amber-500 via-rose-500 to-violet-600 text-white shadow-md shadow-rose-500/20"
                  : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> Gemini AI
              </button>
            </div>
          </div>

          {activeTab === "board" && (
            <div className="space-y-5">
              <div className="flex flex-col md:flex-row gap-3">
                <form onSubmit={handleCreateTask} className="flex flex-1 gap-2">
                  <input
                    type="text"
                    placeholder="Add a clear actionable task..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    className="flex-1 bg-white/90 border border-purple-200 focus:border-violet-500 focus:bg-white focus:outline-none rounded-2xl px-4 py-2.5 text-sm text-slate-900 shadow-sm"
                  />
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value)}
                    className="bg-white/90 border border-purple-200 focus:border-violet-500 focus:outline-none rounded-2xl px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-sm cursor-pointer"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-105 text-white rounded-2xl px-4 py-2.5 text-xs font-bold shadow-md shadow-violet-600/20 transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" /> Add Task
                  </button>
                </form>

                <div className="relative md:w-64">
                  <Search className="w-4 h-4 text-violet-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filter tasks..."
                    value={taskFilter}
                    onChange={(e) => setTaskFilter(e.target.value)}
                    className="w-full bg-white/90 border border-purple-200 focus:border-violet-500 focus:outline-none rounded-2xl pl-9 pr-3.5 py-2.5 text-xs text-slate-800 shadow-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                {TASK_COLUMNS.map((col) => {
                  const colTasks = filteredTasks.filter((t) => t.status === col.key);
                  const isDragTarget = dragOverColumn === col.key;
                  return (
                    <div
                      key={col.key}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverColumn(col.key);
                      }}
                      onDragLeave={() => setDragOverColumn(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverColumn(null);
                        if (draggedTaskId !== null) {
                          handleTaskStatusChange(draggedTaskId, col.key);
                          setDraggedTaskId(null);
                        }
                      }}
                      className={`rounded-3xl p-3.5 border backdrop-blur-md transition flex flex-col min-h-72 shadow-sm ${isDragTarget
                        ? "bg-rose-50/90 border-rose-400 ring-2 ring-rose-400/30"
                        : col.columnTint
                        }`}
                    >
                      <div className="flex items-center justify-between mb-3 px-1">
                        <span className={`text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full border ${col.headerPill}`}>
                          {col.label}
                        </span>
                        <span className="text-xs font-extrabold bg-white text-slate-700 border border-purple-100 px-2.5 py-0.5 rounded-full shadow-2xs">
                          {colTasks.length}
                        </span>
                      </div>

                      <div className="space-y-2.5 flex-1">
                        {colTasks.map((task) => {
                          const pStyle = PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.medium;
                          return (
                            <div
                              key={task.id}
                              draggable
                              onDragStart={() => setDraggedTaskId(task.id)}
                              onDragEnd={() => {
                                setDraggedTaskId(null);
                                setDragOverColumn(null);
                              }}
                              className="group bg-white hover:bg-purple-50/40 border border-purple-100 hover:border-violet-300 rounded-2xl p-3.5 space-y-2.5 shadow-sm hover:shadow transition cursor-grab active:cursor-grabbing"
                            >
                              <div className="flex items-start gap-1.5">
                                <GripVertical className="w-3.5 h-3.5 text-slate-400 group-hover:text-violet-500 mt-0.5 shrink-0" />
                                <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                                  {task.title}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${pStyle}`}>
                                  {task.priority}
                                </span>
                                <select
                                  value={task.status}
                                  onChange={(e) => handleTaskStatusChange(task.id, e.target.value)}
                                  className="bg-purple-50 border border-purple-200 hover:border-violet-400 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700 focus:outline-none cursor-pointer"
                                >
                                  {TASK_COLUMNS.map((st) => (
                                    <option key={st.key} value={st.key}>
                                      {st.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          );
                        })}
                        {colTasks.length === 0 && (
                          <div className="h-24 rounded-2xl border border-dashed border-purple-200/90 flex items-center justify-center text-[11px] font-medium text-slate-400">
                            Drop task here
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "doubts" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateDoubt}
                className="lg:col-span-4 bg-white/85 backdrop-blur-md border border-white rounded-3xl p-5 space-y-3.5 h-fit shadow-md shadow-purple-900/5"
              >
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                    <MessageSquarePlus className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-sm text-slate-900">Ask a Doubt / Log Blocker</h3>
                </div>
                <input
                  type="text"
                  placeholder="Clear question or blocker title"
                  value={newDoubtTitle}
                  onChange={(e) => setNewDoubtTitle(e.target.value)}
                  required
                  className="w-full bg-purple-50/60 border border-purple-200 focus:border-rose-400 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                />
                <textarea
                  placeholder="Include context, exact error, or what you already tried..."
                  value={newDoubtBody}
                  onChange={(e) => setNewDoubtBody(e.target.value)}
                  rows={4}
                  required
                  className="w-full bg-purple-50/60 border border-purple-200 focus:border-rose-400 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                />
                <button
                  type="submit"
                  className="w-full bg-gradient-to-r from-rose-500 to-pink-500 hover:brightness-105 text-white rounded-xl py-2.5 text-xs font-bold shadow-md shadow-rose-500/20 transition cursor-pointer"
                >
                  Post to Doubt Hub
                </button>
              </form>

              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-rose-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search doubts so nobody asks twice..."
                      value={doubtSearch}
                      onChange={(e) => setDoubtSearch(e.target.value)}
                      className="w-full bg-white/90 border border-purple-200 focus:border-rose-400 focus:outline-none rounded-2xl pl-9 pr-3.5 py-2.5 text-xs text-slate-800 shadow-sm"
                    />
                  </div>
                  <div className="flex gap-1 bg-white/90 border border-purple-200 rounded-2xl p-1 shadow-sm">
                    {(["all", "open", "answered", "resolved"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setDoubtStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-xl text-xs capitalize transition cursor-pointer ${doubtStatusFilter === st
                          ? "bg-violet-600 text-white font-bold"
                          : "text-slate-600 hover:text-slate-900 font-medium"
                          }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredDoubts.map((doubt) => {
                  const summary = doubtSummaries[doubt.id];
                  return (
                    <div
                      key={doubt.id}
                      className="bg-white/85 backdrop-blur-md border border-white rounded-3xl p-5 space-y-3.5 shadow-md shadow-purple-900/5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[11px] font-extrabold uppercase px-3 py-0.5 rounded-full border ${doubt.status === "resolved"
                              ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                              : doubt.status === "answered"
                                ? "bg-sky-100 text-sky-800 border-sky-200"
                                : "bg-amber-100 text-amber-800 border-amber-200"
                              }`}
                          >
                            {doubt.status}
                          </span>
                          <h4 className="font-bold text-sm text-slate-900">{doubt.title}</h4>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSummarizeDoubt(doubt.id)}
                            disabled={summarizingId === doubt.id}
                            className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl px-2.5 py-1.5 transition cursor-pointer disabled:opacity-50"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {summarizingId === doubt.id ? "Summarizing..." : "Gemini Summary"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConvertDoubtToTask(doubt.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-xl px-2.5 py-1.5 transition cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" /> Convert to Task
                          </button>
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                        {doubt.body}
                      </p>

                      {summary && (
                        <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-purple-50 border border-rose-200/80 rounded-2xl p-3.5 space-y-1.5 text-xs text-slate-800">
                          <div className="font-extrabold text-rose-700 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" /> Gemini Thread Summary
                          </div>
                          <p><span className="font-bold">Problem:</span> {summary.problem}</p>
                          <p><span className="font-bold">Discussion:</span> {summary.discussion}</p>
                          <p><span className="font-bold">Resolution:</span> {summary.resolution}</p>
                        </div>
                      )}

                      {doubt.replies.length > 0 && (
                        <div className="space-y-2 pl-3.5 border-l-2 border-purple-200">
                          {doubt.replies.map((r) => {
                            const isAccepted = doubt.accepted_reply_id === r.id;
                            return (
                              <div
                                key={r.id}
                                className={`rounded-2xl p-3 text-xs sm:text-sm flex items-start justify-between gap-3 ${isAccepted
                                  ? "bg-emerald-50 border border-emerald-300 text-emerald-950"
                                  : "bg-purple-50/70 border border-purple-100 text-slate-700"
                                  }`}
                              >
                                <div className="flex items-start gap-2">
                                  {isAccepted && (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                  )}
                                  <span>{r.body}</span>
                                </div>
                                {!isAccepted && (
                                  <button
                                    type="button"
                                    onClick={() => handleAcceptSolution(doubt.id, r.id)}
                                    className="text-xs text-emerald-700 hover:text-emerald-900 font-bold shrink-0 cursor-pointer"
                                  >
                                    Accept Answer
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          placeholder="Write a helpful reply..."
                          value={replyDrafts[doubt.id] || ""}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [doubt.id]: e.target.value }))}
                          className="flex-1 bg-purple-50/60 border border-purple-200 focus:border-violet-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddReply(doubt.id)}
                          className="bg-violet-600 hover:bg-violet-500 text-white rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  );
                })}

                {filteredDoubts.length === 0 && (
                  <div className="bg-white/70 border border-dashed border-purple-300 rounded-3xl p-8 text-center text-xs font-medium text-slate-500">
                    No doubts match your filter. Post a question on the left to start a thread.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "ai" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 1. Notes -> Draft Tasks */}
              <div className="bg-white/85 backdrop-blur-md border border-white rounded-3xl p-5 space-y-4 shadow-md shadow-purple-900/5">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                    <ListChecks className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">Notes / Update → Draft Tasks</h3>
                    <p className="text-xs text-slate-500">Turn rough notes into tasks & approve before adding</p>
                  </div>
                </div>

                <form onSubmit={handleGenerateDraftTasks} className="space-y-3">
                  <textarea
                    placeholder="Paste meeting notes, feature ideas, or blockers..."
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    rows={4}
                    required
                    className="w-full bg-purple-50/60 border border-purple-200 focus:border-violet-500 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={draftingTasks}
                    className="inline-flex items-center gap-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-105 text-white rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {draftingTasks ? "Drafting..." : "Generate Draft Tasks"}
                  </button>
                </form>

                {draftTasks.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-purple-100">
                    {draftTasks.map((item) => (
                      <div
                        key={item.title}
                        className="bg-purple-50/70 border border-purple-200/80 rounded-2xl p-3 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-slate-900">{item.title}</div>
                          {item.description && <div className="text-xs text-slate-600">{item.description}</div>}
                          <span className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.medium}`}>
                            {item.priority}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleApproveDraftTask(item)}
                          className="text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl px-3 py-1.5 shrink-0 cursor-pointer"
                        >
                          + Add to Board
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Index Project Docs + Ask RAG Q&A */}
              <div className="space-y-6">
                <div className="bg-white/85 backdrop-blur-md border border-white rounded-3xl p-5 space-y-3.5 shadow-md shadow-purple-900/5">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">Index Spec / Note into pgvector</h3>
                      <p className="text-xs text-slate-500">Embeds text with Gemini for semantic project Q&amp;A</p>
                    </div>
                  </div>

                  <form onSubmit={handleIndexKnowledge} className="space-y-2.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Doc or note title (e.g. API Auth Rules)"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        required
                        className="flex-1 bg-purple-50/60 border border-purple-200 focus:border-amber-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-xs text-slate-900"
                      />
                      <select
                        value={docType}
                        onChange={(e) => setDocType(e.target.value)}
                        className="bg-purple-50/60 border border-purple-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        <option value="spec">Spec</option>
                        <option value="note">Note</option>
                        <option value="doubt_resolution">Resolution</option>
                      </select>
                    </div>
                    <textarea
                      placeholder="Paste requirements, architecture decisions, or resolved fixes..."
                      value={docContent}
                      onChange={(e) => setDocContent(e.target.value)}
                      rows={3}
                      required
                      className="w-full bg-purple-50/60 border border-purple-200 focus:border-amber-500 focus:bg-white focus:outline-none rounded-xl px-3 py-2 text-xs text-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={indexingDoc}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer disabled:opacity-50"
                    >
                      {indexingDoc ? "Embedding..." : "Save to Knowledge Base"}
                    </button>
                    {docStatusMsg && <p className="text-xs font-semibold text-emerald-700">{docStatusMsg}</p>}
                  </form>
                </div>

                <div className="bg-white/85 backdrop-blur-md border border-white rounded-3xl p-5 space-y-3.5 shadow-md shadow-purple-900/5">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">Ask Project Assistant (RAG)</h3>
                      <p className="text-xs text-slate-500">Answers grounded in your indexed project specs &amp; notes</p>
                    </div>
                  </div>

                  <form onSubmit={handleAskProject} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Ask a question about this project..."
                      value={questionInput}
                      onChange={(e) => setQuestionInput(e.target.value)}
                      required
                      className="flex-1 bg-purple-50/60 border border-purple-200 focus:border-rose-400 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2 text-xs text-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={askingRag}
                      className="bg-gradient-to-r from-rose-500 to-pink-500 hover:brightness-105 text-white rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      {askingRag ? "Thinking..." : "Ask"}
                    </button>
                  </form>

                  {ragAnswer && (
                    <div className="bg-purple-50/80 border border-purple-200 rounded-2xl p-3.5 space-y-2 text-xs text-slate-800">
                      <p className="whitespace-pre-line leading-relaxed">{ragAnswer}</p>
                      {ragSources.length > 0 && (
                        <div className="pt-2 border-t border-purple-200/80 flex flex-wrap gap-1.5">
                          <span className="text-[11px] font-bold text-slate-500">Sources:</span>
                          {ragSources.map((src, idx) => (
                            <span
                              key={`${src.title}-${idx}`}
                              className="text-[11px] font-semibold bg-white border border-purple-200 text-violet-700 px-2 py-0.5 rounded-full"
                            >
                              {src.title} ({src.source_type})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      ) : (
        <main className="max-w-3xl w-full mx-auto px-5 py-16 text-center space-y-3 flex-1">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-rose-500 to-violet-600 flex items-center justify-center text-white mx-auto shadow-lg shadow-rose-500/20">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">No project selected yet</h2>
          <p className="text-xs text-slate-500">
            Create a workspace or create your first project in the bar above to get started.
          </p>
        </main>
      )}
    </div>
  );
}