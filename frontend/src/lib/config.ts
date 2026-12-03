export const APP_CONFIG = {
  appTitle: import.meta.env.VITE_APP_TITLE || "Code Sprint 2026",
  providerName:
    import.meta.env.VITE_PROVIDER_NAME || "Dhanekula Institute",
  providerFullName:
    import.meta.env.VITE_PROVIDER_NAME ||
    "Dhanekula Institute of Engineering & Technology",
  logoUrl: import.meta.env.VITE_LOGO_URL || "/code-sprint-logo.png",
  logoAlt: import.meta.env.VITE_LOGO_ALT || "Platform logo",
  apiBaseUrl:
    import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api",
} as const
