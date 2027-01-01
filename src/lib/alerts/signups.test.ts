import { afterEach, describe, expect, it, vi } from "vitest";
import { capturingSender } from "@/lib/email/capture";
import { setEmailSender } from "@/lib/email/send";
import { alertNewAccount, signupAlertRecipients } from "./signups";

const env = (alerts: string, support: string, admins: string) => {
  vi.stubEnv("SIGNUP_ALERT_EMAILS", alerts);
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", support);
  vi.stubEnv("PLATFORM_ADMIN_EMAILS", admins);
};

afterEach(() => {
  setEmailSender(null);
  vi.unstubAllEnvs();
});

describe("sign-up alerts", () => {
  it("goes to the alert setting, else the support address, else the first platform admin", () => {
    env("a@example.com, b@example.com", "support@example.com", "admin@example.com");
    expect(signupAlertRecipients()).toEqual(["a@example.com", "b@example.com"]);
    env("", "support@example.com", "admin@example.com");
    expect(signupAlertRecipients()).toEqual(["support@example.com"]);
    env("", "", "admin@example.com,other@example.com");
    expect(signupAlertRecipients()).toEqual(["admin@example.com"]);
    env("", "", "");
    expect(signupAlertRecipients()).toEqual([]);
  });

  it("sends the new host's email and the India time to each address", async () => {
    env("a@example.com,b@example.com", "", "");
    const sender = capturingSender();
    setEmailSender(sender);
    await alertNewAccount("New.Host@Example.com", new Date("2027-01-01T21:20:00Z"));
    expect(sender.sent.map((m) => m.to)).toEqual(["a@example.com", "b@example.com"]);
    expect(sender.sent[0].text).toContain("Email: new.host@example.com");
    expect(sender.sent[0].text).toMatch(/Signed up: 2 Jan 2027.*2:50.*\(India time\)/);
  });

  it("does not throw when sending fails", async () => {
    env("a@example.com", "", "");
    setEmailSender({ send: () => Promise.reject(new Error("mail server down")) });
    await expect(alertNewAccount("host@example.com")).resolves.toBeUndefined();
  });
});
