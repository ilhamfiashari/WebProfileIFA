"use client";

import { Heart } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

export function LikeButton({
  slug,
  initialCount,
  initialLiked,
  loggedIn,
}: {
  slug: string;
  initialCount: number;
  initialLiked: boolean;
  loggedIn: boolean;
}) {
  const pathname = usePathname();
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(initialLiked);
  const [pending, setPending] = useState(false);

  if (!loggedIn) {
    const loginHref = `/api/auth/google/login?redirect_to=${encodeURIComponent(pathname || "/")}`;
    return (
      <a
        href={loginHref}
        className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent"
      >
        <Heart className="h-4 w-4" />
        {count}
      </a>
    );
  }

  const toggle = async () => {
    if (pending) return;
    const previousLiked = liked;
    const previousCount = count;
    setLiked(!previousLiked);
    setCount(previousLiked ? previousCount - 1 : previousCount + 1);
    setPending(true);
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(slug)}/like`, { method: "POST" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setLiked(data.liked);
      setCount(data.likeCount);
    } catch {
      setLiked(previousLiked);
      setCount(previousCount);
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${
        liked
          ? "border-primary bg-primary/10 text-primary"
          : "border-border text-muted-foreground hover:bg-accent"
      }`}
    >
      <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
      {count}
    </button>
  );
}
