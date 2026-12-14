/**
 * The manager's catalog of discovered MCP tools.
 *
 * Why a catalog exists at all: the model-facing tool list must stay constant for
 * the whole Session — DSH ≥ 0.2.2 turns any change to it into
 * `tool-addition`/`tool-removal` developer messages inside the conversation, and
 * a model that just lost a tool still tries to call it. So "what the model can
 * see" and "what this plugin knows how to call" have to be two different things:
 *
 * - the registry holds what the model sees (subject to per-tool switches);
 * - this catalog holds everything the server offers, including tools kept out of
 *   the registry and tools registered with `deferLoading`, so `mcp_tool_search`
 *   can still find them and `mcp_call` can still dispatch to them.
 *
 * Dependency-free on purpose: the whole point is behaviour that can be tested
 * without a DSH installation.
 * @module dsh-mcp/tool-catalog
 */

/** Canonical order: the catalog feeds a prompt-stable, cache-friendly view. */
function byName(a, b) {
	return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

/**
 * Create an empty catalog.
 * @returns {object} catalog with `remember` / `drop` / `entries` / `servers` / `get` / `size`.
 */
export function createToolCatalog() {
	/** public name → `{ definition, server }` */
	const byNameMap = /* @__PURE__ */ new Map();
	/** server namespace → public names it contributed */
	const byServer = /* @__PURE__ */ new Map();
	const catalog = {
		/**
		 * Replace one server's entries. Called after every sync with the complete
		 * discovered set, registered or not.
		 * @param {string} serverName - server namespace.
		 * @param {Map<string, object>} definitions - public name → definition.
		 */
		remember(serverName, definitions) {
			catalog.drop(serverName);
			if (typeof serverName !== "string" || !(definitions instanceof Map) || definitions.size === 0) return;
			const owned = /* @__PURE__ */ new Set();
			for (const [name, definition] of definitions) {
				if (typeof name !== "string" || name.length === 0 || definition === undefined) continue;
				byNameMap.set(name, { definition, server: serverName });
				owned.add(name);
			}
			if (owned.size > 0) byServer.set(serverName, owned);
		},
		/** Forget one server's entries (its mount was disposed). */
		drop(serverName) {
			const owned = byServer.get(serverName);
			if (owned === void 0) return;
			for (const name of owned) byNameMap.delete(name);
			byServer.delete(serverName);
		},
		/**
		 * Every known tool definition, in canonical name order.
		 * @returns {object[]} definitions (`name`, `description`, `parameters`, …).
		 */
		entries() {
			return [...byNameMap.values()].map((entry) => entry.definition).sort(byName);
		},
		/** Server namespaces that contributed at least one tool, sorted. */
		servers() {
			return [...byServer.keys()].sort();
		},
		/**
		 * One definition by public name.
		 * @param {string} name - `mcp__<server>__<tool>`.
		 * @returns {object | undefined} the definition, or `undefined` when unknown.
		 */
		get(name) {
			return byNameMap.get(name)?.definition;
		},
		/** @returns {number} how many tools the catalog holds. */
		get size() {
			return byNameMap.size;
		}
	};
	return catalog;
}
