// The JSON type skeleton of an answer, shared by the bridge's contract recorder and the
// desktop shell's replay (groot ADR 0092 F11). No imports: the desktop loads it from this path.

/** The type skeleton of a value: arrays by the union of their elements' keys. */
export function shapeOf(value) {
	if (value === null) return 'null';
	if (Array.isArray(value)) {
		const objects = value.filter((v) => v && typeof v === 'object' && !Array.isArray(v));
		if (objects.length === 0) return value.length ? [shapeOf(value[0])] : [];
		const merged = {};
		for (const item of objects) {
			for (const [key, shape] of Object.entries(shapeOf(item))) {
				if (!(key in merged) || merged[key] === 'null') merged[key] = shape;
			}
		}
		return [merged];
	}
	if (typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((key) => [key, shapeOf(value[key])]));
	return typeof value;
}
