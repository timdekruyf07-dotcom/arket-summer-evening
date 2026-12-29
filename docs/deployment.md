# Deployment

The repository root is the site; there is nothing to build.

1. Merge the pull request into `main`.
2. GitHub → **Settings → Pages** → *Deploy from a branch* → `main`, folder `/ (root)`. When this was written, Pages was not yet enabled for the repository.
3. After a minute or two the site is at <https://timdekruyf07-dotcom.github.io/arket-summer-evening/>.

All paths are relative, so the subpath needs no configuration. `.nojekyll` makes Pages serve the files as they are. If the address changes, update `og:image` in `index.html`.

**Roll back:** revert the merge commit.
