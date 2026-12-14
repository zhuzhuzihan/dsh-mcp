/**
 * Registration admission decisions, as a pure function.
 *
 * The client owns *when* a sync happens; the manager owns *what may be
 * registered*. Splitting the decision out keeps the contract testable without
 * an MCP connection: given the discovered names and the installed hooks, which
 * tools are registerable and which register with `deferLoading`.
 *
 * Two independent decisions:
 *
 * - **admit** — a tool the operator switched off is not registered at all, so it
 *   never reaches the model's tool list. Admission is decided once per
 *   connection: a tool set that changes while a Session runs becomes
 *   `tool-addition`/`tool-removal` developer messages in the conversation, and
 *   the model then tries to call a tool that is gone.
 * - **deferLoading** — the tool IS registered (list stays constant) but the core
 *   keeps its schema out of every request, which is the token saving without the
 *   churn.
 *
 * A throwing hook is treated as "no opinion": an unusable hook must never hide
 * every tool, nor keep a schema out of the request forever.
 * @module dsh-mcp/registry-admission
 */

/** @returns {boolean} whether one hook answered `true` without throwing. */
function hookTrue(hook, name) {
	if (typeof hook !== "function") return false;
	try {
		return hook(name) === true;
	} catch {
		return false;
	}
}

/** @returns {boolean} whether one hook refused without throwing. */
function hookRefused(hook, name) {
	if (typeof hook !== "function") return false;
	try {
		return hook(name) === false;
	} catch {
		return false;
	}
}

/**
 * Decide registration for one discovered generation.
 * @param {Iterable<string>} publicNames - discovered public tool names.
 * @param {{ admit?: (name: string) => boolean, deferLoading?: (name: string) => boolean }} [hooks]
 *   installed hooks; every hook is optional.
 * @returns {{ admitted: Set<string>, deferred: Set<string> }} registerable names,
 *   and the subset that registers with `deferLoading`.
 */
export function registryDecisions(publicNames, hooks = {}) {
	const admitted = new Set();
	const deferred = new Set();
	const list = publicNames ?? [];
	for (const name of list) {
		if (typeof name !== "string" || name.length === 0) continue;
		if (!hookRefused(hooks.admit, name)) admitted.add(name);
		if (hookTrue(hooks.deferLoading, name)) deferred.add(name);
	}
	return { admitted, deferred };
}
