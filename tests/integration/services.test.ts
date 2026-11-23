/**
 * Services: a customer requests a provider's service, the provider quotes, the
 * customer accepts, the provider completes it and the customer reviews it.
 * Also covers who may see and change a request, and the area and duplicate rules.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError, ForbiddenError } from "@/lib/errors";
import { createService, listPublicServices, setServicePaused, suspendService } from "@/server/services/service-listing.service";
import {
  acceptQuote,
  closeServiceRequest,
  completeServiceRequest,
  createServiceRequest,
  getCustomerServiceRequest,
  getVendorServiceRequest,
  postServiceMessage,
  reviewServiceRequest,
  sendQuote,
} from "@/server/services/service-request.service";
import { createAdmin, createCustomer, createVendor, resetDb, setSettings } from "./helpers";

beforeEach(async () => {
  await resetDb();
  await setSettings();
});

async function setup() {
  const provider = await createVendor({ storeName: "Brightline Electrical" });
  const service = await createService(provider.vendor.id, {
    title: "House rewiring",
    category: "electrical-installation",
    summary: "Full rewiring with a new distribution board.",
    description: "Site visit, wiring plan, cabling, distribution board and a test certificate at the end.",
    priceType: "FROM",
    price: 35_000_000,
    priceUnit: "per flat",
    duration: "4 to 7 days",
    areas: ["Lagos", "Ogun"],
  });
  const customer = await createCustomer({ name: "Chioma Okafor" });
  const providerActor = { party: "provider" as const, userId: provider.user.id, vendorId: provider.vendor.id };
  const customerActor = { party: "customer" as const, userId: customer.id };
  const request = (overrides: Partial<Parameters<typeof createServiceRequest>[1]> = {}) =>
    createServiceRequest(customer, {
      serviceId: service.id,
      details: "Rewire a 3-bedroom flat; the main breaker keeps tripping.",
      address: "15 Admiralty Way",
      city: "Lekki",
      state: "Lagos",
      contactPhone: "08021112233",
      ...overrides,
    });
  return { provider, service, customer, providerActor, customerActor, request };
}

describe("service request workflow", () => {
  it("runs from request to review and notifies the other side at each step", async () => {
    const { provider, service, customer, providerActor, customerActor, request } = await setup();

    const created = await request();
    expect(created.status).toBe("REQUESTED");
    expect(created.reference).toMatch(/^SR-\d{6}-[A-Z0-9]{4}$/);
    expect(await db.notification.count({ where: { userId: provider.user.id, type: "service.requested" } })).toBe(1);

    await postServiceMessage(providerActor, created.id, "Is the flat occupied?");
    await sendQuote(providerActor, { requestId: created.id, amount: 42_000_000, note: "Labour for the whole flat, 5 days." });
    let detail = await getCustomerServiceRequest(customer.id, created.id);
    expect(detail?.status).toBe("QUOTED");
    expect(detail?.quoteKobo).toBe(42_000_000);
    // The question plus the quote itself appear in the thread.
    expect(detail?.messages.map((m) => m.body)).toEqual(["Is the flat occupied?", expect.stringContaining("Quote: ₦420,000")]);
    expect(await db.notification.count({ where: { userId: customer.id, type: "service.quoted" } })).toBe(1);

    await acceptQuote(customerActor, created.id);
    await completeServiceRequest(providerActor, created.id);
    await reviewServiceRequest(customer.id, { requestId: created.id, rating: 4, comment: "Neat work, arrived a little late." });

    detail = await getCustomerServiceRequest(customer.id, created.id);
    expect(detail?.status).toBe("COMPLETED");
    expect(detail?.acceptedAt).not.toBeNull();
    expect(detail?.completedAt).not.toBeNull();
    const updated = await db.service.findUniqueOrThrow({ where: { id: service.id } });
    expect(updated).toMatchObject({ jobsCompleted: 1, ratingAvg: 4, ratingCount: 1 });
  });

  it("enforces the order of steps and who may take them", async () => {
    const { providerActor, customerActor, request } = await setup();
    const created = await request();

    await expect(acceptQuote(customerActor, created.id)).rejects.toThrow(AppError); // nothing to accept yet
    await expect(completeServiceRequest(providerActor, created.id)).rejects.toThrow(AppError);
    await expect(reviewServiceRequest(customerActor.userId, { requestId: created.id, rating: 5, comment: "Too early to say" })).rejects.toThrow(
      "once it is completed",
    );

    const other = await createVendor();
    const otherActor = { party: "provider" as const, userId: other.user.id, vendorId: other.vendor.id };
    await expect(sendQuote(otherActor, { requestId: created.id, amount: 100_000, note: "Cheaper!" })).rejects.toThrow(ForbiddenError);
    expect(await getVendorServiceRequest(other.vendor.id, created.id)).toBeNull();

    const stranger = await createCustomer();
    await expect(acceptQuote({ party: "customer", userId: stranger.id }, created.id)).rejects.toThrow(ForbiddenError);
    expect(await getCustomerServiceRequest(stranger.id, created.id)).toBeNull();
    await expect(postServiceMessage({ party: "customer", userId: stranger.id }, created.id, "hello")).rejects.toThrow(ForbiddenError);

    // Provider withdraws before booking: the request is declined and closed for messages.
    await closeServiceRequest(providerActor, created.id, "Fully booked this month");
    const declined = await db.serviceRequest.findUniqueOrThrow({ where: { id: created.id } });
    expect(declined).toMatchObject({ status: "DECLINED", closedBy: "provider", closeReason: "Fully booked this month" });
    await expect(postServiceMessage(customerActor, created.id, "Are you sure?")).rejects.toThrow("closed");
  });

  it("refuses requests outside the provider's states, duplicates and the provider's own service", async () => {
    const { provider, request } = await setup();
    await expect(request({ state: "Kano", city: "Kano" })).rejects.toThrow("doesn't work in Kano");
    await request();
    await expect(request()).rejects.toThrow("already have an open request");
    await expect(
      createServiceRequest(provider.user, {
        serviceId: (await db.service.findFirstOrThrow()).id,
        details: "Testing my own listing to see what customers see.",
        address: "1 Test Street",
        city: "Ikeja",
        state: "Lagos",
        contactPhone: "08031234567",
      }),
    ).rejects.toThrow("your own service");
  });

  it("allows a new request once the previous one is closed", async () => {
    const { customerActor, request } = await setup();
    const first = await request();
    await closeServiceRequest(customerActor, first.id, "Found someone closer");
    const second = await request();
    expect(second.status).toBe("REQUESTED");
  });
});

describe("service visibility", () => {
  it("hides paused, suspended and unapproved providers' services from customers", async () => {
    const { provider, service, request } = await setup();
    expect((await listPublicServices({})).total).toBe(1);

    await setServicePaused(provider.vendor.id, service.id, true);
    expect((await listPublicServices({})).total).toBe(0);
    await expect(request()).rejects.toThrow("not found");
    await setServicePaused(provider.vendor.id, service.id, false);

    const admin = await createAdmin();
    await suspendService(admin.id, service.id, "Misleading description");
    expect((await listPublicServices({})).total).toBe(0);
    await expect(setServicePaused(provider.vendor.id, service.id, false)).rejects.toThrow("suspended by Agatesedge");
    expect(await db.auditLog.count({ where: { action: "service.suspend", entityId: service.id } })).toBe(1);

    const pending = await createVendor({ status: "PENDING" });
    await createService(pending.vendor.id, {
      title: "Generator repairs",
      category: "generator-services",
      summary: "Servicing and repairs for small generators.",
      description: "Oil change, plugs, carburettor cleaning and repairs for petrol generators.",
      priceType: "QUOTE",
      areas: ["Lagos"],
    });
    expect((await listPublicServices({})).total).toBe(0);
  });

  it("filters by category, state and search text", async () => {
    const { provider } = await setup();
    await createService(provider.vendor.id, {
      title: "CCTV installation",
      category: "cctv-security",
      summary: "Cameras, recorder and phone viewing.",
      description: "Survey, installation of cameras and recorder, cabling and phone app set-up.",
      priceType: "FROM",
      price: 18_000_000,
      areas: ["FCT"],
    });
    expect((await listPublicServices({ category: "cctv-security" })).rows.map((s) => s.title)).toEqual(["CCTV installation"]);
    expect((await listPublicServices({ state: "Lagos" })).rows.map((s) => s.title)).toEqual(["House rewiring"]);
    expect((await listPublicServices({ q: "brightline" })).total).toBe(2);
  });
});
