import { BRAND } from "@/shared/config/brand";

interface BrandMarkProps {
  /** Edge length in px. The mark is a square tile, legible from 16 px up. */
  size?: number;
  /** Set when the mark stands alone; next to the written name it is decorative. */
  labelled?: boolean;
  className?: string;
}

/** The product mark. One file (public/favicon.svg) feeds the tab icon and every in-app use. */
export function BrandMark({ size = 32, labelled = false, className }: Readonly<BrandMarkProps>) {
  return (
    <img
      src={BRAND.markUrl}
      width={size}
      height={size}
      alt={labelled ? BRAND.name : ""}
      aria-hidden={labelled ? undefined : true}
      draggable={false}
      className={className}
    />
  );
}
