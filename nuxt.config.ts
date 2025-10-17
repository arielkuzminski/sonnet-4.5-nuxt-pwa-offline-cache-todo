// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: [
    "@nuxt/eslint",
    "@nuxtjs/supabase",
    "@vite-pwa/nuxt",
    "@nuxtjs/tailwindcss",
  ],
  supabase: {
    redirect: false,
  },
  pwa: {
    registerType: "autoUpdate",
    manifest: {
      name: "Offline Todo App",
      short_name: "Todos",
      theme_color: "#ffffff",
      background_color: "#ffffff",
    },
    workbox: {
      navigateFallback: "/",
      globPatterns: ["**/*.{js,css,html,ico,png,svg}"],
    },
    devOptions: {
      enabled: true,
      type: "module",
    },
  },

  runtimeConfig: {
    public: {
      supabaseUrl: process.env.SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_KEY,
    },
  },
  tailwindcss: {
    exposeConfig: true,
    viewer: true,
    // and more...
  },
});
