/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    "/api/calendar/history": [
      "./migrations/20261208_calendar_history.sql",
      "./migrations/20261228_calendar_deltas.sql",
    ],
  },
  devIndicators: {
    position: "bottom-right",
  },
  async headers() {
    return [
      {
        // The authenticated document route chooses SAMEORIGIN only for safe previews.
        source: "/:path((?!api/subscription-documents$).*)",
        headers: [{ key: "X-Frame-Options", value: "DENY" }],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      },
      {
        source: "/auth/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};
export default nextConfig;
