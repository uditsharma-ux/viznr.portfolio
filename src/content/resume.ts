import { existsSync } from "node:fs";
import { join } from "node:path";
import { profile } from "./profile";

/** Resolved at build time, so a missing file can never become a broken button. */
export const resumeHref = existsSync(join(process.cwd(), "public", profile.resumeFile)) ? `/${profile.resumeFile}` : null;
