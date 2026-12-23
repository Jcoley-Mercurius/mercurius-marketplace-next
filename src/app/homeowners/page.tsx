"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BenefitsStrip } from "@/components/homeowners/BenefitsStrip";
import { HomeownersHeroSection } from "@/components/homeowners/HeroSection";
import { TestimonialSpotlight } from "@/components/homeowners/TestimonialSpotlight";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";

const steps = [
  { title: "Browse and join", desc: "See local services now, then join early access with your ZIP code. It’s free." },
  { title: "Get invited to book", desc: "We open by area and service, and email you if yours is selected." },
  { title: "Request, approve, confirm", desc: "You see the price before work starts, and confirm when the job is done." },
];

export default function HomeownersPage() {
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <HomeownersHeroSection />
        <BenefitsStrip />
        <TestimonialSpotlight />

        {/* TRACE-200: a short introduction; /how-it-works holds the full walkthrough. */}
        <section aria-labelledby="getting-started-title" className="section-sm bg-background">
          <div className="container-wide grid gap-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-20">
            <div>
              <h2 id="getting-started-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Getting started</h2>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">Booking opens by invitation. Here’s the short version.</p>
              <Link href="/how-it-works" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-6 h-12 w-full border-2 border-commitment px-7 text-base text-commitment hover:text-commitment sm:w-auto")}>
                See the full walkthrough<ArrowRight aria-hidden="true" />
              </Link>
            </div>
            <ol className="divide-y divide-border">
              {steps.map((item, index) => (
                <li key={item.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 py-5 first:pt-0 last:pb-0">
                  <span aria-hidden="true" className="text-3xl font-bold leading-none text-commitment tabular-nums">{index + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-1 leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          onMouseMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setMousePos({ x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 });
          }}
          className="bg-cta-section section-sm relative overflow-hidden text-primary-foreground"
        >
          <div className="pointer-events-none absolute inset-0 transition-opacity duration-300" style={{ background: `radial-gradient(600px circle at ${mousePos.x}% ${mousePos.y}%, hsl(150 35% 45% / 0.18) 0%, transparent 60%)` }} />
          <div className="container-wide relative text-center">
            <span className="mb-4 inline-block rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-white/90">Opening by invitation</span>
            <h2 className="mb-4 text-3xl font-bold text-primary-foreground md:text-4xl">Ready to Simplify Your Home Maintenance?</h2>
            <p className="mx-auto mb-8 max-w-xl text-lg text-primary-foreground/80">Built for homeowners across Fort Myers &amp; Cape Coral who want less service coordination and more of their weekends back.</p>
            <div className="flex flex-col justify-center gap-4 sm:flex-row">
              <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ size: "lg" }), "h-11 bg-accent px-8 text-accent-foreground hover:bg-accent-hover")}>{EARLY_ACCESS_CTA} <ArrowRight className="ml-2 h-5 w-5" /></Link>
              <Link href="/services" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-11 border-primary-foreground/30 bg-primary-foreground/10 px-8 text-primary-foreground transition-all duration-200 hover:bg-primary-foreground/20 hover:text-primary-foreground")}>Browse Services</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
