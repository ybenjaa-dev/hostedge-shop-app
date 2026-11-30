import "server-only";
import type { Tool } from "../protocol";
import { catalogTools } from "./catalog";
import { storeTools } from "./store";
import { salesTools } from "./sales";
import { labTools } from "./lab";
import { labResearchTools } from "./lab-research";
import { angleTools } from "./angles";

export const TOOLS: Tool[] = [...storeTools, ...catalogTools, ...salesTools, ...labTools, ...labResearchTools, ...angleTools];
