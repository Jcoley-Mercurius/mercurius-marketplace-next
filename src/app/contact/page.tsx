import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { ContactCenter } from "@/components/help-center/ContactCenter";

// TRACE-218 (provisional): Help Center & Contact 2.0, Concept C+. Same public route, same
// default metadata, same POST /api/contact-submissions contract.
export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <ContactCenter />
      <Footer />
    </div>
  );
}
