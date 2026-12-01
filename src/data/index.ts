import { ENV, isLive } from "../lib/env";
import { LocalRepository } from "./localRepo";
import type { Repository } from "./repository";
import { SupabaseRepository } from "./supabaseRepo";

export const repo: Repository = isLive ? new SupabaseRepository(ENV.supabaseUrl, ENV.supabaseAnonKey) : new LocalRepository();
