import { Bricolage_Grotesque } from "next/font/google";

// Display face shared by the museum and the logs admin (SIL Open Font License, see CREDITS.md).
export const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "800"],
  display: "swap",
  variable: "--font-bricolage",
});
