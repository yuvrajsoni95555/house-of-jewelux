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

## Permanent Development and Approval Workflow

Before modifying files for any development task:

1. Understand the user's requirements, inspect the existing code, and identify affected files.
2. Explain the proposed changes, implementation plan, and potential risks or impact on existing functionality.
3. Ask for the user's explicit approval and wait for it before modifying any files.

After approval, use the existing isolated Git worktree and work exclusively on `codex.dev`. Preserve existing functionality unless the user specifically requests changes. Test all implemented changes and fix errors.

For review, provide a summary of changes, a list of modified files, before-and-after screenshots wherever applicable, a working local or hosted preview URL whenever possible, testing and validation results, and any remaining issues or potential risks. Allow the user to review and request further modifications.

Create or update a Pull Request targeting `main`. Never automatically merge it or deploy to production without separate, explicit user approval. Approval to implement does not authorize merging or deployment. If the user rejects changes, keep the production website unchanged.

Never force-push or delete branches. Never modify production settings, databases, credentials, or hosting configurations without explicit permission. Follow these rules in future tasks and sessions and never bypass the approval requirements.
