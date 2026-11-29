import { getAvatar } from "@/lib/agents/avatars";
import { cn } from "@/lib/utils/cn";

const SHAPES: Record<string, React.ReactNode> = {
  orbit: (
    <>
      <circle cx="32" cy="32" r="10" fill="#fff" fillOpacity=".9" />
      <ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="3" transform="rotate(-30 32 32)" />
    </>
  ),
  prism: <path d="M32 12 L52 48 H12 Z" fill="#fff" fillOpacity=".85" />,
  wave: (
    <path d="M8 38 C18 24 26 24 32 34 S46 46 56 30" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
  ),
  grid: (
    <g fill="#fff" fillOpacity=".85">
      <rect x="16" y="16" width="12" height="12" rx="3" />
      <rect x="36" y="16" width="12" height="12" rx="3" fillOpacity=".5" />
      <rect x="16" y="36" width="12" height="12" rx="3" fillOpacity=".5" />
      <rect x="36" y="36" width="12" height="12" rx="3" />
    </g>
  ),
  spark: <path d="M32 10 L37 27 L54 32 L37 37 L32 54 L27 37 L10 32 L27 27 Z" fill="#fff" fillOpacity=".9" />,
  ring: (
    <>
      <circle cx="32" cy="32" r="16" fill="none" stroke="#fff" strokeWidth="6" strokeOpacity=".85" />
      <circle cx="32" cy="32" r="5" fill="#fff" />
    </>
  ),
  shard: <path d="M20 14 L46 22 L40 50 L14 40 Z" fill="#fff" fillOpacity=".85" />,
  pulse: (
    <path
      d="M8 34 H20 L26 20 L34 46 L40 30 H56"
      fill="none"
      stroke="#fff"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
};

export function AgentAvatar({
  avatar,
  size = 48,
  ring = true,
  className,
}: {
  avatar: string;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  const a = getAvatar(avatar);
  const gid = `av-${a.id}`;
  return (
    <span
      className={cn("inline-flex shrink-0 rounded-2xl", ring && "bg-brand p-[2px]", className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full rounded-[14px]" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={a.from} />
            <stop offset="1" stopColor={a.to} />
          </linearGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${gid})`} />
        {SHAPES[a.shape]}
      </svg>
    </span>
  );
}
