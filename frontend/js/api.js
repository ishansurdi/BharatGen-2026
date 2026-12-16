import { CONFIG } from "./config.js";

// One request helper; every endpoint goes through it.
async function request(path, body) {
  const res = await fetch(CONFIG.apiBase + path, body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

export const api = {
  search: (text) => request("/api/search", { text }),
  fileComplaint: (text) => request("/api/complaints", { text }),
  board: () => request("/api/board"),
  health: () => request("/api/health"),
  insights: () => request(CONFIG.insights),
};
