import fs from 'node:fs';

export const limits = JSON.parse(fs.readFileSync(new URL('../config/limits.json', import.meta.url), 'utf8'));
