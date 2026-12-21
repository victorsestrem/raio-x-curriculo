/**
 * Architecture guard (Ports & Adapters). See docs/adr/0001-ports-and-adapters.md.
 *
 *   ui ──► application ──► domain
 *               ▲
 *   infrastructure (implements application/ports)
 *
 * `src/main.tsx` is the composition root: it is the only module allowed to wire
 * the UI to concrete infrastructure adapters (with `create-exports.ts`, its part
 * that loads on demand).
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: 'domain-is-pure',
      comment:
        'The domain holds business rules only: no React, no DOM, no network, no other layer. zod is the one library allowed.',
      severity: 'error',
      from: { path: '^src/domain/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: ['^src/domain/', '^node_modules/zod/'] },
    },
    {
      name: 'application-depends-on-domain-only',
      comment: 'Use cases and ports may use the domain, never the UI or concrete adapters.',
      severity: 'error',
      from: { path: '^src/application/' },
      to: { path: '^src/(ui|infrastructure)/' },
    },
    {
      name: 'ui-talks-to-application-only',
      comment: 'The UI reaches business rules through application/ use cases, never directly.',
      severity: 'error',
      from: { path: '^src/ui/' },
      to: { path: '^src/(domain|infrastructure)/' },
    },
    {
      name: 'infrastructure-implements-ports',
      comment:
        'Adapters implement application/ports and may use domain types; they never import the UI or use cases.',
      severity: 'error',
      from: { path: '^src/infrastructure/' },
      to: { path: ['^src/ui/', '^src/application/(?!ports/)'] },
    },
    {
      name: 'no-circular',
      comment: 'Circular dependencies make modules impossible to test or replace on their own.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      comment: 'Every import must resolve to a file or an installed package.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'not-to-dev-dep',
      comment: 'Code that ships to the browser must not depend on devDependencies.',
      severity: 'error',
      from: { path: '^src/', pathNot: ['\\.test\\.tsx?$', '^src/test/'] },
      to: { dependencyTypes: ['npm-dev'], dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'not-to-test',
      comment: 'Production code must not import test files or their helpers (src/test/).',
      severity: 'error',
      from: { pathNot: ['\\.test\\.tsx?$', '^src/test/'] },
      to: { path: ['\\.test\\.tsx?$', '^src/test/'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.app.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
