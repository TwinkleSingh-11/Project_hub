export interface User {
    id: number;
    email: string;
    full_name: string;
}

export interface Workspace {
    id: number;
    name: string;
    owner_id: number;
}

export interface Project {
    id: number;
    workspace_id: number;
    name: string;
    description: string;
    status_health: "on_track" | "at_risk" | "delayed" | string;
    progress_pct: number;
}

export interface Task {
    id: number;
    project_id: number;
    title: string;
    description: string;
    status: "todo" | "in_progress" | "blocked" | "in_review" | "done" | string;
    priority: "low" | "medium" | "high" | "critical" | string;
    assignee_id: number | null;
}

export interface DoubtReply {
    id: number;
    doubt_id: number;
    author_id: number;
    body: string;
}

export interface Doubt {
    id: number;
    project_id: number;
    linked_task_id: number | null;
    author_id: number;
    title: string;
    body: string;
    code_snippet: string | null;
    status: "open" | "answered" | "resolved" | string;
    accepted_reply_id: number | null;
    replies: DoubtReply[];
}