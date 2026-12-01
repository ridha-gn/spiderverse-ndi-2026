import { ImageResponse } from "next/og";
import { LOGO_SVG } from "@/components/ui/logo-svg";

// Home-screen icon for iOS/Android (180×180 PNG generated from the SVG logo).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const src = `data:image/svg+xml,${encodeURIComponent(LOGO_SVG)}`;
  return new ImageResponse(
    (
      // eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img>
      <img src={src} width={180} height={180} alt="" />
    ),
    size,
  );
}
