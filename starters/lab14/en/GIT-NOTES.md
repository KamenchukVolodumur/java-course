# Lab 14 — Git experiment log

> For every item: the command and the output fragment that supports the answer.

## Stage 1: objects, branches, HEAD

1. `git hash-object a.txt` before the commit:
2. The commit → tree → blob chain (three hashes):
3. How many new blobs after `b.txt` and why:
4. `.git/HEAD`, `.git/refs/heads/main`, the `feature` branch written into a file:
5. A commit in detached HEAD — what happened to it, how to find and keep it:

## Stage 2: index, reset, merge, remote, .gitignore

1. `git diff` / `git diff --staged` / `git ls-files -s`:

| Mode | Where main points | What is in the index | What is in the working tree |
| --- | --- | --- | --- |
| `--soft` | | | |
| `--mixed` | | | |
| `--hard` | | | |

3. Bringing the commits back with `git reflog`:
4. Fast-forward vs `--no-ff` (`git log --graph --oneline`):
5. The conflict: how many parents the merge commit has, what is in `.git/MERGE_HEAD`:
6. `origin/main` vs `main` after `fetch`, what `pull` will do:
7. `.gitignore` and `git check-ignore -v` (four files):
8. `secret.properties`: why Git keeps tracking it, `git rm --cached`, why the file stays in the history:
