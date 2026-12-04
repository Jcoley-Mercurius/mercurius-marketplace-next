"use client";
/* eslint-disable @next/next/no-img-element -- Gallery URLs are user-managed assets. */

import { useState } from "react";
import { ProfileServiceIllustration } from "@/components/provider-profile/ProfileServiceIllustration";
import type { ProfileMedia } from "@/lib/providerProfile/model";
import type { ServiceProject, ServiceProjectView } from "@/lib/providerProfile/projects";
import type { ServiceImage } from "@/lib/providerProfile/serviceImagery";

/**
 * PROTOTYPE (review gallery only). A selected service's work, grouped as the provider saved it:
 * titled before/after projects first, then the service's other photos. With nothing assigned to
 * the service it says so, shows the provider's general photos under that label, and keeps the
 * illustrative stock photo in its own panel below.
 */
export function ProfileProjectShowcase({ id, providerName, serviceName, view, illustration }: {
  id: string;
  providerName: string;
  serviceName: string;
  view: ServiceProjectView;
  /** The reviewed stock photo for this service, if one is mapped. Never mixed with provider work. */
  illustration: ServiceImage | null;
}) {
  const [failed, setFailed] = useState<readonly string[]>([]);
  const drop = (photoId: string) => setFailed((current) => current.includes(photoId) ? current : [...current, photoId]);
  const usable = (photo: ProfileMedia | null) => photo && !failed.includes(photo.id) ? photo : null;
  const projects = view.general ? [] : view.projects.map((project) => ({ ...project, before: usable(project.before), after: usable(project.after) })).filter((project) => project.before || project.after);
  const loose = (view.general ? [...view.projects.flatMap((project) => [project.before, project.after]), ...view.photos] : view.photos).flatMap((photo) => usable(photo) ?? []);
  const lower = serviceName.toLowerCase();
  const count = projects.length;

  return <section data-project-showcase={view.general ? "general" : "service"} aria-labelledby={`${id}-heading`} className="space-y-5">
    <div>
      <h3 id={`${id}-heading`} className="text-xl font-semibold text-foreground [overflow-wrap:anywhere]">{serviceName} work by {providerName}</h3>
      <p data-project-summary className="mt-1 text-sm text-muted-foreground">
        {view.general
          ? `No ${lower} photos have been added yet.`
          : [count ? `${count} project${count === 1 ? "" : "s"}` : null, loose.length ? `${loose.length} ${count ? "more " : ""}photo${loose.length === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ")}
      </p>
    </div>

    {projects.map((project) => <ProjectCard key={project.id} project={project} serviceName={serviceName} providerName={providerName} onFail={drop} />)}

    {loose.length > 0 && <div data-project-photos={view.general ? "general" : "service"} className="space-y-3">
      <h4 className="text-base font-semibold text-foreground">{view.general ? "General business photos" : count ? `More ${lower} photos` : `${serviceName} photos`}</h4>
      {view.general && <p data-media-general className="text-xs font-semibold uppercase tracking-wide text-muted-foreground [overflow-wrap:anywhere]">Not specific to {lower}</p>}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {loose.map((photo) => <li key={photo.id}>
          <figure className="overflow-hidden rounded-xl bg-card ring-1 ring-border">
            <Photo photo={photo} alt={photo.caption || `${providerName} work example`} onFail={drop} />
            {photo.caption && <figcaption className="px-4 py-3 text-sm text-foreground [overflow-wrap:anywhere]">{photo.caption}</figcaption>}
          </figure>
        </li>)}
      </ul>
    </div>}

    {view.general && illustration && <ProfileServiceIllustration image={illustration} providerName={providerName} />}
  </section>;
}

function ProjectCard({ project, serviceName, providerName, onFail }: {
  project: ServiceProject;
  serviceName: string;
  providerName: string;
  onFail: (id: string) => void;
}) {
  const sides = ([["Before", project.before], ["After", project.after]] as const).filter((side): side is readonly ["Before" | "After", ProfileMedia] => !!side[1]);
  // Only the captions of photos actually shown.
  const scope = project.scope.filter((text) => sides.some(([, photo]) => photo.caption?.trim() === text));
  const kind = sides.length === 2 ? "Before and after" : `${sides[0][0]} photo`;
  return <article data-project={project.id} className="overflow-hidden rounded-xl bg-card ring-1 ring-border-strong">
    <div className="px-4 pt-4 sm:px-6 sm:pt-5">
      <p data-project-context className="text-xs font-semibold uppercase tracking-wide text-muted-foreground [overflow-wrap:anywhere]">{serviceName} · {kind}</p>
      <h4 className="mt-1 text-lg font-semibold text-foreground [overflow-wrap:anywhere]">{project.title}</h4>
    </div>
    <div className={sides.length === 2 ? "mt-4 grid grid-cols-1 gap-px bg-border sm:grid-cols-2" : "mt-4"}>
      {sides.map(([label, photo]) => <figure key={photo.id} className="relative bg-card">
        <Photo photo={photo} alt={photo.caption || `${project.title}: ${label.toLowerCase()} photo by ${providerName}`} onFail={onFail} />
        <figcaption data-project-role className="absolute left-3 top-3 rounded-md bg-card px-2 py-1 text-xs font-semibold text-foreground ring-1 ring-border-strong">{label}</figcaption>
      </figure>)}
    </div>
    {scope.length > 0 && <div data-project-scope className="border-t border-border px-4 py-4 sm:px-6">
      <p className="text-sm font-semibold text-foreground">What was done, in the provider&apos;s words</p>
      <ul className="mt-1 space-y-1 text-sm text-foreground">
        {scope.map((text) => <li key={text} className="[overflow-wrap:anywhere]">{text}</li>)}
      </ul>
    </div>}
  </article>;
}

function Photo({ photo, alt, onFail }: { photo: ProfileMedia; alt: string; onFail: (id: string) => void }) {
  return <div className="relative aspect-[4/3] w-full bg-secondary">
    <img
      src={photo.image_url}
      alt={alt}
      loading="lazy"
      decoding="async"
      ref={(image) => { if (image?.complete && image.naturalWidth === 0) onFail(photo.id); }}
      onError={() => onFail(photo.id)}
      className="absolute inset-0 h-full w-full object-cover object-center"
    />
  </div>;
}
