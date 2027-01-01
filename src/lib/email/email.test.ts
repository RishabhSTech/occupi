import { describe, expect, it } from "vitest";
import { bookingToken, readBookingToken } from "./booking-link";
import { GUEST_TEMPLATES, renderGuestEmail, sampleStay, templatesFor, type EmailHost, type GuestTemplateKey } from "./guest";
import { renderEmail, textOn } from "./layout";
import { alertEmail, signInCodeEmail } from "./platform";
import { senderAddress } from "./send";

const host: EmailHost = { name: "Sunrise Stays", color: "#aa3300", phone: "+91 98765 43210", whatsapp: "", email: "hi@sunrise.test", siteUrl: "https://occupi.test/s/sunrise" };
const keys = Object.keys(GUEST_TEMPLATES) as GuestTemplateKey[];

describe("guest emails", () => {
  it("carry the host's name and contact, and nothing from another business", () => {
    for (const key of keys) {
      const email = renderGuestEmail(key, sampleStay({ name: "Lake House" }), host);
      expect(email.subject).toBeTruthy();
      expect(email.html).toContain("Sunrise Stays");
      expect(email.text).toContain("hi@sunrise.test");
      for (const out of [email.subject, email.text, email.html]) {
        expect(out).not.toMatch(/lime kraft|limekraft|lkhs|undefined|NaN/i);
      }
    }
  });

  it("escapes what people typed", () => {
    const email = renderGuestEmail("BOOKING_CONFIRMED", { ...sampleStay(), propertyName: '<script>x</script>', address: 'a "b" <img>' }, { ...host, name: "<b>Bold</b>" });
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<b>Bold</b>");
    expect(email.html).not.toContain("<img>");
  });

  it("shows no amounts for a booking-site guest", () => {
    const email = renderGuestEmail("BOOKING_CONFIRMED", { ...sampleStay(), showMoney: false }, host);
    expect(email.text).not.toContain("₹");
  });

  it("offers only emails that are true for the booking", () => {
    expect(templatesFor({ status: "PENDING", showMoney: true, advancePaid: 0 })).toEqual(["BOOKING_REQUESTED"]);
    expect(templatesFor({ status: "CONFIRMED", showMoney: true, advancePaid: 0 })).not.toContain("PAYMENT_RECEIVED");
    expect(templatesFor({ status: "CONFIRMED", showMoney: false, advancePaid: 500 })).not.toContain("PAYMENT_RECEIVED");
    expect(templatesFor({ status: "CANCELLED", showMoney: true, advancePaid: 500 })).toEqual(["BOOKING_CANCELLED"]);
    expect(templatesFor({ status: "NO_SHOW", showMoney: true, advancePaid: 500 })).toEqual([]);
  });
});

describe("Occupi's own emails", () => {
  it("keeps the code in the plain text as well as the design", () => {
    const email = signInCodeEmail("042137", 10);
    expect(email.text).toContain("042137");
    expect(email.html).toContain("042137");
    expect(email.html).toContain("/email/occupi-logo.png");
  });

  it("links an alert to its screen", () => {
    const email = alertEmail({ title: "New enquiry", body: "<hi>", path: "/s/sunrise/admin/messages" });
    expect(email.html).toContain("/s/sunrise/admin/messages");
    expect(email.html).toContain("&lt;hi&gt;");
  });
});

describe("shell", () => {
  it("picks readable button text and drops a link that is not a web address", () => {
    expect(textOn("#ffee00")).not.toBe("#ffffff");
    expect(textOn("#1e55d6")).toBe("#ffffff");
    const html = renderEmail({ brand: { name: "A", color: "red;x" }, icon: "!", headline: "h", button: { label: "Go", url: "javascript:alert(1)" }, footer: ["A"] });
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("red;x");
  });

  it("reads the address out of a configured sender", () => {
    expect(senderAddress("Occupi <no-reply@occupi.test>")).toBe("no-reply@occupi.test");
    expect(senderAddress("no-reply@occupi.test")).toBe("no-reply@occupi.test");
  });
});

describe("booking confirmation", () => {
  it("has everything on the booking and a way to view it", () => {
    const stay = { ...sampleStay({ name: "Lake House", address: "12 Lake Road" }), children: 1, viewUrl: "https://occupi.test/b/abc.def" };
    const email = renderGuestEmail("BOOKING_CONFIRMED", stay, host);
    for (const fact of ["SAMPLE-1234", "Lake House", "2 nights", "2 adults, 1 child", "Booked by: Sample Guest", "Payment: ₹12,000", "₹8,000 to pay", "From 2:00 pm on", "Checkout by 11:00 am", "12 Lake Road", "View my booking: https://occupi.test/b/abc.def"]) {
      expect(email.text).toContain(fact);
    }
    expect(email.html).toContain("https://occupi.test/b/abc.def");
  });

  it("signs the guest's link so it cannot be changed", () => {
    process.env.AUTH_SECRET ||= "test-secret-test-secret-test-secret";
    const token = bookingToken("org1", "res1");
    expect(readBookingToken(token)).toEqual({ organizationId: "org1", reservationId: "res1" });
    const [, signature] = token.split(".");
    expect(readBookingToken(`${Buffer.from("org1:res2").toString("base64url")}.${signature}`)).toBeNull();
    expect(readBookingToken("nonsense")).toBeNull();
  });
});
