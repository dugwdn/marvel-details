// /api/why: the one question after joining (functions/_lib/join-note.js). handleAuth checks who is asking.
import { handleAuth } from '../_lib/auth.js';

export const onRequest = ({ request, env }) => handleAuth(request, env);
