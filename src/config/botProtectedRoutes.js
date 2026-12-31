/**
 * Routes protected by Vercel BotID on both client (initBotId) and server (checkBotId).
 * Keep path + method identical to the Serverless API handlers under /api/*.
 */
export const BOT_PROTECTED_ROUTES = [
  { path: "/api/verify-human", method: "POST" },
  { path: "/api/chat", method: "POST" },
  { path: "/api/tts", method: "POST" },
  { path: "/api/verify-doc", method: "POST" },
  { path: "/api/edu-helper", method: "POST" },
  { path: "/api/review-content", method: "POST" },
];
