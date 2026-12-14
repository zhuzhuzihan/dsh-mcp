/**
 * Per-Session MCP server scope, as pure helpers.
 *
 * `/mcp only <server…>` restricts what one Session may reach. Tool registration
 * is process-wide and must stay constant for the whole Session (a registration
 * that changes mid-Session becomes `tool-addition`/`tool-removal` developer
 * messages in the conversation), so the restriction cannot be applied by
 * unregistering anything. It is applied where the calling Agent is known
 * instead: `mcp_tool_search` filters what a scoped Session can *discover*, and
 * `mcp_call` refuses what it may not *execute*.
 *
 * Kept dependency-free so the predicate is testable without a DSH installation.
 * @module dsh-mcp/tool-scope
 */

/**
 * Resolve the scope that applies to one Session.
 * @param {Map<string, Set<string>> | undefined} sessionScopes - Session id → allowed server names.
 * @param {unknown} sessionId - the calling Agent's id, when the caller has one.
 * @returns {Set<string> | undefined} allowed servers, or `undefined` when the
 *   Session is unrestricted (no row, or a call outside any Session).
 */
export function scopeFor(sessionScopes, sessionId) {
	if (!(sessionScopes instanceof Map)) return undefined;
	if (typeof sessionId !== "string" || sessionId.length === 0) return undefined;
	return sessionScopes.get(sessionId);
}

/**
 * Whether one server is reachable under a scope.
 * @param {Set<string> | undefined} scope - output of {@link scopeFor}.
 * @param {string} serverName - server namespace of a `mcp__<server>__<tool>` name.
 * @returns {boolean} `true` when unrestricted or listed.
 */
export function scopeAllows(scope, serverName) {
	return scope === undefined || scope.has(serverName);
}
