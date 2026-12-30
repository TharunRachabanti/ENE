import type { PlayerSnapshot } from "@ene/shared-types";
import { computeSpatialAudio } from "@ene/utilities";
import { audioManager } from "./AudioManager";

interface RemotePeerAudio {
  sessionId: string;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  source: MediaStreamAudioSourceNode | null;
  occlusionFilter: BiquadFilterNode;
  gain: GainNode;
  panner: StereoPannerNode;
  analyser: AnalyserNode;
  data: Uint8Array<ArrayBuffer>;
  speaking: boolean;
}

export interface VoiceSignalOutgoing {
  targetSessionId: string;
  signalType: "offer" | "answer" | "ice";
  payload: unknown;
}

export interface VoiceSignalIncoming {
  fromSessionId: string;
  signalType: "offer" | "answer" | "ice";
  payload: unknown;
}

export interface VoiceManagerCallbacks {
  sendJoin: () => void;
  sendLeave: () => void;
  sendMuteState: (muted: boolean) => void;
  sendSpeakingState: (speaking: boolean) => void;
  sendSignal: (msg: VoiceSignalOutgoing) => void;
  getPlayers: () => PlayerSnapshot[];
  getLocalSessionId: () => string;
  getMutedBlockList: () => Set<string>;
  isFinaleOverrideActive: () => boolean;
  onStatusChange?: () => void;
}

function loadIceServers(): RTCIceServer[] {
  const raw = import.meta.env.VITE_ICE_SERVERS_JSON as string | undefined;
  if (raw && raw.trim().length > 2) {
    try {
      const parsed = JSON.parse(raw) as RTCIceServer[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      console.warn("[ENE Voice] Invalid VITE_ICE_SERVERS_JSON — falling back to public STUN.");
    }
  }
  return [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
}

/**
 * Low-latency WebRTC audio-only mesh with real-time room-aware spatial mixing,
 * stereo panning, privacy isolation between rooms, Intercom/Finale override,
 * Safety mute/block integration, and automatic BGM ducking.
 */
export class VoiceManager {
  private audioCtx: AudioContext | null = null;
  private localStream: MediaStream | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localData: Uint8Array<ArrayBuffer> | null = null;
  private peers = new Map<string, RemotePeerAudio>();
  private joined = false;
  private muted = true;
  private intercomOn = false;
  private localSpeaking = false;
  private mixTimer: number | null = null;
  private readonly iceServers: RTCIceServer[];

  constructor(private readonly callbacks: VoiceManagerCallbacks) {
    this.iceServers = loadIceServers();
  }

  isJoined(): boolean {
    return this.joined;
  }

  isMuted(): boolean {
    return this.muted;
  }

  isIntercomOn(): boolean {
    return this.intercomOn;
  }

  isLocalSpeaking(): boolean {
    return this.localSpeaking;
  }

  getSpeakingPeerIds(): Set<string> {
    const ids = new Set<string>();
    if (this.localSpeaking) {
      ids.add(this.callbacks.getLocalSessionId());
    }
    for (const [sid, peer] of this.peers.entries()) {
      if (peer.speaking) ids.add(sid);
    }
    return ids;
  }

  toggleIntercom(): boolean {
    this.intercomOn = !this.intercomOn;
    this.callbacks.onStatusChange?.();
    return this.intercomOn;
  }

  async joinVoice(): Promise<{ ok: boolean; error?: string }> {
    if (this.joined) return { ok: true };

    if (typeof window === "undefined") {
      return { ok: false, error: "Voice chat is unavailable in this environment." };
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      return {
        ok: false,
        error:
          "Microphone access requires HTTPS (or localhost). Open ENE over HTTPS on mobile to use voice chat.",
      };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      this.ensureAudioContext();
      this.localStream = stream;
      this.muted = false;
      this.joined = true;

      if (this.audioCtx) {
        const src = this.audioCtx.createMediaStreamSource(stream);
        const analyser = this.audioCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        this.localAnalyser = analyser;
        this.localData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }

      this.callbacks.sendJoin();
      this.callbacks.sendMuteState(false);

      // Connect to friends already in voice
      const myId = this.callbacks.getLocalSessionId();
      for (const p of this.callbacks.getPlayers()) {
        if (p.sessionId !== myId && p.isConnected && p.voiceJoined) {
          void this.createOfferTo(p.sessionId);
        }
      }

      this.startSpatialMixLoop();
      this.callbacks.onStatusChange?.();
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access in browser settings to talk."
          : "Could not access microphone. Check your device audio settings.";
      return { ok: false, error: msg };
    }
  }

  leaveVoice(): void {
    if (!this.joined) return;
    this.joined = false;
    this.muted = true;
    this.localSpeaking = false;
    this.stopSpatialMixLoop();

    for (const sid of Array.from(this.peers.keys())) {
      this.removePeer(sid);
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    this.localAnalyser = null;
    this.localData = null;
    audioManager.setDucking(false);

    this.callbacks.sendLeave();
    this.callbacks.onStatusChange?.();
  }

  toggleMute(): boolean {
    if (!this.joined || !this.localStream) return this.muted;
    this.muted = !this.muted;
    this.localStream.getAudioTracks().forEach((t) => {
      t.enabled = !this.muted;
    });
    if (this.muted && this.localSpeaking) {
      this.localSpeaking = false;
      this.callbacks.sendSpeakingState(false);
    }
    this.callbacks.sendMuteState(this.muted);
    this.callbacks.onStatusChange?.();
    return this.muted;
  }

  handlePeerJoined(peerSessionId: string): void {
    if (!this.joined || peerSessionId === this.callbacks.getLocalSessionId()) return;
    // Both sides avoid glare: lexicographically higher ID initiates offer
    if (this.callbacks.getLocalSessionId() > peerSessionId) {
      void this.createOfferTo(peerSessionId);
    }
  }

  handlePeerLeft(peerSessionId: string): void {
    this.removePeer(peerSessionId);
  }

  async handleSignal(msg: VoiceSignalIncoming): Promise<void> {
    if (!this.joined || msg.fromSessionId === this.callbacks.getLocalSessionId()) return;
    const peer = this.getOrCreatePeer(msg.fromSessionId);

    try {
      if (msg.signalType === "offer") {
        await peer.pc.setRemoteDescription(msg.payload as RTCSessionDescriptionInit);
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this.callbacks.sendSignal({
          targetSessionId: msg.fromSessionId,
          signalType: "answer",
          payload: answer,
        });
      } else if (msg.signalType === "answer") {
        await peer.pc.setRemoteDescription(msg.payload as RTCSessionDescriptionInit);
      } else if (msg.signalType === "ice" && msg.payload) {
        await peer.pc.addIceCandidate(msg.payload as RTCIceCandidateInit);
      }
    } catch {
      // Transient ICE/SDP races are harmless in mesh renegotiations
    }
  }

  private ensureAudioContext(): void {
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
  }

  private getOrCreatePeer(peerSessionId: string): RemotePeerAudio {
    const existing = this.peers.get(peerSessionId);
    if (existing) return existing;

    this.ensureAudioContext();
    const ctx = this.audioCtx!;
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const audioEl = document.createElement("audio");
    audioEl.autoplay = true;
    audioEl.muted = true; // Actual spatial output plays via Web Audio Gain + StereoPanner!
    audioEl.setAttribute("playsinline", "true");

    const occlusionFilter = ctx.createBiquadFilter();
    occlusionFilter.type = "lowpass";
    occlusionFilter.frequency.value = 18000;
    occlusionFilter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner();
    panner.pan.value = 0;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    occlusionFilter.connect(gain);
    gain.connect(panner);
    panner.connect(analyser);
    analyser.connect(ctx.destination);

    const record: RemotePeerAudio = {
      sessionId: peerSessionId,
      pc,
      audioEl,
      source: null,
      occlusionFilter,
      gain,
      panner,
      analyser,
      data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
      speaking: false,
    };

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        this.callbacks.sendSignal({
          targetSessionId: peerSessionId,
          signalType: "ice",
          payload: evt.candidate,
        });
      }
    };

    pc.ontrack = (evt) => {
      const stream = evt.streams[0];
      if (!stream) return;
      audioEl.srcObject = stream;
      audioEl.play().catch(() => {});
      if (record.source) record.source.disconnect();
      record.source = ctx.createMediaStreamSource(stream);
      record.source.connect(occlusionFilter);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        this.removePeer(peerSessionId);
      }
    };

    this.peers.set(peerSessionId, record);
    return record;
  }

  private async createOfferTo(peerSessionId: string): Promise<void> {
    const peer = this.getOrCreatePeer(peerSessionId);
    try {
      const offer = await peer.pc.createOffer();
      await peer.pc.setLocalDescription(offer);
      this.callbacks.sendSignal({
        targetSessionId: peerSessionId,
        signalType: "offer",
        payload: offer,
      });
    } catch {
      // Ignore offer collision
    }
  }

  private removePeer(peerSessionId: string): void {
    const peer = this.peers.get(peerSessionId);
    if (!peer) return;
    try {
      peer.source?.disconnect();
      peer.occlusionFilter.disconnect();
      peer.gain.disconnect();
      peer.panner.disconnect();
      peer.analyser.disconnect();
      peer.pc.close();
      peer.audioEl.srcObject = null;
    } catch {
      // Already disposed
    }
    this.peers.delete(peerSessionId);
  }

  private computeRmsLevel(analyser: AnalyserNode, buf: Uint8Array<ArrayBuffer>): number {
    analyser.getByteTimeDomainData(buf);
    let sumSq = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sumSq += v * v;
    }
    return Math.sqrt(sumSq / buf.length);
  }

  private startSpatialMixLoop(): void {
    if (this.mixTimer !== null) return;
    this.mixTimer = window.setInterval(() => {
      if (!this.joined || !this.audioCtx) return;

      const players = this.callbacks.getPlayers();
      const myId = this.callbacks.getLocalSessionId();
      const me = players.find((p) => p.sessionId === myId);
      const mutedIds = this.callbacks.getMutedBlockList();
      const intercomActive = this.intercomOn || this.callbacks.isFinaleOverrideActive();
      const now = this.audioCtx.currentTime;

      // Local active-speaker detection
      if (this.localAnalyser && this.localData && !this.muted) {
        const level = this.computeRmsLevel(this.localAnalyser, this.localData);
        const isSpeakingNow = level > 0.045;
        if (isSpeakingNow !== this.localSpeaking) {
          this.localSpeaking = isSpeakingNow;
          this.callbacks.sendSpeakingState(isSpeakingNow);
        }
      } else if (this.localSpeaking) {
        this.localSpeaking = false;
        this.callbacks.sendSpeakingState(false);
      }

      // Remote peer spatial mixing + active speaker ducking
      let anyRemoteSpeaking = false;
      for (const [sid, peer] of this.peers.entries()) {
        const remote = players.find((p) => p.sessionId === sid);
        const locallyMuted = mutedIds.has(sid);

        if (me && remote) {
          const mix = computeSpatialAudio({
            listenerX: me.x,
            listenerY: me.y,
            listenerRoom: me.currentRoom,
            speakerX: remote.x,
            speakerY: remote.y,
            speakerRoom: remote.currentRoom,
            intercomActive,
            locallyMuted,
          });
          // Acoustic wall occlusion: crisp in same room, smoothly muffled through walls/doorways
          const sameRoom = me.currentRoom === remote.currentRoom;
          const cutoffHz = sameRoom ? 18000 : 720;
          peer.occlusionFilter.frequency.setTargetAtTime(cutoffHz, now, 0.14);
          peer.gain.gain.setTargetAtTime(mix.gain, now, 0.06);
          peer.panner.pan.setTargetAtTime(mix.pan, now, 0.06);

          const level = this.computeRmsLevel(peer.analyser, peer.data);
          peer.speaking = mix.gain > 0.05 && level > 0.035;
          if (peer.speaking) anyRemoteSpeaking = true;
        } else {
          peer.gain.gain.setTargetAtTime(0, now, 0.06);
          peer.speaking = false;
        }
      }

      // Smoothly duck background music (~40%) while anyone speaks!
      audioManager.setDucking(anyRemoteSpeaking || this.localSpeaking);
    }, 65);
  }

  private stopSpatialMixLoop(): void {
    if (this.mixTimer !== null) {
      window.clearInterval(this.mixTimer);
      this.mixTimer = null;
    }
  }
}
