// Admission is decided once per connection, from the complete discovered set.
//
// Why this matters: DSH >= 0.2.2 turns any change to the model-facing tool list
// into `tool-addition`/`tool-removal` developer messages appended to the
// conversation, and the next step's model tries to call a tool that no longer
// exists (CHANGELOG 1.18.3). So the decision must be a pure function of the
// installed hooks and the whole list — never a per-step filter.

import assert from 'node:assert/strict';
import test from 'node:test';

import { registryDecisions } from '../lib/registry-admission.js';

const names = ['mcp__gh__search', 'mcp__gh__issues', 'mcp__gitlab__mr'];

test('no hooks means everything is registered and nothing is deferred', () => {
	const { admitted, deferred } = registryDecisions(names);
	assert.deepEqual([...admitted].sort(), [...names].sort());
	assert.equal(deferred.size, 0);
});

test('a switched-off tool is not admitted, but stays in the discovered set', () => {
	const switches = new Map([['mcp__gh__issues', false]]);
	const { admitted } = registryDecisions(names, { admit: (name) => switches.get(name) !== false });
	assert.equal(admitted.has('mcp__gh__issues'), false, 'a switch keeps the tool out of the registry');
	assert.equal(admitted.has('mcp__gh__search'), true);
	assert.equal(names.includes('mcp__gh__issues'), true, 'the caller still reports it to the catalog');
});

test('deferred loading is decided independently of admission', () => {
	const { admitted, deferred } = registryDecisions(names, {
		admit: (name) => name !== 'mcp__gh__issues',
		deferLoading: (name) => name.startsWith('mcp__gitlab__')
	});
	assert.equal(admitted.has('mcp__gh__issues'), false);
	assert.deepEqual([...deferred], ['mcp__gitlab__mr'], 'only the pinned-resident set stays out of the request');
});

test('a throwing hook has no opinion', () => {
	const { admitted, deferred } = registryDecisions(names, {
		admit: () => {
			throw new Error('boom');
		},
		deferLoading: () => {
			throw new Error('boom');
		}
	});
	assert.equal(admitted.size, names.length, 'an unusable hook must not hide every tool');
	assert.equal(deferred.size, 0, 'and must not keep every schema out of the request');
});

test('a hook that returns a truthy non-boolean is not read as an answer', () => {
	// Only an explicit `false` refuses and only an explicit `true` defers:
	// guessing at truthiness is how a mode string once unregistered tools.
	const { admitted, deferred } = registryDecisions(names, { admit: () => 'nope', deferLoading: () => 1 });
	assert.equal(admitted.size, names.length);
	assert.equal(deferred.size, 0);
});

test('junk entries are skipped instead of failing the generation', () => {
	const { admitted } = registryDecisions(['mcp__a__t', '', undefined, null, 42]);
	assert.deepEqual([...admitted], ['mcp__a__t']);
});
