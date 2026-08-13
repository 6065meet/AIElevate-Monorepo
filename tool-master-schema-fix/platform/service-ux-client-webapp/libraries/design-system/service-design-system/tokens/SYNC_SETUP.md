# Figma → code token sync: setup guide

How design tokens travel from Figma into this repo, and how to set up the
sync yourself. See [README.md](./README.md) for the pipeline architecture and
build/diff commands; this doc is the step-by-step setup.

```
Figma (Tokens Studio plugin)
        │  Push from the plugin → commit on a branch → PR
        ▼
service-design-system/tokens/figma/tokens.json     (canonical token source)
        │  npm run tokens:build
        ▼
src/tokens/generated/*.css                         (generated, never hand-edited)
```

Tokens are edited **only in Figma** (via the Tokens Studio plugin). The repo
receives them as JSON through the plugin's GitHub sync; CSS is generated from
that JSON. If you find yourself hand-editing token values in CSS, stop — that
change belongs in Figma, or in a documented overrides file.

---

## Do I have what I need?

You need **both** of the following to push tokens yourself. Missing either one
has a fallback — see [If you're blocked](#if-youre-blocked).

| Requirement | How to check |
|---|---|
| **A full (editor) Figma seat** on the Ailevate org | Open the [Design System file](https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/-ai-levate-%7C-Design-System) — you should see the mode switcher (Draw / Design / Motion / Dev) in the toolbar. If you only get a view-only toolbar, your seat can't run the sync. |
| **A GitHub account in `Ailevate-LLC`** with access to the `design-system` repo | You can open <https://github.com/Ailevate-LLC/design-system>. |

## Step 1 — Create a GitHub personal access token

1. GitHub → **Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token**.
2. Configure it:
   - **Resource owner:** `Ailevate-LLC`
   - **Repository access:** *Only select repositories* → `design-system`
   - **Permissions:** Repository permissions → **Contents: Read and write**
     (nothing else; Metadata read-only is added automatically)
   - **Expiration:** up to you; you'll redo this step when it expires.
3. Generate and **copy the token immediately** — GitHub shows it once.
4. ⏳ **Org approval:** fine-grained PATs for `Ailevate-LLC` require an org
   admin's approval before they work. The token shows as *pending* until then;
   pushes made before approval fail with a 403/404. Nudge an org admin if it
   sits for long.

> If the org ever disallows fine-grained PATs, a classic token with the
> `repo` scope works too — but it grants access to every repo you can see,
> so prefer fine-grained.

## Step 2 — Connect Tokens Studio to the repo

In Figma, with the Design System file open in **Design mode** (not Dev Mode —
the plugin needs write access to the file):

1. Run the **Tokens Studio** plugin: right-click the canvas → Plugins →
   "Tokens Studio for Figma" (or `Cmd+/` and search for it).
2. Go to the plugin's **Settings** tab → **Sync providers → Add new → GitHub**.
3. Fill in:

   | Field | Value |
   |---|---|
   | Name | anything, e.g. `design-system repo` |
   | Personal access token | the PAT from step 1 |
   | Repository | `Ailevate-LLC/design-system` |
   | Branch | `figma-tokens` |
   | Token storage file path | `service-design-system/tokens/figma/tokens.json` |

   Keep the single-file path exactly as above — a folder path switches the
   plugin to multi-file sync, which requires a paid Tokens Studio Pro license.

   **Why `figma-tokens` and not `main`:** `main` is protected (PRs only), and
   the free Tokens Studio tier can't switch or create branches — it pushes
   only to the branch configured here. `figma-tokens` is a long-lived,
   unprotected branch that exists solely as the plugin's push target; changes
   reach `main` via PRs from it. The repo auto-deletes head branches on merge,
   so a workflow (`figma_tokens_branch_keeper.yml`) recreates `figma-tokens`
   from `main` within seconds whenever it's deleted — each merge effectively
   resets the branch to a fresh copy of `main`. (Manual fallback if it's ever
   missing: `git push origin origin/main:refs/heads/figma-tokens`.)
4. Save. The plugin now shows push/pull controls for this provider.

Provider settings and credentials are **stored per user** — everyone who
pushes tokens does steps 1–2 once with their own PAT.

## Step 3 — Push tokens

1. In the plugin, hit **Push** (the up-arrow next to the provider) and enter
   a commit message. The commit lands on `figma-tokens`.
2. Open a PR on GitHub from `figma-tokens` → `main` (GitHub shows a
   "Compare & pull request" banner after the push). If a token PR is already
   open, new pushes simply appear on it.
3. Merge the PR when reviewed. GitHub auto-deletes the branch and the
   branch-keeper workflow immediately recreates it from `main` — no action
   needed.

On the very first push the branch has no token file yet — the plugin will
ask whether to push the local token sets; confirm (never "pull" an empty
repo state over the plugin's local tokens).

**Pull** (down-arrow) does the reverse: loads the repo's `tokens.json` into
the plugin. Useful to verify what's committed, or to sync your plugin state
with the repo before editing.

## Step 4 — After the PR lands

In `service-design-system/`:

```bash
npm run tokens:build   # regenerate src/tokens/generated/*.css from the JSON
npm run tokens:diff    # regenerate the code-vs-Figma discrepancy report
```

Commit the regenerated output alongside the JSON. CI/storybook tests tell you
whether anything visual moved.

---

## If you're blocked

**No full Figma seat?** 

- **Ask design team to push.** The designer edits tokens in the plugin
   anyway; pushing from it is one button once her provider is configured.
   Send her this doc — for her the process is:
   - Steps 1–2 above, once (she needs her own GitHub PAT; if she has no
     GitHub account in the org, that has to be sorted first — or she can ask
     an org admin whether a shared machine-user token is preferred).
   - Then after any token change in Figma: **Push → branch name → done**;
     a dev takes it from the PR onwards (build, diff, review).

**PAT stuck in "pending approval"?** Only an `Ailevate-LLC` GitHub org admin
can approve it. Ask in the platform channel with a one-liner: it's scoped to
one repo, contents-only, and unblocks the automated Figma→Storybook token
sync.

**Plugin push fails with 403/404?** Almost always the PAT: not yet approved,
expired, or missing Contents read-write on `design-system`. Re-check step 1.

**Push rejected with "Repository rule violations found / Changes must be
made through a pull request"?** The provider's Branch field is set to `main`
(protected). Change it to `figma-tokens` — see step 2.

**Plugin shows "Branching is a feature of the Pro subscription"?** Expected
on the free tier — you don't need branching. The provider is configured to
push straight to the unprotected `figma-tokens` branch instead.

**Want to change a token but you're not design?** Don't edit `tokens.json`
or the generated CSS by hand. Raise it with design — the value must change in
Figma or it will be overwritten by the next sync. Deliberate code-side
divergences belong in the overrides file (see README migration plan) with a
reason attached.
