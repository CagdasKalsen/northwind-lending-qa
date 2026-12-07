import { FullConfig } from "@playwright/test";

export default async function (config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL;
  const healthUrl = `${baseURL}/health/db`;

  let response: Response;
  try {
    response = await fetch(healthUrl);
  } catch (err) {
    throw new Error(
      `Application is not reachable at ${healthUrl}. Is it running? (docker compose up -d)`,
      { cause: err }
    );
  }

  if (!response.ok) {
    throw new Error(`Database health check failed at ${healthUrl}: HTTP ${response.status}`);
  }
}
