// Site-wide settings.
//
// Live checks need the server (server.py). The site also works without one, so
// they are off unless VITE_LIVE_CHECKS says otherwise. When they are off,
// nothing on the site calls the server.
// `npm run dev` switches them on (frontend/.env.development).
export const LIVE_CHECKS = ["true", "on", "1"].includes(
  String(import.meta.env?.VITE_LIVE_CHECKS ?? "").trim().toLowerCase(),
);

// Where the server is, such as https://example.onrender.com. When it is empty,
// the site asks at its own address: `npm run dev` passes that on to port 8000.
export const SERVER_URL = String(import.meta.env?.VITE_SERVER_URL ?? "").trim().replace(/\/+$/, "");

// A server at an address of its own is open to everybody. It lists nobody's
// reports, and a free one sleeps when nobody uses it.
export const PUBLIC_SERVER = SERVER_URL !== "";

export const REPO_URL = "https://github.com/pd-a11y/greenwashing-detector";
export const SETUP_URL = `${REPO_URL}#setup`;

// The footer. Add a role, LinkedIn or an email address here when you want them shown.
export const OWNER = {
  name: "pd-a11y",
  role: "",
  links: [{ label: "GitHub", href: "https://github.com/pd-a11y" }],
};
