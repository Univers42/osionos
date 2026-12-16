// Text from a request as it may be stored and shown: one Unicode form, no control characters
// (tab, newline and carriage return are kept), trimmed, at most `limit` characters.
// No imports: the desktop bundles it with the whiteboard contract (bridge-whiteboard-contract.mjs).
export function safeText(value, limit) {
	return String(value ?? '')
		.normalize('NFKC')
		.replaceAll(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
		.trim()
		.slice(0, limit);
}
