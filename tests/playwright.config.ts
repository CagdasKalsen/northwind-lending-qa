import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
    
  export default defineConfig({
    testDir: "./specs",
    fullyParallel: true,
    retries: process.env.CI ? 2 : 0,
    use: {
      baseURL: "http://localhost:3000",
      trace: "on-first-retry",
      storageState: path.join(__dirname, ".auth", "user.json"),
    },
    projects: [
      {
        name: "chromium",
        use: { ...devices["Desktop Chrome"] },
      },
    ],
    globalSetup: "./global-setup.ts",
  });
 
 
     
    