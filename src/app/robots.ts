import type { MetadataRoute } from "next";

// GroupSplit is a prototype for test accounts and volunteers, so robots are
// asked to stay away. A few still get in: Google and Bing have to open a page
// to read its "noindex" note and leave it out of search, and chat apps open it
// to draw the link preview.
const LET_IN = [
  "Googlebot",
  "Bingbot",
  "facebookexternalhit",
  "Twitterbot",
  "LinkedInBot",
  "Slackbot",
  "Discordbot",
  "WhatsApp",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: LET_IN, allow: "/" },
      { userAgent: "*", disallow: "/" },
    ],
  };
}
