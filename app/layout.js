import "./globals.css";

export const metadata = {
  title: "Book Coaching",
  description: "AI assistant for live book-coaching sessions.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
