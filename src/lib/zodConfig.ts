import { z } from 'zod';

// Disable Zod v4 JIT Function('') probe so strict CSP script-src 'self' reports zero violations.
z.config({ jitless: true });
