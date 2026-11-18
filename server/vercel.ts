import type { IncomingMessage, ServerResponse } from 'node:http';
import { nodeHandler } from './node';

// The Vercel Function (Node.js runtime) behind every /api/* request.
export default (req: IncomingMessage, res: ServerResponse) => nodeHandler(req, res, process.env);
