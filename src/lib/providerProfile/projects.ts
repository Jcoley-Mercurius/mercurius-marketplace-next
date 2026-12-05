/**
 * PROTOTYPE (TRACE-156, review gallery only): service-specific project presentation.
 *
 * Groups what a provider has already saved. Nothing is inferred: a photo belongs to a service only
 * through its saved assignment, a project exists only as a saved before/after pair with its saved
 * title, and the only descriptive text is the provider's own captions.
 */
import { mediaForService, type ProfileMedia } from "@/lib/providerProfile/model";

export type ServiceProject = {
  id: string;
  title: string;
  /** Either side can be absent: its photo may be assigned to another service only. */
  before: ProfileMedia | null;
  after: ProfileMedia | null;
  /** The provider's captions for the photos shown, before first, without repeats. */
  scope: string[];
};

export type ServiceProjectView = {
  projects: ServiceProject[];
  /** Photos shown on their own: not part of a titled pair. */
  photos: ProfileMedia[];
  /** True when nothing is assigned to the service and the provider's unassigned photos stand in. */
  general: boolean;
};

export function serviceProjects(media: readonly ProfileMedia[], serviceId: string): ServiceProjectView {
  const { items, general } = mediaForService(media, serviceId);
  const projects: ServiceProject[] = [];
  const photos: ProfileMedia[] = [];
  for (const item of items) {
    const title = item.project_title?.trim();
    if (!item.pair_id || !item.pair_role || !title) { photos.push(item); continue; }
    let project = projects.find((candidate) => candidate.id === item.pair_id);
    if (!project) projects.push(project = { id: item.pair_id, title, before: null, after: null, scope: [] });
    // A second photo claiming the same side is shown on its own rather than replacing the first.
    if (project[item.pair_role]) { photos.push(item); continue; }
    project[item.pair_role] = item;
  }
  for (const project of projects) {
    project.scope = [...new Set([project.before, project.after].map((photo) => photo?.caption?.trim()).filter((text): text is string => !!text))];
  }
  return { projects, photos, general };
}
