/**
 * Vercel serverless entrypoint.
 *
 * vercel.json rewrites `/api/(.*)` here. The local server already uses
 * `createApiApp()`; this file must export the same app or every `/api/*`
 * route except cron 404s in production.
 *
 * Cron is mounted inside `createApiApp()`, so this file must not import
 * `src/server/app.ts` through a second path that also imports this file.
 */
import { createApiApp } from '../src/server/app';

export default createApiApp();
