import "server-only";
import type { Tool } from "../protocol";
import { catalogTools } from "./catalog";
import { storeTools } from "./store";
import { salesTools } from "./sales";
import { labTools } from "./lab";

export const TOOLS: Tool[] = [...storeTools, ...catalogTools, ...salesTools, ...labTools];
