import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { ContactCenter } from "@/components/help-center/ContactCenter";
import { SUPPORT_FONT } from "@/components/help-center/SupportSubnav";
import { cn } from "@/lib/utils";

// TRACE-217 (provisional): Help Center & Contact 2.0, Concept C+. Same public route, same
// default metadata, same POST /api/contact-submissions contract.
export default function ContactPage() {
  return (
    <div className={cn("flex min-h-screen flex-col bg-background", SUPPORT_FONT)}>
      <Header />
      <ContactCenter />
      <Footer />
    </div>
  );
}
