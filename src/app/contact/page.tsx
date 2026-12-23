import type { Metadata } from "next";
import { ContactScene } from "@/components/contact/ContactScene";
import { CopyEmail, FootBase, NextPage } from "@/components/Footer";
import { PageStart } from "@/components/PageStart";
import { Arrow, PillText, Split } from "@/components/Text";
import { profile, SITE } from "@/content/profile";
import { resumeHref } from "@/content/resume";

export const metadata: Metadata = {
  title: "Contact",
  description: "Udeet Kumar Sharma is available for product design opportunities, internships and creative collaborations.",
  alternates: { canonical: "/contact" },
};

const links = [...profile.links, { label: "Portfolio", href: SITE }];

export default function Contact() {
  return (
    <>
      <PageStart />
      <ContactScene />
      <main id="main" className="contact">
        <section className="hello on-dark" data-tone="dark" aria-label="Contact">
          <div className="hello__pin">
            <div className="end__in">
              <Split as="h1" fx="none" letters className="l end__title hello__title" lines={["Let's make", "something", "useful."]} />
              <div className="end__more" data-hello>
                <p>Available for product design opportunities, internships and creative collaborations.</p>
                <a href={`mailto:${profile.email}`} className="pill pill--fill">
                  <PillText>Email me</PillText>
                </a>
              </div>
            </div>
          </div>
        </section>
        <section className="reach" data-tone="light" aria-label="Ways to reach me">
          <div className="reach__mail">
            <p className="label">Email is best</p>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <CopyEmail className="pill pill--dark reach__copy">Copy email</CopyEmail>
          </div>
          <ul>
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noreferrer">
                  <span>{l.label}</span>
                  <Arrow dir="out" />
                </a>
              </li>
            ))}
            {resumeHref && (
              <li>
                <a href={resumeHref} download>
                  <span>Résumé</span>
                  <Arrow dir="down" />
                </a>
              </li>
            )}
          </ul>
          <FootBase />
        </section>
      </main>
      <NextPage href="/" name="Home" kicker={"Keep scrolling\nto start again"} />
    </>
  );
}
