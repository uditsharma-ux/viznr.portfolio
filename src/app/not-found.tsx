import type { Metadata } from "next";
import { Go } from "@/components/Go";
import { PageStart } from "@/components/PageStart";
import { PillText, Split } from "@/components/Text";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <PageStart />
      <main id="main" className="lost">
        <Split as="h1" className="xl" lines={["Nothing", "lives here."]} letters fx="letters" enter />
        <p className="copy">The address may have changed. The work is still where you&apos;d expect it.</p>
        <div className="lost__go">
          <Go href="/projects" className="pill pill--fill">
            <PillText>See all projects</PillText>
          </Go>
          <Go href="/" className="pill pill--fill">
            <PillText>Go home</PillText>
          </Go>
        </div>
      </main>
    </>
  );
}
