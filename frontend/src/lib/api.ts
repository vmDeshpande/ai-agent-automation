// src/lib/api.ts

import type {
  WorkflowApiResponse,
  CreateWorkflowPayload,
  UpdateWorkflowPayload,
  UpdateWorkflowStepsPayload,
  AssignAgentPayload,
} from '@/types/workflow';

type ApiError = {
  status: number;
  message: string;
};

type ApiOptions = RequestInit & {
  auth?: boolean; // default: true
};

/* Same-origin by default: the Next.js server proxies `/api/*` to the
 * backend (see `frontend/next.config.js`). Setting
 * `NEXT_PUBLIC_API_URL` to an absolute URL still works for callers
 * that explicitly want the browser to bypass the same-origin proxy
 * (e.g. cross-origin deployments that have already configured CORS on
 * the backend). */
export const API_BASE = process.env.NEXT_PUBLIC_API_URL
  ? `${process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '')}/api`
  : '/api';

export function apiUrl(path: string) {
  return `${API_BASE}${path}`;
}

/* -------------------------------
   Core API helper
-------------------------------- */
export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { auth = true, headers, ...rest } = options;

  const token = auth ? localStorage.getItem('token') : null;
  let correlationId = localStorage.getItem('correlationId');
  if (!correlationId) {
    correlationId = crypto.randomUUID();
    localStorage.setItem('correlationId', correlationId);
  }

  const res = await fetch(apiUrl(path), {
    ...rest,
    headers: {
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
      'X-Correlation-ID': correlationId,
      ...headers,
    },
  });

  /* Capture correlation ID from the response for debugging */
  const respCorrelationId = res.headers.get('x-correlation-id');
  if (respCorrelationId) {
    localStorage.setItem('correlationId', respCorrelationId);
  }

  /* ---- Handle auth expiration globally ---- */
  if (res.status === 401) {
    localStorage.removeItem('token');

    // avoid redirect loops
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }

    throw {
      status: 401,
      message: 'Session expired',
    } satisfies ApiError;
  }

  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    throw {
      status: res.status,
      message: 'Invalid server response',
    } satisfies ApiError;
  }

  const ok = (data as Record<string, unknown>)?.ok;
  const error = (data as Record<string, unknown>)?.error;

  if (!res.ok || ok === false) {
    throw {
      status: res.status,
      message: typeof error === 'string' ? error : 'Request failed',
    } satisfies ApiError;
  }

  return data;
}

/* -------------------------------
   Convenience helpers
-------------------------------- */

export function apiGet<T>(path: string) {
  return api<T>(path);
}

export function apiPost<T>(path: string, body?: unknown) {
  return api<T>(path, {
    method: 'POST',
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function apiPut<T>(path: string, body?: unknown) {
  return api<T>(path, {
    method: 'PUT',
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function apiDelete<T>(path: string) {
  return api<T>(path, { method: 'DELETE' });
}

/* -------------------------------
   Workflow API wrappers
-------------------------------- */

export function getWorkflow(id: string): Promise<WorkflowApiResponse> {
  return apiGet<WorkflowApiResponse>(`/workflows/${id}`);
}

export function createWorkflow(payload: CreateWorkflowPayload): Promise<WorkflowApiResponse> {
  return apiPost<WorkflowApiResponse>(`/workflows`, payload);
}

export function updateWorkflow(
  id: string,
  payload: UpdateWorkflowPayload
): Promise<WorkflowApiResponse> {
  return api<WorkflowApiResponse>(`/workflows/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function updateWorkflowSteps(
  id: string,
  payload: UpdateWorkflowStepsPayload
): Promise<WorkflowApiResponse> {
  return apiPut<WorkflowApiResponse>(`/workflows/${id}/steps`, payload);
}

export function assignAgent(id: string, payload: AssignAgentPayload): Promise<WorkflowApiResponse> {
  return apiPut<WorkflowApiResponse>(`/workflows/${id}/assign-agent`, payload);
}

export function runWorkflow(id: string): Promise<WorkflowApiResponse> {
  return apiPost<WorkflowApiResponse>(`/workflows/${id}/run`);
}

export function getAgents(): Promise<{ ok: boolean; agents: any[] }> {
  return apiGet<{ ok: boolean; agents: any[] }>(`/agents`);
}

export function getAgentTeam(id: string) {
  return apiGet<{ ok: boolean; team: any }>(`/agent-teams/${id}`);
}

export function updateAgentTeam(id: string, payload: any) {
  return apiPut<{ ok: boolean; team: any }>(`/agent-teams/${id}`, payload);
}

export function createAgentTeam(payload: { nodes: any[]; edges: any[] }) {
  return apiPost<{ ok: boolean; team: any }>(`/agent-teams`, payload);
}

export function runAgentTeam(id: string, input: string) {
  return apiPost<{ ok: boolean; messages: any[] }>(`/agent-teams/${id}/run`, { input });
}
