import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "~/lib/auth";

// Mock dependencies
vi.mock("~/lib/api", () => ({
  api: {
    initAuthSync: vi.fn(),
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    signup: vi.fn(),
    logout: vi.fn(),
    requestLoginOtp: vi.fn(),
    verifyLoginOtp: vi.fn(),
  },
}));

vi.mock("~/lib/device", () => ({
  getDeviceIdentity: vi.fn().mockResolvedValue({
    deviceUuid: "test-device-uuid",
    fingerprintHash: "test-fingerprint",
  }),
}));

import { api } from "~/lib/api";

const mockUser = { id: "1", email: "test@example.com", name: "Test User", phone: "", avatar: "" };

function AuthConsumer() {
  const { user, isAuthenticated, isLoading, login, logout, signup } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="auth">{String(isAuthenticated)}</span>
      <span data-testid="user">{user?.email ?? "none"}</span>
      <button onClick={() => login("a@b.com", "pass")}>Login</button>
      <button onClick={() => signup("Name", "a@b.com", "1234567890", "pass")}>Signup</button>
      <button onClick={() => logout()}>Logout</button>
    </div>
  );
}

describe("AuthProvider / useAuth", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it("starts in loading state, then settles to unauthenticated when rehydration fails", async () => {
    vi.mocked(api.getCurrentUser).mockRejectedValue(new Error("No refresh cookie"));
    render(<AuthProvider><AuthConsumer /></AuthProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("loading").textContent).toBe("false")
    );
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("auth").textContent).toBe("false");
    expect(screen.getByTestId("user").textContent).toBe("none");
    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(sessionStorage.getItem("auth_token")).toBeNull();
  });

  it("restores session via refresh cookie / getCurrentUser on mount without localStorage token", async () => {
    vi.mocked(api.getCurrentUser).mockResolvedValue({ user: mockUser });
    render(<AuthProvider><AuthConsumer /></AuthProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("true")
    );
    expect(screen.getByTestId("user").textContent).toBe("test@example.com");
    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(sessionStorage.getItem("auth_token")).toBeNull();
  });

  it("sets user on successful login without storing token in web storage", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getCurrentUser).mockRejectedValue(new Error("Unauthenticated"));
    vi.mocked(api.login).mockResolvedValue({ user: mockUser, token: "new-token" });
    render(<AuthProvider><AuthConsumer /></AuthProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("loading").textContent).toBe("false")
    );
    await user.click(screen.getByRole("button", { name: "Login" }));
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("true")
    );
    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(sessionStorage.getItem("auth_token")).toBeNull();
  });

  it("sets user on successful signup without storing token in web storage", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getCurrentUser).mockRejectedValue(new Error("Unauthenticated"));
    vi.mocked(api.signup).mockResolvedValue({ user: mockUser, token: "signup-token" });
    render(<AuthProvider><AuthConsumer /></AuthProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("loading").textContent).toBe("false")
    );
    await user.click(screen.getByRole("button", { name: "Signup" }));
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("true")
    );
    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(sessionStorage.getItem("auth_token")).toBeNull();
  });

  it("clears user on logout", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getCurrentUser).mockResolvedValue({ user: mockUser });
    vi.mocked(api.logout).mockResolvedValue({ success: true });
    render(<AuthProvider><AuthConsumer /></AuthProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("true")
    );
    await user.click(screen.getByRole("button", { name: "Logout" }));
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("false")
    );
    expect(localStorage.getItem("auth_token")).toBeNull();
  });

  it("clears user even if logout API throws", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getCurrentUser).mockResolvedValue({ user: mockUser });
    vi.mocked(api.logout).mockRejectedValue(new Error("Server error"));
    render(<AuthProvider><AuthConsumer /></AuthProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("true")
    );
    await user.click(screen.getByRole("button", { name: "Logout" }));
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("false")
    );
  });

  it("reacts to cross-tab auth:login and auth:logout events", async () => {
    vi.mocked(api.getCurrentUser).mockRejectedValue(new Error("Unauthenticated"));
    render(<AuthProvider><AuthConsumer /></AuthProvider>);
    await waitFor(() =>
      expect(screen.getByTestId("loading").textContent).toBe("false")
    );
    expect(screen.getByTestId("auth").textContent).toBe("false");

    window.dispatchEvent(new CustomEvent("auth:login", { detail: { user: mockUser } }));
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("true")
    );
    expect(screen.getByTestId("user").textContent).toBe("test@example.com");

    window.dispatchEvent(new CustomEvent("auth:logout"));
    await waitFor(() =>
      expect(screen.getByTestId("auth").textContent).toBe("false")
    );
  });

  it("throws when useAuth is used outside AuthProvider", () => {
    const original = console.error;
    console.error = vi.fn();
    expect(() => render(<AuthConsumer />)).toThrow(
      "useAuth must be used within an AuthProvider"
    );
    console.error = original;
  });
});
