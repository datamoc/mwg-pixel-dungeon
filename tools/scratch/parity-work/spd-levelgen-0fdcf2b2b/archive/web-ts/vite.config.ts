import { defineConfig } from 'vite';

/**
 * The game has to run from a file:// page with no server, so the build cannot emit ES
 * modules or anything that needs fetch(). The code becomes one classic script next to the
 * page, and the assets become their own scripts under assets/. See tools/README.md.
 */
export default defineConfig({
	//assets are inlined by tools/inline.mjs, not served as static files
	//every url in the page has to be relative, an absolute one breaks under file://
	base: './',
	publicDir: false,
	server: { port: 5173 },
	build: {
		target: 'es2022',
		outDir: 'dist',
		//a classic script, so the page works without a module loader
		rollupOptions: { output: { format: 'iife', entryFileNames: 'game.js' } },
		cssCodeSplit: false,
		assetsInlineLimit: Number.MAX_SAFE_INTEGER,
	},
});
