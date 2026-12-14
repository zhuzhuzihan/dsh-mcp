/**
 * The one system-prompt section this plugin contributes.
 *
 * Why this module is tiny and paranoid
 * ------------------------------------
 * 1.18.4 pushed a hand-built `{ name, text }` object into the
 * `system-prompt/assemble` payload. The core turns every assembled section into
 * a persisted `system/message`, and its admission record is
 * `{ name, order, state, contentIndex }` — with `order` taken from the section
 * definition. A section that carried no `order` therefore produced
 * `order: undefined`, and the persistence layer rejects any event that is not
 * lossless JSON (`snapshotJsonValue` returns `undefined` for an `undefined`
 * property value), which surfaced as
 * `本轮运行失败 session event "system/message" carries non-JSON-serializable data`
 * and killed every turn.
 *
 * So the section is now *registered* through `ctx.systemPrompt.section()` — the
 * public seam that owns `order`, `contentIndex` and retirement — and this
 * builder refuses to hand back a definition without a finite order, so the same
 * mistake fails loudly at startup instead of silently at every turn.
 *
 * The text must stay independent of the model-facing tool list: a section is
 * constant prompt content, and only a changing *tool list* is written into the
 * conversation as `tool-addition` / `tool-removal`.
 * @module dsh-mcp/control-section
 */

/** Section name this plugin owns; no other plugin registers it. */
export const CONTROL_SECTION = "mcp-tool-control";

/** Placement when a core does not publish the canonical order table. */
export const CONTROL_SECTION_ORDER = 3100;

/**
 * Build the section definition to register.
 *
 * @param {object} options
 * @param {number} options.order - finite sort order; pass the core's
 *   `systemPrompt.getSectionOrder("MCP_SERVERS")`.
 * @param {() => string} options.text - resolved per assembly, so a server that
 *   connects later is named in the next prompt.
 * @returns {{ name: string, order: number, interpolate: boolean, text: () => string }}
 *   a definition valid for `systemPrompt.section()`.
 * @throws {TypeError} when `order` is not finite — the exact defect 1.18.4 hit,
 *   caught here instead of by the session log at every turn.
 */
export function controlSectionDefinition({ order, text }) {
	if (!Number.isFinite(order)) throw new TypeError(`prompt section "${CONTROL_SECTION}" order must be a finite number, got ${String(order)}`);
	if (typeof text !== "function") throw new TypeError(`prompt section "${CONTROL_SECTION}" needs a text function`);
	// `interpolate: false`: the text is already localized and substituted here;
	// interpolation would re-expand any `{...}` that a tool description carries.
	return { name: CONTROL_SECTION, order, interpolate: false, text };
}
