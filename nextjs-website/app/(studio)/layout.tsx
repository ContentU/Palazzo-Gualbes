import { evolve, bricolage } from "../fonts";
import "../globals.css";

// Layout radice dello Studio (/studio): fuori dal segmento [lang], sempre in italiano
export default function StudioRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" suppressHydrationWarning className={`${evolve.variable} ${bricolage.variable}`}>
      <body>{children}</body>
    </html>
  );
}
