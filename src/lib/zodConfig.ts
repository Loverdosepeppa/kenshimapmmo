import { z } from 'zod';

// Désactive la sonde JIT Function('') de Zod 4 : aucune violation de la CSP stricte script-src 'self'.
z.config({ jitless: true });
