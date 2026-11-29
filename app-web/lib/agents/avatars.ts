/** 8 original geometric gradient avatars, rendered as SVG by <AgentAvatar>. */
export const AVATARS = [
  { id: "orbit", from: "#14F1B5", to: "#3B82F6", shape: "orbit" },
  { id: "prism", from: "#9945FF", to: "#3B82F6", shape: "prism" },
  { id: "wave", from: "#3B82F6", to: "#14F1B5", shape: "wave" },
  { id: "grid", from: "#FFB020", to: "#FF4D67", shape: "grid" },
  { id: "spark", from: "#14F1B5", to: "#9945FF", shape: "spark" },
  { id: "ring", from: "#FF4D67", to: "#9945FF", shape: "ring" },
  { id: "shard", from: "#1FE39A", to: "#FFB020", shape: "shard" },
  { id: "pulse", from: "#9945FF", to: "#14F1B5", shape: "pulse" },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

export const AVATAR_IDS = AVATARS.map((a) => a.id) as [AvatarId, ...AvatarId[]];

export function getAvatar(id: string) {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
