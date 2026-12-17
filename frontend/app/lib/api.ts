// Copyright 2026 AlgoUniversity YC S21
// SPDX-License-Identifier: Apache-2.0
/**
 * API Client for the Cohort App
 *
 * This module provides a centralized API client that abstracts all data fetching.
 * All data is fetched from the Django backend.
 */

import { AnalyticsEvent, apiHeaders, track } from "~/lib/analytics";

// Configuration - Django backend URL
// In production, this should be empty string (same domain) or the full URL
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

// Cohort interface - matches backend Cohort model
export interface Cohort {
  id: string;
  name: string;
  slug: string;
  description: string;
  longDescription: string;
  icon: string;
  color: string;
  image: string;
  heroVideoUrl?: string;
  duration: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  enrolledCount: number;
  startDate: string;
  price: number;
  originalPrice: number;
  features: string[];
  curriculum: {
    title: string;
    topics: string[];
  }[];
  // Per-cohort content (optional - may come from API or use defaults)
  mentors?: Instructor[];
  testimonials?: Testimonial[];
  faqs?: FAQ[];
  painPoints?: PainPoint[];
  transformations?: Transformation[];
  achievements?: Achievement[];
  whyDifferentCards?: WhyDifferentCard[];
  whyDifferent?: WhyDifferentConfig;
  programOverview?: ProgramOverviewConfig;
  mentorInsights?: MentorInsight[];
  mentorInsightsConfig?: MentorInsightsConfig;
  hasKnowledgeBase?: boolean;
  knowledgeBaseTitle?: string;
  knowledgeBaseDescription?: string;
}

export interface PainPoint {
  iconName: string;
  title: string;
  description: string;
}

export interface Transformation {
  before: string;
  after: string;
}

export interface Achievement {
  badgeText: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: { icon: string; text: string }[];
  videoUrl?: string;
  videoThumbnail?: string;
}

interface PricingPlan {
  id: string;
  name: string;
  badge: string;
  originalPrice?: number;
  price?: number;
  pricePerMonth?: number;
  gstRate: number;
  total: number;
  description: string;
  highlight: boolean;
}

interface CohortsResponse {
  cohorts: Cohort[];
}

interface CohortResponse {
  cohort: Cohort;
  pricingPlans: PricingPlan[];
}

// Auth types
export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  avatar?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface AuthError {
  error: string;
}

/**
 * Thrown by apiFetch on any non-OK response. Carries the structured error body
 * (code, support_email, transfer_ticket, etc.) instead of collapsing everything
 * to a plain message, so callers like LoginForm can branch on `code`.
 */
export class ApiError extends Error {
  status: number;
  code?: string;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.code = typeof data.code === "string" ? data.code : undefined;
  }
}

// Enrollment types
export interface Enrollment {
  id: string;
  userId: string;
  cohortId: string;
  cohortSlug: string;
  amount: number;
  status: "pending" | "active" | "completed" | "refunded";
  enrolledAt: string;
  expiresAt?: string;
}

export interface EnrollmentsResponse {
  enrollments: Enrollment[];
}

export interface EnrollmentCheckResponse {
  enrolled: boolean;
  authenticated: boolean;
  enrollment?: Enrollment;
}

export interface BatchEnrollment {
  id: number;
  name: string;
  cohort: {
    id: string;
    name: string;
    slug: string;
  };
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
  enrolledAt: string;
}

// Landing Page Content Types
export interface HeroConfig {
  headline: string;
  subheadline: string;
  videoUrl: string;
  posterUrl?: string;
  ctaText: string;
  ctaHref: string;
  urgencyText: string;
  stats: Array<{ value: string; label: string }>;
}

export interface CountdownConfig {
  enrollmentDeadline: string;
  seatsLeft: number;
  cohortName: string;
  cohortStartDate: string;
}

export interface SocialProofStats {
  totalEnrolled: number;
  completionRate: number;
  companiesHiring: number;
  averageRating: number;
}

export interface CompanyLogo {
  name: string;
  logo: string;
}

export interface Instructor {
  name: string;
  role: string;
  bio: string;
  image: string;
  achievementBadges: { icon: string; text: string }[];
  experienceLogos: { name: string; url: string }[];
  linkedinUrl?: string;
}

export interface Testimonial {
  id: number;
  name: string;
  role: string;
  company: string;
  previousRole?: string;
  image: string;
  content: string;
  rating: number;
  salaryBefore?: string;
  salaryAfter?: string;
  videoUrl?: string;
  linkedinUrl?: string;
  featured?: boolean;
  type?: "text" | "salary" | "video";
}

export interface SalaryReveal {
  name: string;
  image: string;
  previousCompany: string;
  currentCompany: string;
  salaryBefore: string;
  salaryAfter: string;
  percentIncrease: number;
  timeline: string;
}

export interface Bonus {
  title: string;
  description: string;
  value: string;
  features: string[];
  iconName: string;
}

export interface FAQ {
  question: string;
  answer: string;
}

export interface GuaranteeConfig {
  days: number;
}

export interface ContactConfig {
  email: string;
  phone: string;
  footerTagline: string;
}

export interface WhyDifferentConfig {
  videoUrl: string;
  videoThumbnail?: string;
  presenterName?: string;
  presenterTitle?: string;
}

export interface WhyDifferentCard {
  iconName: string;
  title: string;
  description: string;
}

export interface ProgramOverviewConfig {
  videoUrl: string;
  title?: string;
  subtitle?: string;
}

export interface MentorInsight {
  id: number;
  title: string;
  category: string;
  description: string;
  videoUrl: string;
  thumbnail: string;
}

export interface MentorInsightsConfig {
  headline: string;
  subtitle?: string;
}

export interface LandingPageContent {
  hero: HeroConfig | null;
  countdown: CountdownConfig | null;
  stats: SocialProofStats | null;
  contact: ContactConfig | null;
  whyDifferent?: WhyDifferentConfig | null;
  whyDifferentCards?: WhyDifferentCard[];
  transformations?: Transformation[];
  companies: CompanyLogo[];
  instructors: Instructor[];
  testimonials: Testimonial[];
  salaryReveals: SalaryReveal[];
  bonuses: Bonus[];
  faqs: FAQ[];
  guarantee: GuaranteeConfig | null;
}

let inMemoryAccessToken: string | null = null;

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  if (typeof window === "undefined") return;
  inMemoryAccessToken = token;
}

const AUTH_CHANNEL_NAME = "algoquest_auth";
const REFRESH_LOCK_NAME = "algoquest_auth_refresh";

type AuthSyncMessage =
  | { type: "AUTH_LOGIN"; token: string; user: User }
  | { type: "AUTH_TOKEN_REFRESHED"; token: string }
  | { type: "AUTH_LOGOUT" };

let authChannel: BroadcastChannel | null = null;

function getAuthChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!authChannel) {
    authChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    authChannel.onmessage = (event: MessageEvent<AuthSyncMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "AUTH_LOGIN") {
        inMemoryAccessToken = msg.token;
        window.dispatchEvent(new CustomEvent("auth:login", { detail: { user: msg.user } }));
      } else if (msg.type === "AUTH_TOKEN_REFRESHED") {
        inMemoryAccessToken = msg.token;
      } else if (msg.type === "AUTH_LOGOUT") {
        inMemoryAccessToken = null;
        window.dispatchEvent(new CustomEvent("auth:logout"));
      }
    };
  }
  return authChannel;
}

function broadcastAuthEvent(message: AuthSyncMessage): void {
  getAuthChannel()?.postMessage(message);
}

/** Reset internal auth memory/channel state (for unit tests only). */
export function _resetAuthClientState(): void {
  inMemoryAccessToken = null;
  refreshPromise = null;
  if (authChannel) {
    authChannel.close();
    authChannel = null;
  }
}

// De-dupes concurrent refresh attempts so multiple simultaneous 401s only
// trigger one /api/auth/refresh call.
let refreshPromise: Promise<string> | null = null;

async function performRefreshRequest(): Promise<string> {
  const url = `${API_BASE_URL}/api/auth/refresh`;
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...apiHeaders(),
    },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({ error: "Session refresh failed" }));
    throw new ApiError(data.error || `HTTP ${response.status}`, response.status, data);
  }

  const data = (await response.json()) as { token: string };
  setAccessToken(data.token);
  broadcastAuthEvent({ type: "AUTH_TOKEN_REFRESHED", token: data.token });
  return data.token;
}

async function refreshAccessToken(failedWithToken?: string | null): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("Cannot refresh token during SSR");
  }

  if (failedWithToken !== undefined && inMemoryAccessToken && inMemoryAccessToken !== failedWithToken) {
    return inMemoryAccessToken;
  }

  if (!refreshPromise) {
    const run = async (): Promise<string> => {
      if (typeof navigator !== "undefined" && navigator.locks?.request) {
        return navigator.locks.request(REFRESH_LOCK_NAME, async () => {
          if (
            failedWithToken !== undefined &&
            inMemoryAccessToken &&
            inMemoryAccessToken !== failedWithToken
          ) {
            return inMemoryAccessToken;
          }
          if (failedWithToken === undefined && inMemoryAccessToken) {
            return inMemoryAccessToken;
          }
          return performRefreshRequest();
        });
      }
      return performRefreshRequest();
    };

    refreshPromise = run().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

function isRefreshableEndpoint(endpoint: string): boolean {
  return endpoint === "/api/auth/me" || !endpoint.startsWith("/api/auth/");
}

async function rawFetchWithAuth(
  endpoint: string,
  options?: RequestInit,
  _retried = false,
  explicitToken?: string | null,
  isJson = true,
): Promise<Response> {
  const requestToken = explicitToken !== undefined ? explicitToken : getAccessToken();
  const authHeader: Record<string, string> = requestToken
    ? { Authorization: `Bearer ${requestToken}` }
    : {};

  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      ...(isJson ? { "Content-Type": "application/json" } : {}),
      ...apiHeaders(),
      ...authHeader,
      ...options?.headers,
    },
  });

  if (response.status === 401 && !_retried && isRefreshableEndpoint(endpoint)) {
    try {
      const newToken = await refreshAccessToken(requestToken);
      return rawFetchWithAuth(endpoint, options, true, newToken, isJson);
    } catch {
      if (typeof window !== "undefined") {
        setAccessToken(null);
        if (requestToken) {
          broadcastAuthEvent({ type: "AUTH_LOGOUT" });
          window.dispatchEvent(new CustomEvent("auth:logout"));
        }
      }
      // Fall through to the original 401 below.
    }
  }

  return response;
}

/**
 * Fetch wrapper with error handling, credentialed cookies (needed for the
 * device-bound refresh-token cookie), and a one-shot silent-refresh retry on 401.
 */
async function apiFetch<T>(endpoint: string, options?: RequestInit, _retried = false): Promise<T> {
  const response = await rawFetchWithAuth(endpoint, options, _retried);

  if (!response.ok) {
    if (response.status >= 500 || response.status === 429) {
      track(AnalyticsEvent.API_ERROR, { endpoint: endpoint.split("?")[0], status: response.status, method: options?.method ?? "GET" });
    }
    const data = await response.json().catch(() => ({ error: "Request failed" }));
    throw new ApiError(data.error || `HTTP ${response.status}`, response.status, data);
  }

  if (response.status === 204 || response.headers.get("content-length") === "0") {
    return undefined as T;
  }

  return response.json();
}

/**
 * API Methods
 */
export const api = {
  /**
   * Fetch all cohorts
   */
  async getCohorts(): Promise<CohortsResponse> {
    return apiFetch<CohortsResponse>("/api/cohorts");
  },

  /**
   * Fetch landing page content (hero, testimonials, FAQs, etc.)
   */
  async getLandingPageContent(): Promise<LandingPageContent> {
    return apiFetch<LandingPageContent>("/api/content/landing");
  },

  /**
   * Fetch a single cohort by slug
   */
  async getCohortBySlug(slug: string): Promise<CohortResponse> {
    return apiFetch<CohortResponse>(`/api/cohorts/${slug}`);
  },

  // Auth methods

  /**
   * Initialize cross-tab auth synchronization channel (SSR-safe).
   */
  initAuthSync(): void {
    getAuthChannel();
  },

  /**
   * Login with email and password
   */
  async login(
    email: string,
    password: string,
    deviceUuid: string,
    fingerprintHash: string,
  ): Promise<AuthResponse> {
    const res = await apiFetch<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, device_uuid: deviceUuid, fingerprint_hash: fingerprintHash }),
    });
    setAccessToken(res.token);
    broadcastAuthEvent({ type: "AUTH_LOGIN", token: res.token, user: res.user });
    return res;
  },

  /**
   * Sign up with name, email, phone, and password
   */
  async signup(
    name: string,
    email: string,
    phone: string,
    password: string,
    deviceUuid: string,
    fingerprintHash: string,
  ): Promise<AuthResponse> {
    const res = await apiFetch<AuthResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        name, email, phone, password, device_uuid: deviceUuid, fingerprint_hash: fingerprintHash,
      }),
    });
    setAccessToken(res.token);
    broadcastAuthEvent({ type: "AUTH_LOGIN", token: res.token, user: res.user });
    return res;
  },

  /**
   * Mint a new access token from the HttpOnly device refresh-token cookie.
   */
  async refreshToken(): Promise<{ token: string }> {
    const token = await refreshAccessToken();
    return { token };
  },

  /**
   * Submit a Device Transfer Request after a DEVICE_MISMATCH login error.
   * Authenticated via the signed transfer_ticket from that error, not a Bearer token.
   */
  async submitDeviceTransferRequest(data: {
    transferTicket: string;
    reason: string;
    deviceUuid: string;
    fingerprintHash: string;
  }): Promise<{ message: string }> {
    return apiFetch<{ message: string }>("/api/devices/transfer-requests", {
      method: "POST",
      body: JSON.stringify({
        transfer_ticket: data.transferTicket,
        reason: data.reason,
        device_uuid: data.deviceUuid,
        fingerprint_hash: data.fingerprintHash,
      }),
    });
  },

  /**
   * Logout the current user
   */
  async logout(): Promise<{ success: boolean }> {
    try {
      const response = await rawFetchWithAuth("/api/auth/logout", { method: "POST" });
      if (response.status === 401) {
        const fallback = await fetch(`${API_BASE_URL}/api/auth/logout`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...apiHeaders(),
          },
        });
        if (!fallback.ok) {
          throw new ApiError(`HTTP ${fallback.status}`, fallback.status);
        }
        return fallback.json();
      }
      if (!response.ok) {
        const data = await response.json().catch(() => ({ error: "Logout failed" }));
        throw new ApiError(data.error || `HTTP ${response.status}`, response.status, data);
      }
      return response.json();
    } finally {
      setAccessToken(null);
      broadcastAuthEvent({ type: "AUTH_LOGOUT" });
    }
  },

  /**
   * Get current authenticated user (rehydrates access token from HttpOnly refresh cookie if needed)
   */
  async getCurrentUser(): Promise<{ user: User }> {
    if (typeof window === "undefined") {
      throw new Error("Not authenticated");
    }
    getAuthChannel();
    if (!getAccessToken()) {
      await refreshAccessToken();
    }
    return apiFetch<{ user: User }>("/api/auth/me");
  },

  // Enrollment methods

  /**
   * Get current user's enrollments
   */
  async getEnrollments(): Promise<EnrollmentsResponse> {
    return apiFetch<EnrollmentsResponse>("/api/enrollments");
  },

  /**
   * Check if user is enrolled in a cohort
   */
  async checkEnrollment(cohortId: string): Promise<EnrollmentCheckResponse> {
    return apiFetch<EnrollmentCheckResponse>(
      `/api/enrollments/check?cohortId=${encodeURIComponent(cohortId)}`,
    );
  },

  /**
   * Get current user's batch enrollments
   */
  async getMyBatches(): Promise<BatchEnrollment[]> {
    return apiFetch<BatchEnrollment[]>("/api/batches/my");
  },

  /**
   * Create a new enrollment
   */
  async createEnrollment(data: {
    cohortId: string;
    cohortSlug: string;
  }): Promise<{ enrollment: Enrollment }> {
    return apiFetch<{ enrollment: Enrollment }>("/api/enrollments", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },


  async getCurriculum(cohortSlug: string): Promise<CurriculumResponse> {
    return apiFetch<CurriculumResponse>(`/api/curriculum/${cohortSlug}`);
  },


  async getLesson(cohortSlug: string, lessonId: number): Promise<{ lesson: CurriculumLesson }> {
    return apiFetch<{ lesson: CurriculumLesson }>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}`);
  },


  async forgotPassword(email: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(token: string, password: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  },

  async requestPasswordResetOtp(email: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>("/api/auth/password-reset/request", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  async verifyPasswordResetOtp(email: string, otp: string): Promise<{ reset_token: string }> {
    return apiFetch<{ reset_token: string }>("/api/auth/password-reset/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    });
  },

  async setNewPassword(resetToken: string, password: string, confirmPassword: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>("/api/auth/password-reset/set-password", {
      method: "POST",
      body: JSON.stringify({ reset_token: resetToken, password, confirm_password: confirmPassword }),
    });
  },

   /**
   * Request a login OTP be sent to an existing account's email
   */
  async requestLoginOtp(email: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  /**
   * Verify a login OTP and sign in
   */
  async verifyLoginOtp(
    email: string,
    otp: string,
    deviceUuid: string,
    fingerprintHash: string,
  ): Promise<AuthResponse> {
    const res = await apiFetch<AuthResponse>("/api/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        email, otp, device_uuid: deviceUuid, fingerprint_hash: fingerprintHash,
      }),
    });
    setAccessToken(res.token);
    broadcastAuthEvent({ type: "AUTH_LOGIN", token: res.token, user: res.user });
    return res;
  },

  async submitMCQ(
    _cohortSlug: string,
    lessonId: number,
    _mcqId: number,
    selectedAnswer: number,
    correctAnswer: number,
    totalQuestions: number,
  ): Promise<{ correct: boolean; correctAnswer: number; explanation: string }> {
    const correct = selectedAnswer === correctAnswer;
    const score = correct ? 1 : 0;
    // Record the attempt so quiz_master badge can be tracked
    await apiFetch(`/api/progress/lesson/${lessonId}/mcq`, {
      method: "POST",
      body: JSON.stringify({ score, total: 1 }),
    }).catch(() => {
      // Non-blocking — badge tracking failure shouldn't break the MCQ UX
    });
    return {
      correct,
      correctAnswer,
      explanation: "",
    };
  },

  async submitLessonMCQScore(
    _cohortSlug: string,
    lessonId: number,
    score: number,
    total: number,
  ): Promise<void> {
    await apiFetch(`/api/progress/lesson/${lessonId}/mcq`, {
      method: "POST",
      body: JSON.stringify({ score, total }),
    });
  },

  async getLessonMCQAttempt(
    _cohortSlug: string,
    lessonId: number,
  ): Promise<{ score: number; total: number; attemptedAt: string } | null> {
    if (!getAccessToken()) return null;
    try {
      return await apiFetch<{ score: number; total: number; attemptedAt: string }>(
        `/api/progress/lesson/${lessonId}/mcq`,
      );
    } catch {
      // Endpoint not yet implemented on backend — fail silently
      return null;
    }
  },

  async fetchProfile(): Promise<ProfileData> {
    return apiFetch<ProfileData>("/api/profile");
  },

  async getContinueLearning(
    cohortSlug: string,
  ): Promise<{ nextLessonId: number | null; progressPercent: number }> {
    return apiFetch(`/api/progress/${cohortSlug}/continue-learning`);
  },

  async updateProfile(data: Partial<{
    name: string;
    phone: string;
    bio: string;
    linkedinUrl: string;
    githubUrl: string;
    location: string;
    websiteUrl: string;
  }>): Promise<{ user: ProfileUser }> {
    return apiFetch<{ user: ProfileUser }>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async updateLessonCompletion(
    lessonId: number,
    completed: boolean,
  ) {
    return apiFetch(
      `/api/progress/lesson/${lessonId}/complete`,
      {
        method: "PATCH",
        body: JSON.stringify({
          completed,
        }),
      },
    );
  },

  async getCalendarEvents(cohortSlug: string): Promise<CalendarEventsResponse> {
    return apiFetch<CalendarEventsResponse>(`/api/curriculum/${cohortSlug}/calendar`);
  },

  async getKnowledgeBase(cohortSlug: string): Promise<KnowledgeBaseResponse> {
    return apiFetch<KnowledgeBaseResponse>(`/api/knowledge-base/${cohortSlug}`);
  },

  async logSecurityEvent(data: {
    event_type: string;
    lesson_id?: number;
    cohort_slug?: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    if (!getAccessToken()) return;
    await apiFetch<{ logged: boolean }>("/api/security/log", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // ── Showcase ──────────────────────────────────────────────────────────────

  async getShowcaseProjects(cohortSlug?: string): Promise<{ projects: ShowcaseProject[] }> {
    const query = cohortSlug ? `?cohort=${cohortSlug}` : "";
    return apiFetch<{ projects: ShowcaseProject[] }>(`/api/showcase/${query}`);
  },

  async getShowcaseProject(id: number): Promise<{ project: ShowcaseProject }> {
    return apiFetch<{ project: ShowcaseProject }>(`/api/showcase/${id}`);
  },

  async submitShowcaseProject(data: ShowcaseSubmitData): Promise<{ message: string; id: number }> {
    return apiFetch<{ message: string; id: number }>("/api/showcase/submit", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getMyShowcaseSubmission(): Promise<{ submission: MyShowcaseSubmission | null }> {
    return apiFetch<{ submission: MyShowcaseSubmission | null }>("/api/showcase/my-submission");
  },

  async addShowcaseFeedback(projectId: number, content: string): Promise<{ feedback: ShowcaseFeedback }> {
    return apiFetch<{ feedback: ShowcaseFeedback }>(`/api/showcase/${projectId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
  },
  // ── CTF ───────────────────────────────────────────────────────────────────

  async getCtfEvents(): Promise<{ events: CtfEvent[] }> {
    return apiFetch<{ events: CtfEvent[] }>("/api/ctf/events");
  },

  async getCtfEvent(slug: string): Promise<CtfEventDetail> {
    return apiFetch<CtfEventDetail>(`/api/ctf/events/${slug}`);
  },

  async registerCtf(
    slug: string,
    body: { action: "solo" } | { action: "create"; name: string } | { action: "join"; invite_code: string },
  ): Promise<{ my_team: CtfTeam }> {
    return apiFetch(`/api/ctf/events/${slug}/register`, { method: "POST", body: JSON.stringify(body) });
  },

  async leaveCtf(slug: string): Promise<{ left: boolean }> {
    return apiFetch(`/api/ctf/events/${slug}/leave`, { method: "POST" });
  },

  async getCtfChallenges(slug: string): Promise<{ challenges: CtfChallengeSummary[]; phase: CtfPhase; my_team: CtfTeam | null }> {
    return apiFetch(`/api/ctf/events/${slug}/challenges`);
  },

  async getCtfChallenge(slug: string, id: number): Promise<{ challenge: CtfChallengeDetail }> {
    return apiFetch(`/api/ctf/events/${slug}/challenges/${id}`);
  },

  async submitCtfFlag(slug: string, id: number, flag: string): Promise<CtfSubmitResult> {
    return apiFetch(`/api/ctf/events/${slug}/challenges/${id}/submit`, { method: "POST", body: JSON.stringify({ flag }) });
  },

  async unlockCtfHint(slug: string, id: number, hintId: number): Promise<{ hint: CtfHint }> {
    return apiFetch(`/api/ctf/events/${slug}/challenges/${id}/hints/${hintId}/unlock`, { method: "POST" });
  },

  async getCtfScoreboard(slug: string): Promise<CtfScoreboard> {
    return apiFetch(`/api/ctf/events/${slug}/scoreboard`);
  },

  async getCtfLeaderboard(): Promise<CtfGlobalLeaderboard> {
    return apiFetch("/api/ctf/leaderboard");
  },

  /** Download an attachment with the auth header (plain <a href> can't send the bearer token). */
  async downloadCtfFile(slug: string, challengeId: number, file: { id: number; name: string }): Promise<void> {
    const res = await rawFetchWithAuth(
      `/api/ctf/events/${slug}/challenges/${challengeId}/files/${file.id}`,
      undefined,
      false,
      undefined,
      false,
    );
    if (!res.ok) throw new ApiError("Download failed", res.status);
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  },

  async getLessonChecklist(lessonId: number): Promise<LessonChecklist> {
    return apiFetch<LessonChecklist>(`/api/progress/lesson/${lessonId}/checklist`);
  },

  async updateLessonChecklist(
    lessonId: number,
    type: "video" | "notes" | "mcq" | "assignment",
    completed: boolean,
  ): Promise<LessonChecklist> {
    return apiFetch<LessonChecklist>(
      `/api/progress/lesson/${lessonId}/checklist`,
      {
        method: "PATCH",
        body: JSON.stringify({
          type,
          completed,
        }),
      },
    );
  },

  async getBookmarks(): Promise<{ bookmarks: BookmarkedLesson[] }> {
    return apiFetch<{ bookmarks: BookmarkedLesson[] }>("/api/progress/bookmarks");
  },

  async toggleBookmark(lessonId: number): Promise<{ isBookmarked: boolean }> {
    return apiFetch<{ isBookmarked: boolean }>(`/api/progress/lesson/${lessonId}/bookmark`, {
      method: "POST",
    });
  },

  /**
   * Fetch the leaderboard for a cohort.
   */
  async getLeaderboard(
    cohortSlug: string,
    page = 1,
    perPage = 20,
  ): Promise<LeaderboardResponse> {
    return apiFetch<LeaderboardResponse>(
      `/api/cohorts/${cohortSlug}/leaderboard?page=${page}&per_page=${perPage}`,
    );
  },
  // ── Video Notes ──────────────────────────────────────────────────────────

  async getLessonNotes(cohortSlug: string, lessonId: number): Promise<{ notes: VideoNote[] }> {
    return apiFetch<{ notes: VideoNote[] }>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/notes`);
  },

  async createLessonNote(cohortSlug: string, lessonId: number, content: string, timestamp: number): Promise<{ note: VideoNote }> {
    return apiFetch<{ note: VideoNote }>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/notes`, {
      method: "POST",
      body: JSON.stringify({ content, timestamp }),
    });
  },

  async deleteLessonNote(cohortSlug: string, lessonId: number, noteId: number): Promise<void> {
    await apiFetch<void>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/notes/${noteId}`, {
      method: "DELETE",
    });
  },

  async getNotesDiary(cohortSlug: string): Promise<{ notes: VideoNote[] }> {
    return apiFetch<{ notes: VideoNote[] }>(`/api/curriculum/${cohortSlug}/notes`);
  },

  // ── Discussion / Lecture Thread ───────────────────────────────────────────

  async getDiscussion(cohortSlug: string, lessonId: number): Promise<{ posts: LessonPost[] }> {
    return apiFetch<{ posts: LessonPost[] }>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/discussion`);
  },

  async createPost(cohortSlug: string, lessonId: number, content: string): Promise<{ post: LessonPost }> {
    return apiFetch<{ post: LessonPost }>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/discussion`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
  },

  async deletePost(cohortSlug: string, lessonId: number, postId: number): Promise<void> {
    await apiFetch<void>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/discussion/${postId}`, {
      method: "DELETE",
    });
  },

  async createReply(cohortSlug: string, lessonId: number, postId: number, content: string): Promise<{ reply: LessonReply }> {
    return apiFetch<{ reply: LessonReply }>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/discussion/${postId}/reply`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
  },

  async deleteReply(cohortSlug: string, lessonId: number, postId: number, replyId: number): Promise<void> {
    await apiFetch<void>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/discussion/${postId}/reply/${replyId}`, {
      method: "DELETE",
    });
  },

  async upvotePost(cohortSlug: string, lessonId: number, postId: number): Promise<{ upvoted: boolean; upvoteCount: number }> {
    return apiFetch<{ upvoted: boolean; upvoteCount: number }>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/discussion/${postId}/upvote`, {
      method: "POST",
    });
  },

  async editPost(cohortSlug: string, lessonId: number, postId: number, content: string): Promise<{ post: LessonPost }> {
    return apiFetch<{ post: LessonPost }>(
      `/api/curriculum/${cohortSlug}/lesson/${lessonId}/discussion/${postId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ content }),
      },
    );
  },

  async editReply(cohortSlug: string, lessonId: number, postId: number, replyId: number, content: string): Promise<{ reply: LessonReply }> {
    return apiFetch<{ reply: LessonReply }>(
      `/api/curriculum/${cohortSlug}/lesson/${lessonId}/discussion/${postId}/reply/${replyId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ content }),
      },
    );
  },

  async getRecentLessons(): Promise<any[]> {
    if (!getAccessToken()) return [];
    try {
      return await apiFetch<any[]>("/api/progress/recent-lessons");
    } catch {
      return [];
    }
  },

  async syncRecentLesson(lessonId: number, cohortSlug: string): Promise<void> {
    if (!getAccessToken()) return;
    try {
      await apiFetch("/api/progress/recent-lessons", {
        method: "POST",
        body: JSON.stringify({ lessonId, cohortSlug }),
      });
    } catch {
      // Fail silently for background sync
    }
  },

  async generateFlashcards(lessonId: number): Promise<{ flashcards: Flashcard[] }> {
    return apiFetch<{ flashcards: Flashcard[] }>(`/api/curriculum/lessons/${lessonId}/generate-flashcards`, {
      method: "POST",
    });
  },

  /**
   * Triggers AI quiz generation for a specific lesson or returns existing quiz.
   * Answers/explanations remain hidden on backend until student submits.
   */
  async generateQuiz(lessonId: number): Promise<{ questions: GeneratedQuizQuestion[] }> {
    return apiFetch<{ questions: GeneratedQuizQuestion[] }>(`/api/curriculum/lessons/${lessonId}/generate-quiz`, {
      method: "POST",
    });
  },

  /**
   * Submits selected answers to backend for evaluation.
   * Returns final score, percentage, correct answer choices, and explanations.
   */
  async evaluateQuiz(lessonId: number, answers: { question_id: number; selected_index: number }[]): Promise<QuizEvaluationResult> {
    return apiFetch<QuizEvaluationResult>(`/api/curriculum/lessons/${lessonId}/evaluate-quiz`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    });
  },

  async syncVideoDuration(cohortSlug: string, lessonId: number, durationSeconds: number): Promise<{ lessonId: number; estimatedDurationSeconds: number }> {
    if (!getAccessToken()) return { lessonId, estimatedDurationSeconds: durationSeconds };
    return apiFetch<{ lessonId: number; estimatedDurationSeconds: number }>(`/api/curriculum/${cohortSlug}/lesson/${lessonId}/sync-duration`, {
      method: "POST",
      body: JSON.stringify({ duration_seconds: durationSeconds }),
    });
  },
};



export interface CurriculumVideo {
  id: number;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationSeconds: number;
  durationDisplay: string;
  provider: string;
  instructorName: string;
  createdAt: string;
}

export interface CurriculumNotes {
  id: number;
  title: string;
  fileUrl: string;
  fileType: string;
  fileSizeBytes: number;
  fileSizeDisplay: string;
  allowDownload: boolean;
  order: number;
}

export interface CurriculumEmbed {
  id: number;
  title: string;
  embedHtml: string;
  order: number;
}

export interface CurriculumMCQ {
  id: number;
  question: string;
  options: string[];
  order: number;

  correctAnswer?: number;
  explanation?: string;
}

export interface Flashcard {
  id: number;
  front: string;
  back: string;
  order: number;
}

export interface GeneratedQuizQuestion {
  id: number;
  question: string;
  questionType: "mcq" | "true_false";
  options: string[];
  order: number;
}

export interface GeneratedQuizAttempt {
  id: number;
  score: number;
  totalQuestions: number;
  attemptedAt: string;
}

export interface QuizEvaluationResult {
  score: number;
  total_questions: number;
  percentage: number;
  results: {
    question_id: number;
    selected_index: number;
    correct_answer: number;
    is_correct: boolean;
    explanation: string;
  }[];
}

export interface CurriculumLesson {
  id: number;
  title: string;
  description?: string;
  order: number;
  lessonType: "video" | "notes" | "mcq" | "mixed";
  isFreePreview: boolean;
  estimatedDurationSeconds?: number;

  completed?: boolean;

  video?: CurriculumVideo | null;
  notes?: CurriculumNotes[];
  mcqs?: CurriculumMCQ[];
  embeds?: CurriculumEmbed[];
  flashcards?: Flashcard[];
  generatedQuiz?: GeneratedQuizQuestion[];
  quizAttempt?: GeneratedQuizAttempt | null;
}

export interface CurriculumModule {
  id: number;
  title: string;
  description: string;
  order: number;
  isPublished: boolean;
  durationSeconds: number;
  batches: { id: number; name: string }[];
  lessons: CurriculumLesson[];
}

export interface CurriculumResponse {
  cohort: { id: number; name: string; slug: string };
  isEnrolled: boolean;
  modules: CurriculumModule[];
}


export interface VideoNote {
  id: number;
  lessonId: number;
  lessonTitle: string;
  content: string;
  timestamp: number;
  createdAt: string;
}

// Calendar types
export interface CalendarEvent {
  id: number;
  date: string; // YYYY-MM-DD
  event_type: "video" | "notes" | "quiz";
  title: string;
  lesson_id: number;
}

export interface CalendarEventsResponse {
  events: CalendarEvent[];
}

// Knowledge Base types
export interface KnowledgeBaseArticle {
  id: number;
  title: string;
  content: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeBaseSection {
  id: number;
  title: string;
  order: number;
  articles: KnowledgeBaseArticle[];
}

export interface KnowledgeBase {
  id: number;
  title: string;
  description: string;
  sections: KnowledgeBaseSection[];
}

export interface KnowledgeBaseResponse {
  knowledgeBase: KnowledgeBase;
}

export interface LessonChecklist {
  lessonId: number;
  checklist: {
    videoCompleted: boolean | null;
    notesCompleted: boolean | null;
    mcqCompleted: boolean | null;
    assignmentCompleted: boolean | null;
  };
  completedCount: number;
  totalCount: number;
  lessonComplete: boolean;
  isBookmarked: boolean;
}

export interface BookmarkedLesson {
  id: number;
  lessonId: number;
  lessonTitle: string;
  cohortName: string;
  cohortSlug: string;
  cohortIcon: string;
  bookmarkedAt: string;
}

export interface ProfileUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  bio: string;
  linkedinUrl: string;
  githubUrl: string;
  location: string;
  websiteUrl: string;
  dateJoined: string;
}

export interface ProfileLesson {
  id: number;
  title: string;
  lessonType: "video" | "notes" | "mcq" | "mixed";
  completed: boolean;
  completedAt: string | null;
}

export interface ProfileModule {
  id: number;
  title: string;
  order: number;
  lessonsCompleted: number;
  totalLessons: number;
  totalDuration: number;
  completedDuration: number;
  remainingDuration: number;
  lessons: ProfileLesson[];
}

export interface ProfileEnrollment {
  cohortSlug: string;
  cohortName: string;
  cohortIcon: string;
  cohortColor: string;
  status: string;
  enrolledAt: string;
  batchName: string | null;
  batchStartDate: string | null;
  lessonsCompleted: number;
  totalLessons: number;
  totalDuration: number;
  completedDuration: number;
  remainingDuration: number;
  progressPercent: number;
  modules: ProfileModule[];
}

export interface ProfileBadge {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface ActivityDayData {
  date: string;
  count: number;
  lessonsWatched?: number;
  mcqAnswered?: number;
  notesTaken?: number;
}

export interface ProfileData {
  user: ProfileUser;
  stats: {
    totalEnrollments: number;
    lessonsCompleted: number;
    totalLessons: number;
    currentStreak: number;
    longestStreak: number;
    totalActiveDays: number;
    mcqAccuracy: number;
    totalMcqAttempts: number;
  };
  enrollments: ProfileEnrollment[];
  activityHeatmap: { date: string; count: number; events: { type: 'lesson' | 'quiz' | 'note' | 'project'; label: string }[] }[];
  recentActivity: { lessonTitle: string; cohortName: string; completedAt: string }[];
  badges: ProfileBadge[];
}

export type {
  PricingPlan,
  CohortsResponse,
  CohortResponse,
};

// ── Showcase types ────────────────────────────────────────────────────────────

export interface ShowcaseFeedback {
  id: number;
  author_name: string;
  author_initials: string;
  is_mentor: boolean;
  content: string;
  created_at: string;
}

export interface ShowcaseProject {
  id: number;
  name: string;
  github_id: string;
  project_github_url: string;
  tech_stack: string[];
  project_title: string;
  short_description: string;
  demo_video_link: string;
  cohort_name: string | null;
  cohort_slug: string | null;
  submitted_at: string;
  feedback: ShowcaseFeedback[];
}

export interface ShowcaseSubmitData {
  name: string;
  email?: string;
  github_id: string;
  project_github_url: string;
  tech_stack: string[];
  project_title: string;
  short_description?: string;
  demo_video_link?: string;
  cohort?: number | null;
  editCount: number;
}

export interface MyShowcaseSubmission {
  id: number;
  project_title: string;
  status: 'pending' | 'approved' | 'rejected';
  submitted_at: string;
}

// ── Discussion / Lecture Thread types ─────────────────────────────────────────

export interface LessonReply {
  id: number;
  content: string;
  authorName: string;
  authorInitials: string;
  isOwn: boolean;
  createdAt: string;
  updatedAt: string;
  isEdited: boolean;
  editCount: number;
}

export interface LessonPost {
  id: number;
  content: string;
  authorName: string;
  authorInitials: string;
  isOwn: boolean;
  isPinned: boolean;
  upvoteCount: number;
  hasUpvoted: boolean;
  replyCount: number;
  replies: LessonReply[];
  createdAt: string;
  updatedAt: string;
  isEdited: boolean;
  editCount: number;
}

// ── Leaderboard types ────────────────────────────────────────────────────────
export interface LeaderboardEntry {
  userId: number;
  name: string;
  avatar: string;
  rank: number;
  score: number;
  lessonsCompleted: number;
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  mcqScore: number;
  mcqAccuracy: number;
  isCurrentUser: boolean;
  percentile: number | null;
}
export interface LeaderboardResponse {
  cohort: {
    id: number;
    name: string;
    slug: string;
    icon: string;
  };
  totalMembers: number;
  currentUserEntry: LeaderboardEntry | null;
  podium: LeaderboardEntry[];
  entries: LeaderboardEntry[];
  page: number;
  totalPages: number;
  hasNextPage: boolean;
}

// ── Search types ─────────────────────────────────────────────────────────────
export interface SearchItem {
  id: string;
  type: "video" | "notes" | "mcq" | "mixed" | "lesson" | "assignment";
  title: string;
  lessonId: number;
  moduleId: number;
  moduleTitle: string;
  cohortSlug?: string;
}

export interface SearchIndexResponse {
  items: SearchItem[];
}

export async function fetchSearchIndex(cohortSlug?: string): Promise<SearchIndexResponse> {
  return apiFetch<SearchIndexResponse>(`/api/curriculum/${cohortSlug || 'all'}/search-index`);
}


// ── CTF types ───────────────────────────────────────────────────────────────

export type CtfPhase = "upcoming" | "live" | "ended";
export type CtfCategory = "web" | "crypto" | "pwn" | "rev" | "forensics" | "stego" | "osint" | "misc" | "dsa";
export type CtfDifficulty = "easy" | "medium" | "hard" | "insane";

export interface CtfEvent {
  slug: string;
  title: string;
  tagline: string;
  kind: "practice" | "competition";
  team_mode: "solo" | "team";
  max_team_size: number;
  banner_url: string;
  starts_at: string | null;
  ends_at: string | null;
  freeze_at: string | null;
  phase: CtfPhase;
  frozen: boolean;
  registration_open: boolean;
  require_enrollment: boolean;
  cohort_slug: string | null;
  challenge_count: number;
  participant_count: number;
}

export interface CtfTeam {
  id: number;
  name: string;
  is_solo: boolean;
  invite_code?: string;
  members: { name: string; is_captain: boolean }[];
}

export interface CtfEventDetail {
  event: CtfEvent & { description: string; rules: string; prizes: string };
  my_team: CtfTeam | null;
  can_play: boolean | null;
}

export interface CtfChallengeSummary {
  id: number;
  title: string;
  category: CtfCategory;
  difficulty: CtfDifficulty;
  points: number;
  solves: number;
  solved: boolean;
  tags: string[];
  hint_count: number;
  file_count: number;
}

export interface CtfHint {
  id: number;
  cost: number;
  unlocked: boolean;
  content: string | null;
}

export interface CtfChallengeDetail {
  id: number;
  title: string;
  category: CtfCategory;
  difficulty: CtfDifficulty;
  description: string;
  author: string;
  tags: string[];
  connection_info: string;
  points: number;
  solves: number;
  solved: boolean;
  attempts: number;
  max_attempts: number;
  files: { id: number; name: string; size: number | null }[];
  hints: CtfHint[];
  recent_solvers: { team: string; solved_at: string; first_blood: boolean }[];
}

export interface CtfSubmitResult {
  status: "correct" | "incorrect" | "already_solved";
  message: string;
  points?: number;
  first_blood?: boolean;
}

export interface CtfScoreRow {
  rank: number;
  team_id: number;
  team: string;
  score: number;
  solves: number;
  last_solve_at: string | null;
}

export interface CtfScoreboard {
  rows: CtfScoreRow[];
  my_row?: CtfScoreRow | null;
  timeline: Record<string, { t: string; score: number }[]>;
  frozen: boolean;
  my_team_id: number | null;
  total_teams?: number;
}

export interface CtfGlobalLeaderboard {
  rows: { rank: number; name: string; score: number; solved: number }[];
  me: { score: number; solved: number; by_category: Record<string, number> } | null;
}
