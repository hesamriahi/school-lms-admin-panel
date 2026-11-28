import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import path from "node:path"; // ۱. اضافه شدن این خط (استفاده از پیشوند node: برای پایداری در ESM)

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    svgr({
      svgrOptions: {
        icon: true,
        // This will transform your SVG to a React component
        exportType: "named",
        namedExport: "ReactComponent",
      },
    }),
  ],
  // ۲. اضافه شدن این بخش بدون دستکاری بقیه تنظیمات
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
