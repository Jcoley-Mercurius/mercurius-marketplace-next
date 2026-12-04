import { describe, expect, it } from "vitest";
import { PROJECT_PROTOTYPE_MEDIA } from "@/components/mds/profiles/projectFixtures";
import type { ProfileMedia } from "@/lib/providerProfile/model";
import { serviceProjects } from "@/lib/providerProfile/projects";

const photo = (id: string, extra: Partial<ProfileMedia> = {}): ProfileMedia => ({ id, image_url: `/synthetic/${id}.jpg`, caption: null, sort_order: 0, service_ids: [], ...extra });
const pair = (id: string, role: "before" | "after", title: string, companion: string) => ({ pair_id: id, pair_role: role, project_title: title, companion_id: companion });

describe("service project presentation (prototype)", () => {
  it("groups a saved before/after pair under its saved title, with the provider's captions as the only description", () => {
    const view = serviceProjects([
      photo("a", { sort_order: 1, service_ids: ["s"], caption: "After text", ...pair("p", "after", "Saved title", "b") }),
      photo("b", { sort_order: 0, service_ids: ["s"], caption: "Before text", ...pair("p", "before", "Saved title", "a") }),
      photo("c", { sort_order: 2, service_ids: ["s"], caption: "Single" }),
    ], "s");
    expect(view.general).toBe(false);
    expect(view.projects).toHaveLength(1);
    expect(view.projects[0]).toMatchObject({ id: "p", title: "Saved title", scope: ["Before text", "After text"] });
    expect(view.projects[0].before?.id).toBe("b");
    expect(view.projects[0].after?.id).toBe("a");
    expect(view.photos.map((item) => item.id)).toEqual(["c"]);
  });

  it("never borrows the other half of a pair from another service, and invents no description", () => {
    const view = serviceProjects([
      photo("before", { service_ids: ["other"], caption: "Other service text", ...pair("p", "before", "Title", "after") }),
      photo("after", { sort_order: 1, service_ids: ["s"], ...pair("p", "after", "Title", "before") }),
    ], "s");
    expect(view.projects).toHaveLength(1);
    expect(view.projects[0].before).toBeNull();
    expect(view.projects[0].after?.id).toBe("after");
    expect(view.projects[0].scope).toEqual([]);
  });

  it("does not make a project from an untitled pair or a single photo, and repeats no caption", () => {
    const view = serviceProjects([
      photo("x", { service_ids: ["s"], pair_id: "p", pair_role: "before", project_title: "  " }),
      photo("y", { sort_order: 1, service_ids: ["s"], caption: "Same", ...pair("q", "before", "Q", "z") }),
      photo("z", { sort_order: 2, service_ids: ["s"], caption: "Same", ...pair("q", "after", "Q", "y") }),
    ], "s");
    expect(view.projects.map((project) => project.id)).toEqual(["q"]);
    expect(view.projects[0].scope).toEqual(["Same"]);
    expect(view.photos.map((item) => item.id)).toEqual(["x"]);
  });

  it("falls back to unassigned photos, flagged general, when nothing is assigned to the service", () => {
    const view = serviceProjects([photo("g"), photo("o", { sort_order: 1, service_ids: ["other"] })], "s");
    expect(view).toMatchObject({ general: true, projects: [] });
    expect(view.photos.map((item) => item.id)).toEqual(["g"]);
  });

  it("the synthetic gallery yields the complete, partial and sparse cases, and says it is synthetic", () => {
    const complete = serviceProjects(PROJECT_PROTOTYPE_MEDIA, "pressure-washing");
    expect([complete.general, complete.projects.length, complete.projects[0].scope.length, complete.photos.length]).toEqual([false, 1, 2, 1]);
    const partial = serviceProjects(PROJECT_PROTOTYPE_MEDIA, "window-cleaning");
    expect(partial.projects.map((project) => [project.id, !!project.before, !!project.after, project.scope.length])).toEqual([["wc-screens", true, true, 0], ["wc-front", false, true, 1]]);
    expect(partial.photos.map((item) => item.id)).toEqual(["wc-5"]);
    const sparse = serviceProjects(PROJECT_PROTOTYPE_MEDIA, "gutter-cleaning");
    expect([sparse.general, sparse.projects.length, sparse.photos.map((item) => item.id)]).toEqual([true, 0, ["gen-1", "gen-2"]]);
    for (const item of PROJECT_PROTOTYPE_MEDIA) {
      expect(item.image_url.startsWith("data:image/svg+xml")).toBe(true);
      if (item.caption) expect(item.caption).toMatch(/^Synthetic caption: /);
      if (item.project_title) expect(item.project_title).toMatch(/^Synthetic project: /);
    }
  });
});
