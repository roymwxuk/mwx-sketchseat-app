import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

mkdirSync('dist', { recursive: true });
for (const file of ['index.html', 'styles.css']) {
    copyFileSync('src/' + file, 'dist/' + file);
}
// Static assets (favicon, logo) are served as-is from the site root.
cpSync('public', 'dist', { recursive: true });
// main.ts imports './i18n.js', so each TypeScript module becomes a .js file beside it.
for (const name of ['main', 'i18n']) {
    writeFileSync('dist/' + name + '.js', stripTypeScriptTypes(readFileSync('src/' + name + '.ts', 'utf8')));
}
