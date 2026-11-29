# Frontend Performance Lab
## Bringing performance analysis into developer workflows

Frontend Performance Lab is my open source project for connecting frontend code analysis with explanations, experiments, and implementation guidance. It combines a Nuxt interface, a command-line tool, and an MCP integration around a shared analysis engine.

**Project:** [Repository](https://github.com/smg99/frontend-performance-lab)  
**Focus:** Frontend architecture, static analysis, developer tooling, and testable diagnostics.

## The problem

A performance warning is most useful when a developer can understand the code pattern, examine the browser behavior behind it, and identify a practical next step.

The project brings those pieces together. Its analyzer attaches explanations and related resources to findings, while the content registry supplies experiments, browser API references, and recipes.

## My work

My work on this project spans the frontend tooling and the shared systems behind it: the analysis engine, editor integration, and regression coverage. The repository makes these boundaries inspectable, from a submitted code sample through to the resulting report.

## Architecture and tradeoffs

| Decision in the implementation | What it enables | Tradeoff |
| --- | --- | --- |
| Share the configured analyzer across the web API, CLI, and MCP entry points. | Reuse rule behavior across different developer workflows. | Changes to the shared engine need checks across its consumers; input handling still differs by entry point. |
| Register rules separately from the engine. | Add targeted checks without putting every detector into one traversal implementation. | Each rule needs its own language scope, fixtures, and false-positive checks. |
| Link findings to structured explanations and resources. | Give a developer context for investigating and addressing an issue. | The content and references need maintenance alongside the code. |
| Use static code analysis for initial findings. | Inspect suspicious patterns without executing the application. | A finding is a reason to investigate; runtime impact still needs browser measurements. |

The shared boundary is visible in the [web analysis endpoint](https://github.com/smg99/frontend-performance-lab/blob/1da32746dea3d7d35f9a040c3773f003977f97dc/server/api/analyze.post.ts), [CLI command](https://github.com/smg99/frontend-performance-lab/blob/1da32746dea3d7d35f9a040c3773f003977f97dc/packages/cli/src/commands/analyze.ts), and [MCP analysis handler](https://github.com/smg99/frontend-performance-lab/blob/1da32746dea3d7d35f9a040c3773f003977f97dc/shared/mcp/core.ts). Each calls the configured engine, while retaining its own input and output handling.

## A concrete example: layout read/write ordering

One rule detects suspicious combinations of DOM style writes and layout reads. Its regression tests include this sequence:

```js
element.style.width = '100px'
const width = element.offsetWidth
```

The write followed by a layout read is reported as a potential forced-reflow pattern. Tests also cover reads before writes, read-only and write-only code, loops, and reads across different elements.

This is where diagnostic quality matters: a rule should identify the risky ordering and explain it, while allowing known nonmatching examples to pass. The [rule implementation](https://github.com/smg99/frontend-performance-lab/blob/1da32746dea3d7d35f9a040c3773f003977f97dc/shared/utils/analyzer/rules/dom-layout-thrashing.ts) and [regression tests](https://github.com/smg99/frontend-performance-lab/blob/1da32746dea3d7d35f9a040c3773f003977f97dc/test/unit/analyzer/rules/dom-layout-thrashing.test.ts) let a reviewer examine that behavior directly.

## What is demonstrated

The repository demonstrates a shared analysis engine with multiple entry points, structured findings, and focused regression cases. Those are concrete examples of how I approach reusable frontend tooling.

The source also defines limits. For example, the engine reports Svelte analysis as unsupported, and performance scores and impact estimates are heuristic. These are not measured improvements in an application's Core Web Vitals.

## Validation evidence

Reviewed on 29 November 2026 at source revision [`1da3274`](https://github.com/smg99/frontend-performance-lab/commit/1da32746dea3d7d35f9a040c3773f003977f97dc).

The [recorded CI job](https://github.com/smg99/frontend-performance-lab/actions/runs/46106339325/job/140859827152) passed formatting, type checking, lint, unit tests, content validation, and analyzer-evidence validation. The overall run failed at the knowledge-link audit; later build and accessibility audit steps were skipped. A [separate deployment run](https://github.com/smg99/frontend-performance-lab/actions/runs/46106339309) succeeded for the same revision.

These are recorded checks for that revision. This case study makes no claim about customer adoption, time saved, or measured application speedups.

[Discuss frontend tooling or performance work](mailto:sumitg3767@gmail.com) · [Back to profile](../README.md)
