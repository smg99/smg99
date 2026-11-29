# TypeScript: fixing a compiler crash in enum evaluation

**Contribution:** [microsoft/TypeScript #64743](https://github.com/microsoft/TypeScript/pull/64743)  
**Outcome:** Merged on 20 November 2026.

I contributed a focused fix for a compiler crash when an enum and namespace share a name. The work involved tracing symbol evaluation, matching an existing compiler invariant, and adding a regression case.

## The failure

Consider a namespace that exports a class and shares its name with an enum:

```ts
namespace E { export class C {} }
enum E { D = E["C"] }
```

The enum evaluator's element-access path could treat the exported class as an enum member. That sent a class declaration into a code path expecting an enum member and caused an internal compiler failure.

## The fix and its scope

The fix checks that the exported symbol has the enum-member flag before attempting enum-member evaluation. It follows the guard already used by the identifier and property-access paths.

For a non-enum export, evaluation now follows the existing nonconstant-result path so the initializer checker can report a diagnostic. This keeps the change focused on the incorrect dispatch rather than changing the rules for enum initializers.

## Regression evidence

The regression case reproduced the compiler panic without the guard. The PR records passing enum compiler tests and a final full `npx hereby validate` run. An earlier file-watcher timeout was retried and recorded in the validation notes.

The [merged PR](https://github.com/microsoft/TypeScript/pull/64743) contains the implementation, regression coverage, review discussion, and validation history. Its [merged commit](https://github.com/microsoft/TypeScript/commit/1d0c7e9702df8e32b52aa1df135165f268cf4085) provides a fixed reference for the change.

## What this work shows

This contribution demonstrates how I approach a defect in an established codebase: reduce the failure to a concrete example, trace the violated assumption, use an existing invariant, and test the corrected behavior.

[Discuss compiler or frontend tooling work](mailto:sumitg3767@gmail.com) · [Back to profile](../README.md)
