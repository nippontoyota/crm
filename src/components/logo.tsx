import Image from "next/image";

/** Black Toyota logo. Needs a light background; set the height with `className`. */
export function Logo({ className = "h-9" }: { className?: string }) {
  return <Image src="/toyota-logo.png" alt="Toyota" width={146} height={107} unoptimized priority className={`w-auto shrink-0 ${className}`} />;
}
