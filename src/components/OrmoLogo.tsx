import Image from "next/image";

interface OrmoLogoProps {
  size?: "sm" | "md" | "lg";
}

const heights = {
  sm: 32, // Dashboards, footer, compact bars
  md: 40, // Main header navbar
  lg: 64, // Homepage hero & login/register pages
};

export function OrmoLogo({ size = "md" }: OrmoLogoProps) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        lineHeight: 0,
        maxWidth: "100%",
      }}
    >
      <Image
        src="/ormo-logo.png"
        alt="ORMO — Everything. One Place."
        width={320}
        height={180}
        priority
        style={{
          height: heights[size],
          width: "auto",
          maxWidth: "100%",
          objectFit: "contain",
          display: "block",
        }}
      />
    </span>
  );
}
