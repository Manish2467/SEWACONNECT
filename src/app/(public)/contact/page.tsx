import type { Metadata } from "next";
import { Mail, MessageSquareWarning } from "lucide-react";
import { ContactForm } from "@/features/contact/components/contact-form";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Get in touch with the SewaConnect team.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <div className="container-page grid max-w-5xl gap-10 py-10 sm:py-16 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">Contact us</h1>
        <p className="mt-3 text-muted-foreground">
          Questions, feedback or partnership ideas? Send us a message and our team will reply by
          email.
        </p>
        <ul className="mt-8 space-y-5 text-sm">
          <li className="flex gap-3">
            <MessageSquareWarning
              className="mt-0.5 size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              <span className="font-medium">Problem with a booking?</span>
              <span className="block text-muted-foreground">
                Raise a complaint from your account so it&apos;s linked to the booking and handled
                faster.
              </span>
            </span>
          </li>
          <li className="flex gap-3">
            <Mail className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="font-medium">We never ask for passwords</span>
              <span className="block text-muted-foreground">
                SewaConnect staff will never ask for your password, card details or wallet PIN.
              </span>
            </span>
          </li>
        </ul>
      </div>
      <div className="relative rounded-2xl border bg-card p-5 sm:p-8">
        <ContactForm />
      </div>
    </div>
  );
}
