import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("~/lib/analytics", () => ({
  AnalyticsEvent: { API_ERROR: "api_error" },
  apiHeaders: () => ({}),
  track: vi.fn(),
}));

import {
  api,
  getAccessToken,
  setAccessToken,
  _resetAuthClientState,
} from "~/lib/api";

const mockUser = {
  id: "1",
  email: "student@example.com",
  name: "Student",
  phone: "",
  avatar: "",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

class MockBroadcastChannel {
  static instances: MockBroadcastChannel[] = [];
  name: string;
  onmessage: ((event: MessageEvent) => void) | null = null;
  posted: unknown[] = [];

  constructor(name: string) {
    this.name = name;
    MockBroadcastChannel.instances.push(this);
  }

  postMessage(data: unknown) {
    this.posted.push(data);
    for (const inst of MockBroadcastChannel.instances) {
      if (inst !== this && inst.name === this.name && inst.onmessage) {
        inst.onmessage(new MessageEvent("message", { data }));
      }
    }
  }

  close() {
    MockBroadcastChannel.instances = MockBroadcastChannel.instances.filter((i) => i !== this);
  }
}

describe("api client in-memory token & refresh handling", () => {
  const originalFetch = globalThis.fetch;
  const originalBroadcastChannel = globalThis.BroadcastChannel;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    _resetAuthClientState();
    MockBroadcastChannel.instances = [];
    vi.stubGlobal("BroadcastChannel", MockBroadcastChannel);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    _resetAuthClientState();
    globalThis.fetch = originalFetch;
    globalThis.BroadcastChannel = originalBroadcastChannel;
  });

  it("stores access token in memory on login without touching localStorage or sessionStorage", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({ user: mockUser, token: "mem-jwt-1" }),
    );

    const res = await api.login("a@b.com", "pass", "dev-1", "fp-1");
    expect(res.token).toBe("mem-jwt-1");
    expect(getAccessToken()).toBe("mem-jwt-1");
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("rehydrates access token from HttpOnly refresh cookie on getCurrentUser() when memory is empty", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/auth/refresh")) {
        return jsonResponse({ token: "rehydrated-jwt" });
      }
      if (url.endsWith("/api/auth/me")) {
        return jsonResponse({ user: mockUser });
      }
      return jsonResponse({ error: "unexpected" }, 500);
    });
    globalThis.fetch = fetchMock;

    expect(getAccessToken()).toBeNull();
    const res = await api.getCurrentUser();
    expect(res.user.email).toBe("student@example.com");
    expect(getAccessToken()).toBe("rehydrated-jwt");
    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(sessionStorage.getItem("auth_token")).toBeNull();

    // Verify credentials: "include" and Bearer header on /api/auth/me
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, meInit] = fetchMock.mock.calls[1];
    expect(meInit?.credentials).toBe("include");
    expect((meInit?.headers as Record<string, string>).Authorization).toBe("Bearer rehydrated-jwt");
  });

  it("de-duplicates concurrent silent refreshes when multiple requests hit 401 simultaneously", async () => {
    setAccessToken("expired-jwt");
    let refreshCalls = 0;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      if (url.endsWith("/api/auth/refresh")) {
        refreshCalls += 1;
        // Delay slightly so concurrent 401s overlap
        await new Promise((r) => setTimeout(r, 15));
        return jsonResponse({ token: "fresh-jwt" });
      }
      if (auth === "Bearer expired-jwt") {
        return jsonResponse({ detail: "Token expired" }, 401);
      }
      if (auth === "Bearer fresh-jwt") {
        return jsonResponse({ enrollments: [], cohorts: [] });
      }
      return jsonResponse({ error: "unauthorized" }, 401);
    });

    const [r1, r2, r3] = await Promise.all([
      api.getEnrollments(),
      api.getEnrollments(),
      api.getEnrollments(),
    ]);

    expect(r1).toEqual({ enrollments: [], cohorts: [] });
    expect(r2).toEqual({ enrollments: [], cohorts: [] });
    expect(r3).toEqual({ enrollments: [], cohorts: [] });
    expect(refreshCalls).toBe(1);
    expect(getAccessToken()).toBe("fresh-jwt");
  });

  it("syncs login, token refresh, and logout across tabs via BroadcastChannel", async () => {
    api.initAuthSync();
    const peerTab = new MockBroadcastChannel("algoquest_auth");
    const loginListener = vi.fn();
    const logoutListener = vi.fn();
    window.addEventListener("auth:login", loginListener);
    window.addEventListener("auth:logout", logoutListener);

    peerTab.postMessage({ type: "AUTH_LOGIN", token: "peer-jwt", user: mockUser });
    expect(getAccessToken()).toBe("peer-jwt");
    expect(loginListener).toHaveBeenCalledTimes(1);

    peerTab.postMessage({ type: "AUTH_TOKEN_REFRESHED", token: "peer-jwt-2" });
    expect(getAccessToken()).toBe("peer-jwt-2");

    peerTab.postMessage({ type: "AUTH_LOGOUT" });
    expect(getAccessToken()).toBeNull();
    expect(logoutListener).toHaveBeenCalledTimes(1);

    window.removeEventListener("auth:login", loginListener);
    window.removeEventListener("auth:logout", logoutListener);
    peerTab.close();
  });

  it("falls back to cookie-only logout if Bearer token expired and clears memory token", async () => {
    setAccessToken("expired-jwt");
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      if (auth) {
        return jsonResponse({ detail: "Token expired" }, 401);
      }
      return jsonResponse({ success: true });
    });
    globalThis.fetch = fetchMock;

    const res = await api.logout();
    expect(res.success).toBe(true);
    expect(getAccessToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("is SSR-safe when window is undefined", async () => {
    setAccessToken("client-jwt");
    expect(getAccessToken()).toBe("client-jwt");

    const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
    vi.stubGlobal("window", undefined);
    try {
      expect(getAccessToken()).toBeNull();
      setAccessToken("should-not-write");
      await expect(api.getCurrentUser()).rejects.toThrow("Not authenticated");
    } finally {
      if (windowDescriptor) {
        Object.defineProperty(globalThis, "window", windowDescriptor);
      }
    }
    // Original client token untouched by SSR no-op
    expect(getAccessToken()).toBe("client-jwt");
  });
});
