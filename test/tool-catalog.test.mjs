// The catalog is what lets "callable" and "visible in the request" diverge.
//
// A switched-off tool and a `deferLoading` tool are both absent from the model's
// tool list, yet both must stay findable by name (and, from 1.19.0, callable
// through `mcp_call`). Registration alone cannot express that, so the manager
// keeps its own catalog of the discovered set.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createToolCatalog } from '../lib/tool-catalog.js';

/** One definition as the client builds it. */
function definition(name) {
	return { name, description: `${name} description`, parameters: { type: 'object', properties: {} } };
}

function generation(server, toolNames) {
	return new Map(toolNames.map((tool) => [`mcp__${server}__${tool}`, definition(`mcp__${server}__${tool}`)]));
}

test('a generation fills the catalog in canonical name order', () => {
	const catalog = createToolCatalog();
	catalog.remember('gh', generation('gh', ['search', 'issues']));
	assert.deepEqual(catalog.entries().map((entry) => entry.name), ['mcp__gh__issues', 'mcp__gh__search']);
	assert.deepEqual(catalog.servers(), ['gh']);
	assert.equal(catalog.size, 2);
});

test('two servers are kept apart and reported together', () => {
	const catalog = createToolCatalog();
	catalog.remember('gh', generation('gh', ['issues']));
	catalog.remember('gitlab', generation('gitlab', ['mr']));
	assert.deepEqual(catalog.servers(), ['gh', 'gitlab']);
	assert.deepEqual(catalog.entries().map((entry) => entry.name), ['mcp__gh__issues', 'mcp__gitlab__mr']);
});

test('re-remembering one server replaces only that server', () => {
	const catalog = createToolCatalog();
	catalog.remember('gh', generation('gh', ['issues', 'search']));
	catalog.remember('gitlab', generation('gitlab', ['mr']));
	catalog.remember('gh', generation('gh', ['issues']));
	assert.deepEqual(catalog.entries().map((entry) => entry.name), ['mcp__gh__issues', 'mcp__gitlab__mr']);
	assert.equal(catalog.get('mcp__gh__search'), undefined, 'a tool the server no longer lists is gone');
});

test('dropping a server removes exactly its tools', () => {
	const catalog = createToolCatalog();
	catalog.remember('gh', generation('gh', ['issues']));
	catalog.remember('gitlab', generation('gitlab', ['mr']));
	catalog.drop('gh');
	assert.deepEqual(catalog.entries().map((entry) => entry.name), ['mcp__gitlab__mr']);
	assert.deepEqual(catalog.servers(), ['gitlab']);
});

test('an empty or unusable generation never wipes a healthy catalog', () => {
	const catalog = createToolCatalog();
	catalog.remember('gh', generation('gh', ['issues']));
	catalog.remember('gh', new Map());
	assert.equal(catalog.size, 0, 'an empty generation is a real answer: the server lists nothing');
	catalog.remember('gh', generation('gh', ['issues']));
	catalog.remember('gh', undefined);
	assert.equal(catalog.size, 0, 'an unusable generation drops the entries instead of keeping stale ones');
	assert.equal(catalog.entries().length, 0);
});

test('get() resolves one definition by public name', () => {
	const catalog = createToolCatalog();
	catalog.remember('gh', generation('gh', ['issues']));
	assert.equal(catalog.get('mcp__gh__issues')?.name, 'mcp__gh__issues');
	assert.equal(catalog.get('mcp__gh__missing'), undefined);
});
