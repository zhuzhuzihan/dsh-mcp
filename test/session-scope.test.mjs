// Per-Session server scope is enforced where the calling Agent is known —
// `mcp_tool_search` (discovery) and `mcp_call` (dispatch) — never by
// unregistering a tool: registration is process-wide and is kept constant for
// the whole Session, because a changing model-facing tool list is written into
// the conversation as `tool-addition`/`tool-removal` developer messages
// (see CHANGELOG 1.18.3 / 1.18.4).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { scopeAllows, scopeFor } from '../lib/tool-scope.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Source with comments stripped: these assertions are about code, not prose. */
function read(relative) {
	const text = readFileSync(join(ROOT, relative), 'utf8');
	return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

const scopes = new Map([['s1', new Set(['alpha'])]]);

test('a Session row narrows what that Session can reach', () => {
	const scope = scopeFor(scopes, 's1');
	assert.equal(scopeAllows(scope, 'alpha'), true, 'a listed server stays reachable');
	assert.equal(scopeAllows(scope, 'beta'), false, 'an unlisted server is refused');
});

test('a Session without a row keeps the global behaviour', () => {
	const scope = scopeFor(scopes, 's2');
	assert.equal(scope, undefined);
	assert.equal(scopeAllows(scope, 'beta'), true);
});

test('a call outside any Session is not scoped', () => {
	assert.equal(scopeFor(scopes, undefined), undefined);
	assert.equal(scopeFor(scopes, ''), undefined);
	assert.equal(scopeAllows(undefined, 'beta'), true);
});

test('an unusable scope source is treated as unrestricted', () => {
	assert.equal(scopeFor(undefined, 's1'), undefined);
	assert.equal(scopeFor({}, 's1'), undefined);
});

test('the manager never installs a per-step admission gate', () => {
	// The gate needed `tools.resolve` and a `when` option on registration; DSH
	// 0.3 has neither, and re-introducing a per-step tool filter would move the
	// model-facing list again.
	const source = read('lib/index.js');
	assert.doesNotMatch(source, /installAdmissionGate/);
	assert.doesNotMatch(source, /tool-admission/);
});

test('the prompt guidance is a registered section, never an assembly edit', () => {
	const source = read('lib/index.js');
	assert.match(source, /systemPrompt\.section\(/, 'guidance goes through the public section seam');
	assert.doesNotMatch(source, /assembly\.(?:tools|sections)/, 'editing the assembly payload broke pre-step assembly (issue #22) and persisted a non-JSON section (1.18.4)');
});
