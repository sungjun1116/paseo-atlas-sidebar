import type { PluginHostSummary } from "@getpaseo/plugin/client";
import { HOST_ICONS, type HostIconKind } from "../shared/settings";

/** Exact Lucide icon mapping matching Paseo's `HostIconGlyph`. */
export const HOST_ICON_LUCIDE: Record<HostIconKind, string> = {
  server: "Server",
  laptop: "Laptop",
  desktop: "Monitor",
  mini: "Computer",
  workstation: "PcCase",
  cloud: "Cloud",
  container: "Container",
  board: "Cpu",
  terminal: "Terminal",
};

export const HOST_ICON_LABELS: Record<HostIconKind, string> = {
  laptop: "노트북",
  desktop: "데스크톱",
  mini: "미니 PC",
  workstation: "워크스테이션",
  cloud: "클라우드",
  server: "서버",
  container: "컨테이너",
  board: "보드",
  terminal: "터미널",
};

const VALID_HOST_ICONS = new Set<string>(HOST_ICONS);

function normalizeHostIcon(value: unknown): HostIconKind | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  return VALID_HOST_ICONS.has(trimmed) ? (trimmed as HostIconKind) : null;
}

/**
 * Reads any future SDK-exposed icon fields defensively while remaining compatible with
 * Paseo SDK 0.23.2 where `PluginHostSummary` only includes `{ serverId, label, status }`.
 */
function readRuntimeHostIcon(host: PluginHostSummary): HostIconKind | null {
  const raw = host as unknown as {
    icon?: unknown;
    machineKind?: unknown;
    appearance?: { icon?: unknown } | null;
  };
  return (
    normalizeHostIcon(raw.appearance?.icon) ??
    normalizeHostIcon(raw.icon) ??
    normalizeHostIcon(raw.machineKind)
  );
}

export function inferHostIconKind(labelOrId: string): HostIconKind {
  const text = labelOrId.trim().toLowerCase();
  if (!text) return "server";
  const tokens = text.split(/[^a-z0-9가-힣]+/).filter(Boolean);
  const hasToken = (...candidates: string[]) => candidates.some((c) => tokens.includes(c));
  const hasPattern = (pattern: RegExp) => pattern.test(text);

  if (hasPattern(/mac[\s_-]*mini|macmini|\bnuc\b|beelink|minisforum/) || hasToken("mini")) {
    return "mini";
  }
  if (hasPattern(/mac[\s_-]*pro|workstation/) || hasToken("tower", "rig")) {
    return "workstation";
  }
  if (hasPattern(/imac|mac[\s_-]*studio|desktop/) || hasToken("pc", "데스크톱")) {
    return "desktop";
  }
  if (
    hasPattern(
      /macbook|thinkpad|laptop|notebook|zenbook|spectre|matebook|surface|ideapad|vivobook|probook|elitebook|latitude|precision/,
    ) ||
    hasToken("mac", "mbp", "mba", "xps", "gram", "노트북")
  ) {
    return "laptop";
  }
  if (
    hasPattern(
      /oci|vnic|aws|ec2|gcp|gce|azure|cloud|vps|vultr|hetzner|linode|digitalocean|lightsail|oracle|codespace|devbox|sandbox/,
    ) ||
    hasToken("fly", "render", "railway", "클라우드")
  ) {
    return "cloud";
  }
  if (hasPattern(/docker|container|devcontainer|kube/) || hasToken("k8s", "pod", "lxc")) {
    return "container";
  }
  if (hasPattern(/raspberry|raspi|orangepi|jetson|armbian/) || hasToken("pi", "rpi", "sbc", "board")) {
    return "board";
  }
  if (hasPattern(/bastion|terminal/) || hasToken("ssh", "shell", "jump")) {
    return "terminal";
  }
  return "server";
}

export function resolveHostIconKind(
  host: PluginHostSummary,
  overrides?: Readonly<Record<string, HostIconKind>>,
): HostIconKind {
  return (
    overrides?.[host.serverId] ??
    readRuntimeHostIcon(host) ??
    inferHostIconKind(host.label || host.serverId)
  );
}

export function resolveHostLucideIcon(
  host: PluginHostSummary,
  overrides?: Readonly<Record<string, HostIconKind>>,
): string {
  return HOST_ICON_LUCIDE[resolveHostIconKind(host, overrides)];
}
