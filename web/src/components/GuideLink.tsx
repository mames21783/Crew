"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { unlockAloud } from "@/lib/aloud";

/** Opens a screen with the spoken pointers. iPhones only let the next screen talk if this tap made a sound first. */
export function GuideLink({ serverVoice, ...link }: ComponentProps<typeof Link> & { serverVoice: boolean }) {
  return <Link {...link} onClick={() => unlockAloud(serverVoice)} />;
}
