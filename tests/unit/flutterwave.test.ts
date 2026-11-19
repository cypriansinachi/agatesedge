import { afterEach, describe, expect, it, vi } from "vitest";
import { flutterwaveGateway, getGateway, isValidWebhookSignature, simulatedGateway } from "@/lib/flutterwave";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isValidWebhookSignature (Flutterwave verif-hash)", () => {
  it("accepts a header that equals the configured secret hash", () => {
    expect(isValidWebhookSignature("s3cret-hash", "s3cret-hash")).toBe(true);
  });

  it("rejects a wrong hash of the same length", () => {
    expect(isValidWebhookSignature("s3cret-hasX", "s3cret-hash")).toBe(false);
  });

  it("rejects a hash of a different length (no timingSafeEqual exception)", () => {
    expect(isValidWebhookSignature("short", "s3cret-hash")).toBe(false);
    expect(isValidWebhookSignature("s3cret-hash-and-more", "s3cret-hash")).toBe(false);
  });

  it("rejects a missing or empty header", () => {
    expect(isValidWebhookSignature(null, "s3cret-hash")).toBe(false);
    expect(isValidWebhookSignature(undefined, "s3cret-hash")).toBe(false);
    expect(isValidWebhookSignature("", "s3cret-hash")).toBe(false);
  });

  it("rejects everything when no secret hash is configured", () => {
    vi.stubEnv("FLW_SECRET_HASH", "");
    expect(isValidWebhookSignature("anything")).toBe(false);
    expect(isValidWebhookSignature("", "")).toBe(false);
  });

  it("reads the secret hash from FLW_SECRET_HASH by default", () => {
    vi.stubEnv("FLW_SECRET_HASH", "from-env");
    expect(isValidWebhookSignature("from-env")).toBe(true);
    expect(isValidWebhookSignature("from-enx")).toBe(false);
  });
});

describe("payment gateway selection and simulator", () => {
  it("uses the simulator only when PAYMENTS_SIMULATED=true", () => {
    vi.stubEnv("PAYMENTS_SIMULATED", "true");
    expect(getGateway()).toBe(simulatedGateway);
    vi.stubEnv("PAYMENTS_SIMULATED", "false");
    expect(getGateway()).toBe(flutterwaveGateway);
  });

  it("builds a local checkout URL carrying the tx_ref and redirect URL", async () => {
    vi.stubEnv("APP_URL", "http://localhost:3000/");
    const { checkoutUrl } = await simulatedGateway.initializePayment({
      txRef: "AE-261113-ABC123-WXYZ",
      amountKobo: 150_000,
      customer: { email: "ada@example.com", name: "Ada" },
      redirectUrl: "http://localhost:3000/api/payments/flutterwave/callback",
      description: "Test",
    });
    const url = new URL(checkoutUrl);
    expect(url.origin + url.pathname).toBe("http://localhost:3000/checkout/simulate");
    expect(url.searchParams.get("tx_ref")).toBe("AE-261113-ABC123-WXYZ");
    expect(url.searchParams.get("redirect_url")).toBe("http://localhost:3000/api/payments/flutterwave/callback");
  });

  it("rejects transaction ids that are not simulator ids", async () => {
    await expect(simulatedGateway.verifyTransaction("123456")).rejects.toMatchObject({ code: "GATEWAY_ERROR" });
  });

  it("resolves 10-digit accounts at known banks only", async () => {
    await expect(simulatedGateway.resolveAccount("0123456789", "058")).resolves.toEqual({
      accountName: "TEST ACCOUNT 6789",
    });
    await expect(simulatedGateway.resolveAccount("012345678", "058")).rejects.toThrow("Account number must be 10 digits");
    await expect(simulatedGateway.resolveAccount("0123456789", "000")).rejects.toThrow("Unknown bank");
  });

  it("simulates successful transfers whose id maps back to the payout reference", async () => {
    const transfer = await simulatedGateway.createTransfer({
      reference: "PO-261113-ABCDEFGH",
      amountKobo: 500_000,
      bankCode: "058",
      accountNumber: "0123456789",
      narration: "test",
    });
    expect(transfer).toMatchObject({ id: "sim_trf_PO-261113-ABCDEFGH", status: "SUCCESSFUL" });
    await expect(simulatedGateway.fetchTransfer(transfer.id)).resolves.toMatchObject({
      reference: "PO-261113-ABCDEFGH",
      status: "SUCCESSFUL",
    });
  });
});
