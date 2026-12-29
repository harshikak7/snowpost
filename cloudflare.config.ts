import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "snowpost",
		compatibilityDate: "2026-12-01",
		entrypoint: "worker/index.js",
		assets: {
			notFoundHandling: "single-page-application",
			runWorkerFirst: [
				"/api/*",
			],
		},
		env: {
			LETTERS: bindings.kv({}),
			SEAL_LIMIT: bindings.rateLimit({
				namespace: "5183",
				simple: {
					limit: 10,
					period: 60,
				},
			}),
		},
	},
});
