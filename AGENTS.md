# Codex Development Workflow

These instructions are permanent for work performed by Codex in this repository.

1. Perform all development work exclusively on the `codex.dev` branch.
2. Never modify, push to, rebase, merge, or otherwise alter the `claude.dev` branch.
3. Never directly modify or push to the `main` branch.
4. Preserve the existing website, functionality, design, database, and production configuration unless a specific approved development task requires a scoped change.
5. Work from an isolated development environment or Git worktree.
6. Test all changes before handoff and provide a preview whenever practical.
7. After completing each development task, create a Pull Request from `codex.dev` targeting `main`.
8. Never merge a Pull Request or deploy to production without the user's explicit approval.
9. Do not create a new repository for this project.
