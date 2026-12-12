# Gathered Type Blog

Publish articles and pages from a Payload CMS editor. Gathered Type Blog runs with Next.js, PostgreSQL, and filesystem media. A fresh installation has an empty library. Editors can set their own name, artwork, colors, navigation, and reader language.

## Launch Blog with your AI agent

Choose a domain and the language your readers use. Once the site is running, pick a theme and publish a test article with an image.

You own the hosting account and pay the provider directly. Copy this prompt into an AI coding agent that can run commands.

```text
Help me launch Blog from https://github.com/Gathered-Type/gathered-type-blog
Read AGENTS.md and setup/README.md. Ask about my domain, budget and region.
Compare my existing hosting, if any, with a low-cost server. Estimate the
monthly bill including backups and email. Use Coolify or Docker in my account.
Ask before spending money, changing DNS or making the site public.
Keep secrets out of chat. Ask about reader and editor languages. Help me choose a
theme and publish a test article.
Check sign-in, storage and backups. Show me how to restart and update it.
If we fix a setup problem others may face, offer to draft a pull request. Keep
our details private and ask before sharing anything.
```

**Prefer to do it yourself?** [Set up Coolify](setup/README.md#recommended-for-a-dashboard), [use Docker with automatic HTTPS](setup/README.md#alternative-for-one-vps-without-a-dashboard) or [try it locally](setup/README.md#optional-local-trial) before renting a server.

<details>
<summary>Instructions for AI agents</summary>

Read [AGENTS.md](AGENTS.md) and the [setup guide](setup/README.md) first. Preserve existing installations. For a new server, prepare private settings with `node setup/host.mjs YOUR_HOSTNAME --json`. After the owner fills in missing values, add `--check` to validate them. For a local trial only, use `node setup.mjs check --json`, then `node setup.mjs start --json`. Verify a running trial with `node setup.mjs verify --json`. Keep credentials in private settings.

</details>

**Help other teams.** Did you make setup easier or fix a bug? Your agent can [prepare a pull request](CONTRIBUTING.md) for you to review. For example, you could share a fix for a theme that cuts off long article titles while keeping the article, photos and logo private.

The [setup guide](docs/blog-setup.md) includes commands for running the blog yourself, setting your branding, and choosing any companion apps. The [reader theme guide](docs/reader-themes.md) covers the seven layouts and their display settings. The [localization guide](docs/localization.md) covers English, Khmer, Spanish, Arabic, and additional translations.

## Development

Install dependencies with `pnpm install --frozen-lockfile`. Run `pnpm lint`, `pnpm typecheck`, and the relevant `test:*` scripts in `package.json`. Before running the production build, start PostgreSQL and run `pnpm migrate` and `pnpm check:schema` against an empty or dedicated build database.

The source is MIT licensed. UI primitives adapt shadcn components under the [shadcn MIT license](licenses/shadcn.txt). Fonts have their own notices in [bundled font notices](src/site-pack/default-assets/fonts/NOTICE.md).
