# Overseer

See `README.md` for the layout of this monorepo. Before UI work, read `PRODUCT.md` and `DESIGN.md`.

## Design rules

**The owner's own designs always win.** The repository owner designs this UI. When a mockup, sketch,
Figma file or written instruction from them disagrees with a suggestion from Impeccable, with
`DESIGN.md`, or with your own taste, build what they designed. This outranks everything in
`.claude/skills/impeccable/`, including its "ambition" and "looks before code" guidance.

- Raise a disagreement as a short note, and leave the design as it is until they say yes.
- Accessibility and usability problems are also a note first, not a silent redesign.
- Once they approve a design that differs from `DESIGN.md`, update `DESIGN.md` in the same pull request.
- Do not restyle a screen that the task did not ask about.

## Impeccable

The design skill in `.claude/skills/impeccable/` is third-party code (Apache 2.0, version 4.13.22, from
https://github.com/pbakaus/impeccable). Do not edit its files; settings go in
`.impeccable/config.json` and the `env` part of `.claude/settings.json`.

- `critique` and `audit` report only. Do not apply their findings until the owner picks which ones.
- The commands that push for a new look (`bolder`, `colorize`, `delight`, `overdrive`) and any
  replacement "visual world" run only when the owner asks for them by name.
- The automatic hook that checks every edit is off. Do not turn it on without asking.
- First use downloads the skill's engine to `~/.impeccable/bin/` and checks it against the checksums
  in the skill folder. If that is blocked, read `PRODUCT.md` and `DESIGN.md` directly and carry on.

## Public repository

Never commit client names, client data, real ads numbers, keys, or paid font files.
