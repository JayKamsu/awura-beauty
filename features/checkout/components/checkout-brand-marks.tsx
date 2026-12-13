import Image from "next/image";

type MarkProps = {
  className?: string;
  title?: string;
};

function BrandImg({
  src,
  title,
  className,
  width,
  height,
}: {
  src: string;
  title: string;
  className?: string;
  width: number;
  height: number;
}) {
  return (
    <Image
      src={src}
      alt={title}
      width={width}
      height={height}
      className={className ?? "h-7 w-auto object-contain object-left"}
      unoptimized
    />
  );
}

/** Logo Stripe officiel (couleurs de marque). */
export function StripeMark({ className, title = "Stripe" }: MarkProps) {
  return (
    <BrandImg
      src="/images/payments/stripe-full.svg"
      title={title}
      className={className}
      width={70}
      height={28}
    />
  );
}

/** Logo PayPal officiel (couleurs de marque). */
export function PayPalMark({ className, title = "PayPal" }: MarkProps) {
  return (
    <BrandImg
      src="/images/payments/paypal-full.svg"
      title={title}
      className={className}
      width={70}
      height={28}
    />
  );
}

/** Logo officiel Colissimo. */
export function ColissimoMark({ className, title = "Colissimo" }: MarkProps) {
  return (
    <BrandImg
      src="/images/shipping/colissimo.svg"
      title={title}
      className={className ?? "h-8 w-auto object-contain object-left"}
      width={188}
      height={48}
    />
  );
}

/** Logo officiel Mondial Relay by InPost. */
export function MondialRelayMark({
  className,
  title = "Mondial Relay",
}: MarkProps) {
  return (
    <BrandImg
      src="/images/shipping/mondial-relay.svg"
      title={title}
      className={className ?? "h-8 w-auto object-contain object-left"}
      width={108}
      height={48}
    />
  );
}

/** Icône remise en main propre : un colis posé sur une main. */
export function PickupMark({ className, title = "Remise en main propre" }: MarkProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className ?? "h-8 w-auto"}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <path d="M13 2.5h7v6h-7z" />
      <path d="M16.5 2.5v2" />
      <path d="M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16" />
      <path d="m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" />
      <path d="m2 15 6 6" />
    </svg>
  );
}
