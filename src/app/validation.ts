import { z } from 'zod';

// Run before importing the first schema. Even a caught test of dynamic JavaScript
// triggers a policy violation in some browsers. The interpreter needs no such test.
z.config({ jitless: true });
