export const metadata = {
  title: "בארבר שופ — קביעת תורים",
  description: "קביעת תורים אונליין למספרה",
  manifest: "/manifest.json",
};

export const viewport = {
  themeColor: "#0B0A0D",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=Barlow+Condensed:wght@700&family=Karantina:wght@700&display=swap" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body style={{ margin: 0, background: "#0B0A0D" }}>{children}</body>
    </html>
  );
}
