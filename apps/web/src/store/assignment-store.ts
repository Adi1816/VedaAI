"use client";

import { create } from "zustand";
import type { AssignmentInput, AssignmentRecord, RealtimeMessage } from "@vedaai/shared";
import { createAssignment, listAssignments, regenerateAssignment, removeAssignment } from "@/lib/api";

type View = "empty" | "list" | "create" | "output";
type SocketStatus = "idle" | "connecting" | "connected" | "offline";

interface AssignmentStoreState {
  records: AssignmentRecord[];
  selectedId: string | null;
  view: View;
  socketStatus: SocketStatus;
  error: string | null;
  isSubmitting: boolean;
  load: () => Promise<void>;
  openCreate: () => void;
  openList: () => void;
  selectAssignment: (id: string) => void;
  deleteAssignment: (id: string) => Promise<void>;
  submitAssignment: (input: AssignmentInput) => Promise<void>;
  regenerate: () => Promise<void>;
  connectRealtime: () => void;
  applyRealtime: (message: RealtimeMessage) => void;
}

let socket: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

export const useAssignmentStore = create<AssignmentStoreState>((set, get) => ({
  records: [],
  selectedId: null,
  view: "empty",
  socketStatus: "idle",
  error: null,
  isSubmitting: false,

  async load() {
    try {
      const result = await listAssignments();
      set({
        records: result.records,
        view: result.records.length > 0 ? "list" : "empty",
        error: null
      });
    } catch {
      set({ view: "empty" });
    }
  },

  openCreate() {
    set({ view: "create", error: null });
  },

  openList() {
    const { records } = get();
    set({ view: records.length > 0 ? "list" : "empty", selectedId: null });
  },

  selectAssignment(id) {
    set({ selectedId: id, view: "output" });
  },

  async deleteAssignment(id) {
    const previous = get().records;
    const remaining = previous.filter((item) => item.id !== id);
    set({
      records: remaining,
      selectedId: get().selectedId === id ? null : get().selectedId,
      view: remaining.length > 0 ? "list" : "empty",
      error: null
    });

    try {
      await removeAssignment(id);
    } catch (error) {
      set({ records: previous, view: previous.length > 0 ? "list" : "empty", error: error instanceof Error ? error.message : "Unable to delete assignment" });
    }
  },

  async submitAssignment(input) {
    set({ isSubmitting: true, error: null });
    try {
      const assignment = await createAssignment(input);
      set((state) => ({
        records: upsert(state.records, assignment),
        selectedId: assignment.id,
        view: "output",
        isSubmitting: false
      }));
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to create assignment", isSubmitting: false });
    }
  },

  async regenerate() {
    const selected = get().records.find((item) => item.id === get().selectedId);
    if (!selected) return;
    set({ isSubmitting: true, error: null });
    try {
      const assignment = await regenerateAssignment(selected);
      set((state) => ({ records: upsert(state.records, assignment), selectedId: assignment.id, isSubmitting: false }));
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Unable to regenerate", isSubmitting: false });
    }
  },

  connectRealtime() {
    if (socket || typeof window === "undefined") return;
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL ?? "ws://127.0.0.1:4000/ws";
    set({ socketStatus: "connecting" });
    socket = new WebSocket(wsUrl);

    socket.onopen = () => set({ socketStatus: "connected" });
    socket.onmessage = (event) => {
      try {
        get().applyRealtime(JSON.parse(event.data) as RealtimeMessage);
      } catch {
        // Ignore malformed messages from browser extensions or proxies.
      }
    };
    socket.onclose = () => {
      socket = null;
      set({ socketStatus: "offline" });
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => get().connectRealtime(), 2000);
    };
    socket.onerror = () => {
      socket?.close();
    };
  },

  applyRealtime(message) {
    if (message.type === "connected") return;
    set((state) => ({
      records: upsert(state.records, message.assignment),
      selectedId: state.selectedId ?? message.assignment.id
    }));
  }
}));

function upsert(records: AssignmentRecord[], record: AssignmentRecord) {
  const exists = records.some((item) => item.id === record.id);
  const next = exists ? records.map((item) => (item.id === record.id ? record : item)) : [record, ...records];
  return next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
