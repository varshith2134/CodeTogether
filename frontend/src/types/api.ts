export interface LeetCodeProfileSummary {
  username: string;
  profile_url: string;
  last_synced_at: string | null;
  sync_status: string;
  last_sync_error: string | null;
  submission_window_start: string | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
  leetcode_profile: LeetCodeProfileSummary | null;
}

export interface AuthResponse {
  user: User;
  message: string;
}

export interface HeatmapDay {
  date: string;
  count: number;
}

export interface SubmissionItem {
  id: string;
  question_slug: string;
  question_title: string | null;
  difficulty: string | null;
  submitted_at: string;
}

export interface SnapshotItem {
  id: string;
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  contest_rating: number | null;
  captured_at: string;
}

export interface WeeklyProgressPoint {
  week_start: string;
  label: string;
  unique_solved: number;
  easy: number;
  medium: number;
  hard: number;
  coverage_complete: boolean;
}

export interface LeetCodeStats {
  connected: boolean;
  username: string | null;
  profile_url: string | null;
  sync_status: string;
  last_synced_at: string | null;
  last_sync_error: string | null;
  cooldown_remaining_seconds: number;
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  contest_rating: number | null;
  weekly_solved: number;
  weekly_coverage_complete: boolean;
  coverage_start: string | null;
  current_streak: number;
  heatmap: HeatmapDay[];
  recent_submissions: SubmissionItem[];
}

export interface LeetCodeSyncResponse {
  status: string;
  synced_at: string;
  new_submissions_added: number;
  snapshot: SnapshotItem;
  stats: LeetCodeStats;
}

export interface LeetCodeHistory {
  snapshots: SnapshotItem[];
  weekly_progress: WeeklyProgressPoint[];
  recent_submissions: SubmissionItem[];
}

export interface StudyGroup {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  timezone: string;
  weekly_target: number;
  created_at: string;
  member_count: number;
  my_role: string;
}

export interface GroupMember {
  user_id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  role: string;
  joined_at: string;
  leetcode_username: string | null;
  last_synced_at: string | null;
  sync_status: string;
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  weekly_solved: number;
}

export interface GroupInvite {
  id: string;
  group_id: string;
  code_prefix: string;
  invite_code: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  max_uses: number | null;
  use_count: number;
  created_at: string;
  is_active: boolean;
}

export interface StudyGroupDetail extends StudyGroup {
  members: GroupMember[];
  active_invites: GroupInvite[];
}

export interface MemberProfile {
  group_id: string;
  group_name: string;
  timezone: string;
  weekly_target: number;
  user_id: string;
  name: string;
  avatar_url: string | null;
  role: string;
  joined_at: string;
  leetcode_username: string | null;
  leetcode_profile_url: string | null;
  sync_status: string;
  last_synced_at: string | null;
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  contest_rating: number | null;
  weekly_solved: number;
  weekly_coverage_complete: boolean;
  coverage_start: string | null;
  current_streak: number;
  weekly_progress: WeeklyProgressPoint[];
  recent_submissions: SubmissionItem[];
}

export interface GroupSyncMemberResult {
  user_id: string;
  name: string;
  leetcode_username: string | null;
  status: "synced" | "cooldown" | "failed" | "not_connected";
  message: string | null;
  retry_after_seconds: number | null;
}

export interface GroupSyncResponse {
  group_id: string;
  synced_count: number;
  cooldown_count: number;
  failed_count: number;
  not_connected_count: number;
  results: GroupSyncMemberResult[];
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  name: string;
  avatar_url: string | null;
  leetcode_username: string | null;
  unique_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  unknown_difficulty_solved: number;
  cumulative_total_solved: number;
  target_met: boolean;
  last_synced_at: string | null;
  sync_status: string;
  coverage_complete: boolean;
  coverage_start: string | null;
  coverage_note: string | null;
}

export interface WeeklyLeaderboard {
  group_id: string;
  group_name: string;
  timezone: string;
  weekly_target: number;
  week_start: string;
  week_end: string;
  is_complete: boolean;
  incomplete_member_count: number;
  methodology_note: string;
  entries: LeaderboardEntry[];
  historical_snapshots: Array<{
    week_start: string;
    week_end: string;
    computed_at: string;
    is_complete: boolean;
    entries: Array<{
      rank: number;
      user_id: string;
      name: string;
      leetcode_username: string | null;
      unique_solved: number;
      hard_solved: number;
      coverage_complete: boolean;
    }>;
  }>;
}
