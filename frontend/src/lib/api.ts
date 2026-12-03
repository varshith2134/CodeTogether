import type {
  AuthResponse,
  GroupInvite,
  GroupMember,
  GroupSyncResponse,
  LeetCodeHistory,
  LeetCodeProfileSummary,
  LeetCodeStats,
  LeetCodeSyncResponse,
  MemberProfile,
  StudyGroup,
  StudyGroupDetail,
  User,
  WeeklyLeaderboard,
} from "@/types/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "/api/v1";

export class ApiError extends Error {
  status: number;
  code: string;
  details: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code = "api_error",
    details: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const nestedError = data?.error as Record<string, unknown> | undefined;
    const message =
      (nestedError?.message as string) ||
      (typeof data?.detail === "string" ? data.detail : null) ||
      `Request failed with status ${response.status}`;
    const code = (nestedError?.code as string) || "http_error";
    const details = (nestedError?.details as Record<string, unknown>) || {};
    throw new ApiError(message, response.status, code, details);
  }

  return data as T;
}

export const apiClient = {
  auth: {
    register: (payload: { name: string; email: string; password: string }) =>
      request<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      request<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    logout: () =>
      request<{ message: string }>("/auth/logout", {
        method: "POST",
      }),
  },
  users: {
    me: () => request<User>("/users/me"),
    updateMe: (payload: { name?: string; avatar_url?: string | null }) =>
      request<User>("/users/me", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
  },
  leetcode: {
    connect: (username: string) =>
      request<LeetCodeProfileSummary>("/leetcode/connect", {
        method: "POST",
        body: JSON.stringify({ username }),
      }),
    sync: (tz = "UTC") =>
      request<LeetCodeSyncResponse>(`/leetcode/sync?tz=${encodeURIComponent(tz)}`, {
        method: "POST",
      }),
    stats: (tz = "UTC") =>
      request<LeetCodeStats>(`/leetcode/stats?tz=${encodeURIComponent(tz)}`),
    history: (weeks = 8, tz = "UTC") =>
      request<LeetCodeHistory>(
        `/leetcode/history?weeks=${weeks}&tz=${encodeURIComponent(tz)}`
      ),
  },
  groups: {
    list: () => request<StudyGroup[]>("/groups"),
    create: (payload: {
      name: string;
      description?: string;
      timezone: string;
      weekly_target: number;
    }) =>
      request<StudyGroup>("/groups", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    detail: (groupId: string) => request<StudyGroupDetail>(`/groups/${groupId}`),
    update: (
      groupId: string,
      payload: { name?: string; description?: string; timezone?: string; weekly_target?: number }
    ) =>
      request<StudyGroup>(`/groups/${groupId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    createInvite: (groupId: string, payload: { expires_in_hours?: number | null; max_uses?: number | null }) =>
      request<GroupInvite>(`/groups/${groupId}/invite`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    revokeInvite: (groupId: string, inviteId: string) =>
      request<GroupInvite>(`/groups/${groupId}/invites/${inviteId}`, {
        method: "DELETE",
      }),
    join: (inviteCode: string) =>
      request<StudyGroup>("/groups/join", {
        method: "POST",
        body: JSON.stringify({ invite_code: inviteCode }),
      }),
    members: (groupId: string) => request<GroupMember[]>(`/groups/${groupId}/members`),
    memberProfile: (groupId: string, userId: string) =>
      request<MemberProfile>(`/groups/${groupId}/members/${userId}/profile`),
    sync: (groupId: string) =>
      request<GroupSyncResponse>(`/groups/${groupId}/sync`, {
        method: "POST",
      }),
    removeMember: (groupId: string, userId: string) =>
      request<void>(`/groups/${groupId}/members/${userId}`, {
        method: "DELETE",
      }),
    leaderboard: (groupId: string, weekOffset = 0) =>
      request<WeeklyLeaderboard>(
        `/groups/${groupId}/leaderboard?week_offset=${weekOffset}`
      ),
  },
};
