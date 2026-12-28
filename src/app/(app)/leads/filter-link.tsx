"use client";

import { createContext, useContext } from "react";
import Link from "next/link";

export const LocalFilters = createContext(false);
export const useLocalFilters = () => useContext(LocalFilters);

export function FilterLink({ href, scroll, ...props }: React.ComponentPropsWithoutRef<"a"> & { href: string; scroll?: boolean }) {
  const local = useLocalFilters();
  if (!local) return <Link {...props} href={href} scroll={scroll} prefetch={false} />;
  return <a {...props} href={href} onClick={event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.history.pushState(null, "", href);
  }} />;
}
