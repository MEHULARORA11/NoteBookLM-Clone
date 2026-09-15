/**
 * Express async route wrapper that forwards rejected promises to error middleware.
 */

import type {
    NextFunction,
    Request,
    RequestHandler,
    Response,
} from "express";

type AsyncRequestHandler = (
    req: Request,
    res: Response,
    next: NextFunction,
) => Promise<void>;

/**
 * Wraps an async Express handler so thrown errors and rejections reach `next(err)`.
 *
 * Without this wrapper, unhandled promise rejections in async routes would not
 * trigger the global error handler.
 *
 * @param handler - Async route handler function
 * @returns Express-compatible `RequestHandler`
 *
 *
 */
export function asyncHandler(handler: AsyncRequestHandler): RequestHandler {
    return (req, res, next) => {
        void handler(req, res, next).catch(next);
    };
}


/**
 * Without asyncHandler, you'd need to manually add a try/catch (or .catch(next)) to every single async route handler, individually, every time. Here's the concrete difference.

What breaks without it
typescript
app.get('/health', async (req, res) => {
    const data = await someFunctionThatMightThrow(); // throws
    res.json(data);
});

If someFunctionThatMightThrow() rejects, Express's built-in routing does not catch it. Express 4 (and Express 5, depending on version specifics) was designed around synchronous handlers — it only automatically catches errors thrown synchronously inside the handler. An async function that rejects doesn't throw synchronously; it produces an unhandled promise rejection instead, which:

Never reaches your app.use((err, req, res, next) => {...}) error middleware
Leaves the request hanging forever — no response sent, client just times out
Shows up as an "UnhandledPromiseRejection" warning in your server logs instead of a proper error response
What you'd need to do instead, per route

You have three options, none of them reusable across your whole app:

1. Manual try/catch in every handler:

typescript
app.get('/health', async (req, res, next) => {
    try {
        const data = await someFunctionThatMightThrow();
        res.json(data);
    } catch (err) {
        next(err);
    }
});

2. Manual .catch(next) on the returned promise:

typescript
app.get('/health', (req, res, next) => {
    someAsyncHandler(req, res, next).catch(next);
});

3. Upgrade to Express 5, which added native support for catching rejected promises from async handlers automatically — if you're on Express 5, you technically don't need this wrapper at all. Worth checking your package.json for which major version you're actually on, since that changes whether this file is even necessary going forward.

Why the wrapper is worth keeping regardless

Even on Express 5, asyncHandler isn't wasted — it's cheap insurance and keeps every route file looking identical (app.get('/x', asyncHandler(async (req, res) => {...}))) rather than some routes having try/catch and others not, which is an easy consistency gap to introduce by accident as your route count grows (you've got auth, inngest, source, workspace routes and more coming). One wrapper written once vs. remembering the try/catch pattern correctly in every single handler you or Antigravity writes from now on.
 */
