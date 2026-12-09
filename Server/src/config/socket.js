export function createSocketConfig({ origin = process.env.CLIENT_URL || process.env.CLIENT_ORIGIN } = {}) {
	const configuredOrigins = origin
		? origin.split(',').map((value) => value.trim()).filter(Boolean)
		: [];
	const allowedOrigins = [...new Set([...configuredOrigins, 'http://localhost:5173', 'http://127.0.0.1:5173'])];

	return {
		cors: {
			origin: allowedOrigins,
			credentials: true,
			methods: ['GET', 'POST'],
		},
	};
}
