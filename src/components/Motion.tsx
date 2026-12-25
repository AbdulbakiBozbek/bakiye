"use client";

import { Engine } from "@/engine/next";
import { startIdle } from "@/engine/idle";

function setupMotion() {
  startIdle();
}

export function Motion() {
  return <Engine setup={setupMotion} />;
}
