# Working on Lacrosse Legends

1. Start from the latest shared version. Run `git status --short --branch` and `git fetch origin`, check the existing changes, and start a branch from the current `origin/main`. If you are already on a clean working branch, integrate remote updates without rewriting shared history.
2. Keep each change small and focused. Edit the readable source in `dist/` and preserve existing gameplay, assets, menu flows, and save compatibility unless the task explicitly changes them.
3. Test before committing or pushing. Check edited JavaScript with `node --check`, run the game through a local HTTP server, and exercise the normal path for the changed feature. Check landscape phone and desktop layouts when touching UI. Use disposable saves when testing save changes.
4. Describe each change clearly. Use a specific commit message and summarize the changed behavior, tests, and any limits in the pull request.
5. Preserve other people's work. Leave unrelated changes alone. Never reset or replace another person's edits, force-push a shared branch, or resolve a conflict by silently picking one side. Reconcile overlapping work with its author and prefer a pull request over a direct push to `main`.
6. Keep credentials, personal save exports, and hosting tokens out of the repository. Keep asset credits intact and publish only when the owner requests it.
