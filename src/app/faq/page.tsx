import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { HelpCenter } from "@/components/help-center/HelpCenter";
import { SUPPORT_FONT, SUPPORT_FRAME, SupportSubnav } from "@/components/help-center/SupportSubnav";
import { cn } from "@/lib/utils";

// TRACE-217 (provisional): Help Center & Contact 2.0, Concept C+. Same public route, same
// default metadata; the page is now rendered on the server with every answer in its HTML.
export default function FAQPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <SupportSubnav active="help" />
      <main id="main-content" tabIndex={-1} className={cn("flex-1", SUPPORT_FONT)}>
        <div className={SUPPORT_FRAME}>
          <HelpCenter />
        </div>
      </main>
      <Footer />
    </div>
  );
}
