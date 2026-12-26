import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.fn();
const createTransport = vi.fn(() => ({ sendMail }));
vi.mock("nodemailer", () => ({ default: { createTransport } }));

const KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM", "RESEND_API_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const mail = { to: "team@example.com", subject: "Hi", text: "Body", replyTo: "guest@example.com" };

beforeEach(() => {
  KEYS.forEach((k) => { saved[k] = process.env[k]; delete process.env[k]; });
  sendMail.mockReset();
  createTransport.mockClear();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  KEYS.forEach((k) => { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; });
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("sendEmail", () => {
  it("skips quietly when nothing is configured", async () => {
    const { sendEmail, emailEnabled } = await import("@/lib/email");
    expect(emailEnabled()).toBe(false);
    expect(await sendEmail(mail)).toBe(false);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("sends through SMTP with the from address and reply-to", async () => {
    Object.assign(process.env, { SMTP_HOST: "smtp.gmail.com", SMTP_USER: "acct@gmail.com", SMTP_PASS: "pw", EMAIL_FROM: "Nestly <hello@nestly.nyc>" });
    sendMail.mockResolvedValue({});
    const { sendEmail } = await import("@/lib/email");
    expect(await sendEmail(mail)).toBe(true);
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: "acct@gmail.com", pass: "pw" } }));
    expect(sendMail).toHaveBeenCalledWith({ from: "Nestly <hello@nestly.nyc>", to: "team@example.com", subject: "Hi", text: "Body", replyTo: "guest@example.com" });
  });

  it("returns false instead of throwing when SMTP fails", async () => {
    Object.assign(process.env, { SMTP_HOST: "h", SMTP_USER: "u", SMTP_PASS: "p", EMAIL_FROM: "a@b.c" });
    sendMail.mockRejectedValue(new Error("auth failed"));
    const { sendEmail } = await import("@/lib/email");
    expect(await sendEmail(mail)).toBe(false);
  });

  it("falls back to Resend when only its key is set", async () => {
    Object.assign(process.env, { RESEND_API_KEY: "re_x", EMAIL_FROM: "a@b.c" });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const { sendEmail } = await import("@/lib/email");
    expect(await sendEmail(mail)).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("https://api.resend.com/emails", expect.anything());
    expect(sendMail).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
