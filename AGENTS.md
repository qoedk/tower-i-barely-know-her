# Tower… I Barely Know Her!

Instructions for coding agents other than Claude Code. They are kept in one place so they never drift:

- `CLAUDE.md`: the project overview, layout, commands, release steps and the rules that always apply.
- `.claude/rules/*.md`: the rules for each area (`sim`, `data-and-balance`, `worlds-and-maps`, `towers`,
  `render`, `ui-and-strings`, `save-and-meta`, `audio`, `browser-tests`, `dev-loop`). Each file's `paths:`
  frontmatter says which files it covers; read it before changing those files.

The short version: the project uses Bun (`bun install --frozen-lockfile`, then `bun run dev`), and
`bun run verify` must end in `VERIFY: PASS` before anything lands on `main`.
