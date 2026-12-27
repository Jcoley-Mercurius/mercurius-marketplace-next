// TRACE-216: the vendor application's client rules, checked against the route's own limits.
import { describe, expect, it } from "vitest";
import {
  INITIAL_FORM, LIMITS, buildApplicationPayload, documentDescriptors, firstInvalidStep, groupServices, isDirty,
  parseYearsExperience, partitionNewDocuments, serviceEntryCount, staleServiceIds, validateStep,
  type ApplicationState, type Catalog,
} from "@/lib/vendorApplication/form";
import { MAX_VENDOR_DOCUMENT_SIZE, MAX_VENDOR_DOCUMENT_COUNT } from "@/lib/vendorApplicationDocuments";
import { MAX_OTHER_SERVICE_LENGTH, otherServiceEntry } from "@/lib/vendorApplicationServices";

const catalog: Catalog = {
  categories: [{ id: "cleaning", name: "Cleaning" }, { id: "lawn", name: "Lawn & Landscape" }, { id: "empty", name: "Empty" }],
  services: [
    { id: "pressure-washing", name: "Pressure Washing", category_id: "cleaning" },
    { id: "lawn-mowing", name: "Lawn Care", category_id: "lawn" },
    { id: "tree-trimming", name: "Tree Trimming", category_id: "lawn" },
  ],
};

function complete(overrides: Partial<ApplicationState> = {}): ApplicationState {
  return {
    form: {
      ...INITIAL_FORM,
      businessName: "  Synthetic Lawn Test LLC ", primaryCategory: "Lawn & Landscape", teamSize: "Just me", yearsExperience: "3",
      firstName: " Synthetic ", lastName: "Vendor", email: " Synthetic.Vendor@Example.TEST ", phone: "239-555-0100",
      address: "1 Synthetic Way, Fort Myers, FL 33901", licenseNumber: " SYN-1 ",
    },
    areas: ["Cape Coral", "Estero"], services: ["lawn-mowing"], otherSelected: false, credentials: [], catalog,
    ...overrides,
  };
}
const withForm = (form: Partial<ApplicationState["form"]>, rest: Partial<ApplicationState> = {}) =>
  complete({ ...rest, form: { ...complete().form, ...form } });

describe("years in business", () => {
  it("accepts whole years from 0 to 100", () => {
    expect(parseYearsExperience("0")).toBe(0);
    expect(parseYearsExperience(" 12 ")).toBe(12);
    expect(parseYearsExperience("100")).toBe(100);
  });
  it.each(["", " ", "1.5", "-1", "1e2", "101", "abc", "3 years", "1,000", "+4"])("refuses %j instead of coercing it", (value) => {
    expect(parseYearsExperience(value)).toBeNull();
  });
  it("tells a blank value apart from an invalid one", () => {
    expect(validateStep(1, withForm({ yearsExperience: "" })).years).toMatch(/Enter your years in business/);
    expect(validateStep(1, withForm({ yearsExperience: "2.5" })).years).toMatch(/whole years from 0 to 100/);
    expect(validateStep(1, withForm({ yearsExperience: "0" })).years).toBeUndefined();
  });
});

describe("step validation", () => {
  it("passes a complete application", () => {
    expect(firstInvalidStep(complete())).toBeNull();
  });
  it("lists each missing required field by its element id, in field order", () => {
    const empty = complete({ form: INITIAL_FORM, areas: [], services: [] });
    expect(Object.keys(validateStep(1, empty))).toEqual(["businessName", "primaryCategory", "teamSize", "years"]);
    expect(Object.keys(validateStep(2, empty))).toEqual(["firstName", "lastName", "email", "phone", "address"]);
    expect(Object.keys(validateStep(3, empty))).toEqual(["service-areas", "service-search"]);
    expect(Object.keys(validateStep(4, empty))).toEqual(["licenseNumber"]);
    expect(firstInvalidStep(empty)).toBe(1);
  });
  it("refuses a category the current catalog does not list, but not while the catalog is unread", () => {
    expect(validateStep(1, withForm({ primaryCategory: "Retired" })).primaryCategory).toMatch(/no longer listed/);
    expect(validateStep(1, withForm({ primaryCategory: "Retired" }, { catalog: null })).primaryCategory).toBeUndefined();
  });
  it("checks the email shape and the server length limits", () => {
    expect(validateStep(2, withForm({ email: "not-an-email" })).email).toBe("Enter a valid email address.");
    expect(validateStep(2, withForm({ phone: "1".repeat(LIMITS.phone + 1) })).phone).toMatch(/50 characters/);
    expect(validateStep(1, withForm({ businessName: "a".repeat(LIMITS.businessName + 1) })).businessName).toMatch(/160 characters/);
    expect(validateStep(4, withForm({ insurancePolicyNumber: "a".repeat(LIMITS.insurancePolicyNumber + 1) })).insuranceNumber).toBeDefined();
    expect(validateStep(4, withForm({ insurancePolicyNumber: "" }))).toEqual({});
  });
  it("needs a Lee County area", () => {
    expect(validateStep(3, complete({ areas: ["Naples"] }))["service-areas"]).toBeDefined();
  });
  it("needs a listed service even when Other is described", () => {
    const state = withForm({ otherServices: "Dock repair" }, { services: [], otherSelected: true });
    expect(validateStep(3, state)["service-search"]).toMatch(/does not replace/);
  });
  it("needs a description when Other is ticked and caps its length", () => {
    expect(validateStep(3, complete({ otherSelected: true })).otherServices).toMatch(/Describe the additional service/);
    expect(validateStep(3, withForm({ otherServices: "a".repeat(MAX_OTHER_SERVICE_LENGTH + 1) }, { otherSelected: true })).otherServices).toMatch(/characters or fewer/);
    expect(validateStep(3, withForm({ otherServices: "Dock repair" }, { otherSelected: true }))).toEqual({});
  });
  it("counts Other as one of the 50 service entries", () => {
    const fifty = Array.from({ length: 50 }, (_, index) => `service-${index}`);
    const wide: Catalog = { categories: [{ id: "c", name: "Lawn & Landscape" }], services: fifty.map((id) => ({ id, name: id, category_id: "c" })) };
    expect(serviceEntryCount(fifty, true)).toBe(51);
    expect(validateStep(3, complete({ services: fifty, catalog: wide }))).toEqual({});
    expect(validateStep(3, withForm({ otherServices: "Dock repair" }, { services: fifty, otherSelected: true, catalog: wide }))["selected-services"]).toMatch(/no more than 50/);
  });
  it("blocks a selection the catalog no longer lists until it is removed", () => {
    const state = complete({ services: ["lawn-mowing", "retired-service"] });
    expect(staleServiceIds(state.services, catalog)).toEqual(["retired-service"]);
    expect(staleServiceIds(state.services, null)).toEqual([]);
    expect(validateStep(3, state)["selected-services"]).toMatch(/no longer listed/);
  });
});

describe("request payload", () => {
  it("keeps the route's property names and normalization", () => {
    const state = withForm({ otherServices: "  Dock repair ", website: " ", additionalNotes: "", yearsExperience: "0" },
      { otherSelected: true, credentials: ["licensed"], services: ["lawn-mowing", "lawn-mowing", "tree-trimming"] });
    expect(buildApplicationPayload(state)).toEqual({
      business_name: "Synthetic Lawn Test LLC", first_name: "Synthetic", last_name: "Vendor",
      email: "synthetic.vendor@example.test", phone: "239-555-0100", address: "1 Synthetic Way, Fort Myers, FL 33901",
      years_experience: 0, services: ["lawn-mowing", "tree-trimming", otherServiceEntry("Dock repair")],
      service_areas: "Cape Coral, Estero", availability: null, primary_category: "Lawn & Landscape", team_size: "Just me",
      business_description: null, website: null, preferred_contact: "either", credentials: ["licensed"],
      other_certification: null, additional_notes: null, license_number: "SYN-1", insurance_policy_number: null,
    });
  });
  it("leaves the Other text out unless the box is ticked", () => {
    expect(buildApplicationPayload(withForm({ otherServices: "Dock repair" })).services).toEqual(["lawn-mowing"]);
  });
  it("describes documents without their contents", () => {
    const file = new File(["x"], "license.pdf", { type: "application/pdf" });
    expect(documentDescriptors([{ id: "a", file, kind: "license" }])).toEqual([{ clientId: "a", kind: "license", name: "license.pdf", size: 1, type: "application/pdf" }]);
  });
});

describe("document selection", () => {
  const pdf = (name: string, size = 1_000) => ({ name, size, type: "application/pdf" });
  it("accepts valid files and refuses bad ones with a reason, one by one", () => {
    const { accepted, rejected } = partitionNewDocuments([
      pdf("ok.pdf"), pdf("empty.pdf", 0), pdf("huge.pdf", MAX_VENDOR_DOCUMENT_SIZE + 1),
      { name: "notes.txt", size: 10, type: "text/plain" }, pdf(`${"n".repeat(LIMITS.documentName)}.pdf`),
    ], 0);
    expect(accepted.map((file) => file.name)).toEqual(["ok.pdf"]);
    expect(rejected.map((file) => file.name)).toEqual(["empty.pdf", "huge.pdf", "notes.txt", `${"n".repeat(LIMITS.documentName)}.pdf`]);
    expect(rejected.every((file) => file.reason.length > 0)).toBe(true);
  });
  it("stops at the document cap without dropping what fits", () => {
    const { accepted, rejected } = partitionNewDocuments([pdf("a.pdf"), pdf("b.pdf"), pdf("c.pdf")], MAX_VENDOR_DOCUMENT_COUNT - 2);
    expect(accepted).toHaveLength(2);
    expect(rejected).toEqual([{ name: "c.pdf", reason: expect.stringMatching(/up to 12 documents/) }]);
  });
});

describe("service groups", () => {
  const base = { primaryCategory: "Lawn & Landscape", search: "", selectedOnly: false, selected: ["tree-trimming"] };
  it("puts the primary category first and drops empty categories", () => {
    const groups = groupServices(catalog, base);
    expect(groups.map((group) => group.category.name)).toEqual(["Lawn & Landscape", "Cleaning"]);
    expect(groups[0]).toMatchObject({ total: 2, selectedCount: 1 });
  });
  it("searches service and category names without case, keeping the counts", () => {
    expect(groupServices(catalog, { ...base, search: "PRESSURE" }).flatMap((group) => group.services.map((service) => service.id))).toEqual(["pressure-washing"]);
    expect(groupServices(catalog, { ...base, search: "lawn &" })[0].services).toHaveLength(2);
    expect(groupServices(catalog, { ...base, search: "zzz" }).every((group) => group.services.length === 0)).toBe(true);
    expect(groupServices(catalog, { ...base, search: "zzz" })[0].selectedCount).toBe(1);
  });
  it("can list only the selection", () => {
    expect(groupServices(catalog, { ...base, selectedOnly: true }).flatMap((group) => group.services.map((service) => service.id))).toEqual(["tree-trimming"]);
  });
});

describe("unsaved changes", () => {
  it("is clean until something is entered or chosen", () => {
    const clean = complete({ form: INITIAL_FORM, areas: [], services: [] });
    expect(isDirty(clean, 0)).toBe(false);
    expect(isDirty(clean, 1)).toBe(true);
    expect(isDirty({ ...clean, areas: ["Estero"] }, 0)).toBe(true);
    expect(isDirty({ ...clean, form: { ...INITIAL_FORM, phone: "2" } }, 0)).toBe(true);
  });
});
