"use client";
import { useEffect } from "react";
import { ANGLE_COOKIE } from "../content";

/** Remembers the angle page for a week, so an order placed later from the cart is still credited to it. */
export function AngleBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const prev = document.cookie.split("; ").find((c) => c.startsWith(`${ANGLE_COOKIE}=`))?.slice(ANGLE_COOKIE.length + 1) ?? "";
    const next = [encodeURIComponent(slug), ...prev.split(",").filter((v) => v && v !== encodeURIComponent(slug))].slice(0, 5).join(",");
    document.cookie = `${ANGLE_COOKIE}=${next}; path=/; max-age=604800; samesite=lax`;
  }, [slug]);
  return null;
}
