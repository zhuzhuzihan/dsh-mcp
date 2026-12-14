// The one system-prompt section this plugin contributes.
//
// Regression this locks down (1.18.4): the section was pushed into the
// `system-prompt/assemble` payload by hand, as `{ name, text }`. The core
// persists each assembled section as `{ name, order, state, contentIndex }` and
// takes `order` from the definition, so the missing `order` became `undefined`
// inside a session event. The persistence layer rejects any event that is not
// lossless JSON, and every turn failed with
// `session event "system/message" carries non-JSON-serializable data`.
//
// The fix is to register the section through `ctx.systemPrompt.section()`, which
// owns `order` / `contentIndex` / retirement, and to refuse a definition without
// a finite order so the mistake fails at startup instead of at every turn.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { CONTROL_SECTION, CONTROL_SECTION_ORDER, controlSectionDefinition } from '../lib/control-section.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Source with comments stripped: these assertions are about code, not prose. */
function read(relative) {
	const text = readFileSync(join(ROOT, relative), 'utf8');
	return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

const text = () => 'mcp: alpha, beta';

test('a definition always carries a finite order', () => {
	const definition = controlSectionDefinition({ order: 3100, text });
	assert.equal(definition.name, CONTROL_SECTION);
	assert.equal(definition.order, 3100);
	assert.equal(definition.interpolate, false, 'the text is already localized and substituted');
	assert.equal(definition.text, text, 'resolution is deferred to each assembly');
});

test('a missing or unusable order is refused loudly', () => {
	for (const order of [undefined, null, Number.NaN, Number.POSITIVE_INFINITY, '3100', {}]) {
		assert.throws(() => controlSectionDefinition({ order, text }), TypeError, `order ${String(order)} must be refused`);
	}
});

test('a definition needs a resolver, not a frozen string', () => {
	assert.throws(() => controlSectionDefinition({ order: 3100, text: 'fixed' }), TypeError);
});

test('the fallback order keeps the section after the tool sections', () => {
	// `MCP_SERVERS` is 3100 in the core's table; the fallback must not move the
	// section before the tool instructions.
	assert.equal(CONTROL_SECTION_ORDER, 3100);
});

test('the host registers the section through the public seam', () => {
	const source = read('lib/index.js');
	assert.match(source, /systemPrompt\.section\(/, 'the section must be registered, not pushed into the payload');
	assert.match(source, /getSectionOrder\?\.\("MCP_SERVERS"\)/, 'the order comes from the core table');
});

test('the host never touches the assembly payload again', () => {
	const source = read('lib/index.js');
	assert.doesNotMatch(source, /system-prompt\/assemble/, 'a hand-built section is what broke every turn');
	assert.doesNotMatch(source, /assembly\.sections/, 'hand-built prompt payloads are not this plugin\'s business');
});
