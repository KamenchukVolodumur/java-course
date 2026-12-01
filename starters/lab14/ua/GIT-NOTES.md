# Lab 14 — журнал експериментів з Git

> Для кожного пункту: команда і фрагмент виводу, що підтверджує відповідь.

## Етап 1: об'єкти, гілки, HEAD

1. `git hash-object a.txt` до коміту:
2. Ланцюжок commit → tree → blob (три хеші):
3. Скільки нових blob після `b.txt` і чому:
4. `.git/HEAD`, `.git/refs/heads/main`, гілка `feature` записом у файл:
5. Коміт у detached HEAD — що з ним сталося, як знайти і зберегти:

## Етап 2: індекс, reset, merge, remote, .gitignore

1. `git diff` / `git diff --staged` / `git ls-files -s`:

| Режим | Куди вказує main | Що в індексі | Що в робочій копії |
| --- | --- | --- | --- |
| `--soft` | | | |
| `--mixed` | | | |
| `--hard` | | | |

3. Повернення комітів через `git reflog`:
4. Fast-forward vs `--no-ff` (`git log --graph --oneline`):
5. Конфлікт: скільки батьків у merge-коміту, що в `.git/MERGE_HEAD`:
6. `origin/main` vs `main` після `fetch`, що зробить `pull`:
7. `.gitignore` і `git check-ignore -v` (чотири файли):
8. `secret.properties`: чому Git і далі відстежує, `git rm --cached`, чому файл лишається в історії:
