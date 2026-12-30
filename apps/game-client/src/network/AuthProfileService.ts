import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_CHARACTER_ID,
  normalizeCharacterId,
  type AccessoryId,
  type CharacterId,
  type OutfitId,
  type PlayerHistoryResponse,
  type PlayerPreferences,
  type SessionFeedbackSubmission,
} from "@ene/shared-types";
import { sanitizeDisplayName } from "@ene/utilities";

export interface SavedGuestProfile {
  playerId: string;
  displayName: string;
  characterId: CharacterId;
  outfitId: OutfitId;
  accessoryId: AccessoryId;
  preferences: PlayerPreferences;
  email: string | null;
  authMode: "supabase" | "local";
}

const PROFILE_KEY = "ene_local_profile_v1";

/**
 * Manages guest/anonymous authentication, saved avatar & audio preferences,
 * optional email account linking, career history, and privacy-safe feedback.
 * Gracefully falls back to localStorage when Supabase env vars are absent.
 */
export class AuthProfileService {
  private readonly supabase: SupabaseClient | null = null;
  private readonly authMode: "supabase" | "local";
  private readonly httpApiUrl: string;

  constructor(httpApiUrl: string) {
    this.httpApiUrl = httpApiUrl;
    const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    const hasCreds = Boolean(
      url && anonKey && !url.includes("your-project") && !anonKey.includes("your-supabase")
    );

    if (hasCreds) {
      this.supabase = createClient(url!, anonKey!);
      this.authMode = "supabase";
    } else {
      this.authMode = "local";
    }
  }

  getAuthMode(): "supabase" | "local" {
    return this.authMode;
  }

  loadLocalProfile(): SavedGuestProfile {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedGuestProfile>;
        if (parsed.playerId) {
          return {
            playerId: parsed.playerId,
            displayName: sanitizeDisplayName(parsed.displayName ?? "Friend"),
            characterId: normalizeCharacterId(parsed.characterId),
            outfitId: (parsed.outfitId as OutfitId) ?? "classic",
            accessoryId: (parsed.accessoryId as AccessoryId) ?? "none",
            preferences: {
              musicEnabled: parsed.preferences?.musicEnabled !== false,
              sfxEnabled: parsed.preferences?.sfxEnabled !== false,
              volume:
                typeof parsed.preferences?.volume === "number"
                  ? Math.max(0, Math.min(1, parsed.preferences.volume))
                  : 0.5,
            },
            email: parsed.email ?? null,
            authMode: this.authMode,
          };
        }
      }
    } catch {
      // Ignore storage access issues
    }

    const fallbackId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `ene_${Math.random().toString(36).slice(2)}`;
    const fresh: SavedGuestProfile = {
      playerId: fallbackId,
      displayName: "Friend",
      characterId: DEFAULT_CHARACTER_ID,
      outfitId: "classic",
      accessoryId: "none",
      preferences: { musicEnabled: true, sfxEnabled: true, volume: 0.5 },
      email: null,
      authMode: this.authMode,
    };
    this.saveLocalOnly(fresh);
    return fresh;
  }

  private saveLocalOnly(profile: SavedGuestProfile): void {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }

  /**
   * Ensures a persistent guest session exists (Supabase Anonymous Auth if
   * configured, otherwise stable localStorage guest ID).
   */
  async ensureGuestSession(): Promise<SavedGuestProfile> {
    const local = this.loadLocalProfile();
    if (!this.supabase) return local;

    try {
      const { data: existing } = await this.supabase.auth.getSession();
      let user = existing.session?.user ?? null;
      if (!user) {
        const { data: anon, error } = await this.supabase.auth.signInAnonymously();
        if (error) {
          console.warn("[ENE Auth] Anonymous sign-in skipped:", error.message);
          return local;
        }
        user = anon.user;
      }
      if (!user) return local;

      const { data: row } = await this.supabase
        .from("profiles")
        .select("username, avatar_id, outfit_id, hat_id, preferences")
        .eq("id", user.id)
        .maybeSingle();

      const merged: SavedGuestProfile = {
        playerId: user.id,
        displayName: sanitizeDisplayName(row?.username ?? local.displayName),
        characterId: (row?.avatar_id as CharacterId) ?? local.characterId,
        outfitId: (row?.outfit_id as OutfitId) ?? local.outfitId,
        accessoryId: (row?.hat_id as AccessoryId) ?? local.accessoryId,
        preferences: {
          musicEnabled: row?.preferences?.musicEnabled ?? local.preferences.musicEnabled,
          sfxEnabled: row?.preferences?.sfxEnabled ?? local.preferences.sfxEnabled,
          volume:
            typeof row?.preferences?.volume === "number"
              ? row.preferences.volume
              : local.preferences.volume,
        },
        email: user.email ?? null,
        authMode: "supabase",
      };
      this.saveLocalOnly(merged);
      return merged;
    } catch (err) {
      console.warn("[ENE Auth] Falling back to local guest profile:", err);
      return local;
    }
  }

  async saveProfile(profile: SavedGuestProfile): Promise<void> {
    this.saveLocalOnly(profile);
    if (!this.supabase) return;

    try {
      await this.supabase.from("profiles").upsert({
        id: profile.playerId,
        username: sanitizeDisplayName(profile.displayName),
        avatar_id: profile.characterId,
        outfit_id: profile.outfitId,
        hat_id: profile.accessoryId,
        preferences: profile.preferences,
      });
    } catch (err) {
      console.warn("[ENE Auth] Profile sync failed:", err);
    }
  }

  async linkEmailAccount(email: string): Promise<{ ok: boolean; message: string }> {
    const clean = email.trim();
    if (!clean || !clean.includes("@")) {
      return { ok: false, message: "Please enter a valid email address." };
    }
    if (!this.supabase) {
      return {
        ok: false,
        message: "Account linking activates once VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.",
      };
    }
    const { error } = await this.supabase.auth.updateUser({ email: clean });
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: "Check your email inbox to confirm linking your account!" };
  }

  async fetchHistory(playerId: string): Promise<PlayerHistoryResponse> {
    try {
      const r = await fetch(
        `${this.httpApiUrl}/api/players/${encodeURIComponent(playerId)}/history`
      );
      if (r.ok) {
        return (await r.json()) as PlayerHistoryResponse;
      }
    } catch {
      // Server offline fallback
    }
    return {
      mode: this.authMode,
      playerId,
      achievements: [],
      sessions: [],
    };
  }

  async submitFeedback(payload: SessionFeedbackSubmission): Promise<{ ok: boolean; message: string }> {
    try {
      const r = await fetch(`${this.httpApiUrl}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (r.ok) return { ok: true, message: "Thank you for helping make ENE even more fun!" };
      return { ok: false, message: "Could not save feedback right now." };
    } catch {
      return { ok: false, message: "Feedback needs the ENE server running — try again later!" };
    }
  }
}
