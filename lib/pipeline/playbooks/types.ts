import type { StoryFamily } from "@/lib/types";

export type NewsCanvasPlaybook = {
  id: StoryFamily;
  label: string;
  instructions: string;
  preferredModules: string[];
  risks: string[];
};
