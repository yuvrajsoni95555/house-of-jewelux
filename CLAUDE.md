# Claude Code workflow for this repository

Claude Code and Codex both work on this repository. These rules keep them apart.

## Where to work
- Work only in `C:\houseofjewelux-claude`. That folder is a separate git worktree on branch `claude.dev`.
- `C:\houseofjewelux` is the shared main checkout. Do not develop there.
- `claude.dev` was created from `main`. Before each task, bring in the latest `main` with `git fetch origin` and `git merge origin/main`.

## Branch rules
- Commit and push only to `claude.dev`.
- Never commit to `main`, push to `main`, or merge into `main`. That includes `git push origin HEAD:main`.
- Never change the `codex.dev` branch: do not check it out, commit to it, push to it, rebase it or delete it.
- Do not create another GitHub repository.

## Every task
1. Keep the existing website, how it works, and the production setup as they are, unless the task asks for a change. The production setup is `CNAME`, `vercel.json`, `.github/workflows/pages.yml` and the `data/` files the admin panel writes.
2. Test before you commit:
   - Run `node scripts/build_blog.js`.
   - Run `node --check` on every changed JS file.
   - Check the changed pages in the local preview, on a phone width and a desktop width, with no console errors.
3. Commit, then push `claude.dev`.
4. When the task is done, open a pull request from `claude.dev` to `main`.
5. Wait for the owner's manual approval before any merge or deploy. Never merge the pull request yourself.

## Hosting
- Production is GitHub Pages at houseofjewelux.com.
- `.github/workflows/pages.yml` deploys only on a push to `main` and on its daily schedule, so pushing `claude.dev` never touches the live site.
- Claude preview: https://houseofjewelux-git-claudedev-houseofjewelux.vercel.app/ . Verify it is functional and isolated before sharing it as ready.

## Approval and preview safety
- Before modifying website code, explain the implementation plan and obtain the owner's explicit approval.
- Never use production database or payment credentials in a preview. Verify preview API requests use the preview backend, not the production endpoint, before testing writes or payments.
- Share the preview URL, changes and test results with the owner. Wait for separate explicit final approval after preview review before any production merge or deployment; implementation approval is not final approval.
- Keep Codex's work isolated. Synchronize approved `main` changes without force pushes or overwriting unmerged work.
