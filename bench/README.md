# Bench

How well agents build with effing, as a number: agents get 20 briefs, each in a new project, and what they make is rendered and scored. It tells whether a change of the manual, the starter or the API helps, and whether a release made anything worse. It isn't published to npm.

## Running it

Claude Code (`claude`) must be installed and signed in, as it runs the agents. They can run any command and use the network, with the rights and the environment variables of whoever starts them, and what they write is run too. So do this in a container or a VM without anything secret in it.

Then, in this folder:

```bash
pnpm bench run before --effing=0.53.1 --reps=2   # a release from npm
pnpm bench run after --effing=../ --reps=2       # a checkout, with its packages built
pnpm bench compare before after
pnpm bench show after                            # what went wrong, and why
```

A build takes an agent some 10 minutes, so the 40 of `--reps=2` take a few hours, or less with more `--agents`. `bench show` tells what they cost.

A run is kept in `runs/<name>/`, which isn't in git: what each agent built and said, the renders, and the verdict on every check. A run that was broken off goes on where it stopped when it's started again, a build that failed for a reason outside of it (no network, no credit) is tried again, and `--reps=3` adds builds to one that had 2.

| Option               | What it does                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| `--effing`           | A version from npm, or the folder of a checkout, which gets the addon of the canvas from npm still    |
| `--reps`             | How often each brief is built, 1 if left out                                                          |
| `--briefs`           | Only these, such as `chat,ticker`                                                                     |
| `--agents`           | How many agents build at once, and how many judge, 3 if left out                                      |
| `--model`, `--judge` | The models that build and that judge                                                                  |
| `--without-guidance` | Takes the instructions and the example fns out of the starter, to see what they add                   |
| `--build-command`    | A shell command to run instead of Claude Code, with the prompt on its stdin. Same: `--judge-command`. |

The options that say what is measured (`--effing`, `--model`, `--judge` and `--without-guidance`) are settled the first time a run is started. Use the same models for runs you compare, and don't change a brief in between.

After a release, `pnpm bench keep <name> 0.54.0` writes its values to `scores/0.54.0.json`, for in git. From then on `bench compare 0.54.0 <name>` works without the run itself.

## What is scored

A brief (`briefs/`) is what a user would ask for, with the names of the props. It is rendered with three or four sets of props, most of which the agent never sees (one is often its own `previewProps`): long names, large numbers, other scripts, a single item. For every render there are two kinds of checks:

- **Measured**, a little over half: it typechecks and renders, `effing render` reports no errors and no warnings, the size is right, and what the brief asks for that can be measured, such as the length, a cut on the beat, or a loop without a jump. An agent that isn't done after an hour is stopped, and what it has by then counts.
- **Judged**, the rest: a model looks at a sheet of moments and says of single statements whether they are true, such as "The last moment says exactly “€48,250”". Two are the same for every render: all text can be read, and nothing looks like a mistake. It doesn't know which version or run it looks at.

At the end the judge says whether a demanding art director would publish all of it as it is. From these come three numbers:

- `score`: the share of the checks that pass, where every brief counts the same.
- `faultless`: the share of the builds that pass all of them, but for that last opinion.
- `publishable`: the share of the builds with that last opinion. It is the hardest one, and the one that varies most.

The ± is how far off a number may be, 19 times out of 20, because an agent doesn't make the same thing twice. It takes at least 10 builds more than there are briefs, such as `--reps=2` with all of them, and it is rough itself with so few. A difference smaller than its ± says nothing. Nearly all agents get most of the checks right, so look at `faultless` too: it moves more, but takes more reps.

## Adding a brief

Write it as a user would, without hinting at what usually goes wrong, and make each statement about one thing that can be seen on the sheet. Try it on something that is right and on something that is wrong before you trust it. A new brief makes scores from before it incomparable, except through `bench compare`, which only looks at the briefs that both have.
