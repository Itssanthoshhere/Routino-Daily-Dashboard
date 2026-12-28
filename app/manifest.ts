import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    share_target: {
      action: "/api/share-link",
      method: "POST",
      enctype: "application/x-www-form-urlencoded",
      params: { title: "title", text: "text", url: "url" },
    },
    id: "/",
    name: "Routino — Daily Workspace",
    short_name: "Routino",
    description: "Tasks, notes, habits, and focus in one calm workspace.",
    start_url: "/dashboard",
    shortcuts: [
      {
        name: "Quick Capture",
        short_name: "Capture",
        description: "Capture tasks, notes, scratchpad or saved links",
        url: "/dashboard?action=capture",
      },
      { name: "Tasks", description: "Open your tasks", url: "/dashboard?tab=tasks" },
      {
        name: "Focus Timer",
        short_name: "Focus",
        description: "Open the focus timer",
        url: "/dashboard?action=focus",
      },
      {
        name: "Saved for Later",
        short_name: "Saved",
        description: "Review saved reels, posts, videos and articles",
        url: "/dashboard?tab=saved",
      },
    ],
    scope: "/",
    display: "standalone",
    background_color: "#fbfcf8",
    theme_color: "#A4161A",
    icons: [
      { src: "/icon-192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
