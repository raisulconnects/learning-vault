# Just so you know

Things that are not tested yet, may go out of date, or behave a little oddly.
When something breaks or a new version comes out, look here first.

**How to use this file:** tick a box when you have tested it. If it failed, paste the exact error under it.
Add new findings to the log at the bottom.

Last updated: 2026-12-25

## Which topic uses what

| Topic | Course opens at | Uses Docker for | Docker port |
|---|---|---|---|
| Redis | http://127.0.0.1:5199 | A real Redis for the playground (optional) | 6390 |
| Docker | http://127.0.0.1:5200 | Running the course itself (optional) | 8088 |
| LLM apps | http://127.0.0.1:5201 | Nothing | none |

Give each new topic its own ports, so everything can run at the same time.

## Not tested yet

Docker Desktop was off while the Redis and Docker courses were built, so nothing here has run on a real Docker.
The LLM course was built without calling a real model.

### Redis
- [ ] `npm run redis:up` starts Redis 8 (in the `Redis` folder)
- [ ] Playground, "Real Redis (Docker)" tab: connects, and `SET a 1` then `GET a` works.
      The connection code was only tested against a small stand-in server.
- [ ] Data is still there after `npm run redis:down` and `npm run redis:up`
- [ ] The vector commands in "Caching by meaning" (`VADD`, `VSIM`)
- [ ] The JavaScript and Python examples. They were written, not run.

### Docker
- [ ] `docker compose up --build` in the `Docker` folder, then open http://localhost:8088
- [ ] The commands under "Now on your real computer" in the playground
- [ ] "What a container really is": the "Get killed on purpose" example should print `137 true`
- [ ] The `/proc/1/exe` command in the same lesson
- [ ] The Dockerfiles shown in the lessons. The Compose files were checked for valid format, but never started.
- [ ] What `postgres:18` does when a volume is mounted at the old path, `/var/lib/postgresql/data`

### LLM apps
- [ ] "Your first call" in the cheat sheet, with a real API key (TypeScript and Python)
- [ ] The other Claude examples. The TypeScript ones pass a type check against `@anthropic-ai/sdk` 1.25.0, but none was ever sent. The Python ones were only checked for valid syntax.
- [ ] The Ollama commands in the cheat sheet
- [ ] Prompt caching: `usage.cache_read_input_tokens` should be above 0 on the second call

## Written from general knowledge

Probably right, but not compared with a real run or an official page. If yours differs, trust yours.

- **Docker:** the exact wording of error messages, how PID 1 handles signals, exit codes 126 and 127
- **Docker:** how long Kubernetes waits before moving copies off a dead machine (the lesson says about five minutes)
- **Redis:** most explanations and typical speeds. Versions, licences and eviction rules were looked up.
- **LLM apps:** success rates, attack rates, speeds and the "hand-written" replies are invented. Each simulation says so. Only the prices are real.
- **LLM apps:** that prompt injection is still first in the OWASP list was read in articles about it, not in the list itself
- **All:** most sizes, times and costs are typical or made-up values. They show the idea and are not measurements.

## Likely to go out of date

| What | As of December 2026 | Where to check |
|---|---|---|
| Redis version | The course uses `redis:8`. Newest stable release found: 8.10 | https://redis.io/docs/latest/ |
| Redis and Valkey licences | Redis 8 offers AGPLv3. Valkey is BSD | https://redis.io/legal/licenses/ and https://valkey.io |
| Docker version | Written for Engine 29 and Compose v5 | https://docs.docker.com/engine/release-notes/ |
| Docker Desktop terms | Free below 250 employees and 10 million US dollars yearly revenue | https://docs.docker.com/subscription-billing/desktop-license/ |
| Docker Hub download limits | See the "Sharing images" lesson | https://docs.docker.com/docker-hub/usage/ |
| Image versions in examples | `node:24-slim`, `postgres:18` | https://hub.docker.com |
| Docker for AI | Model Runner, `models:` in Compose, Docker Sandboxes. These change fast | https://docs.docker.com/ai/model-runner/ and https://docs.docker.com/ai/sandboxes/ |
| Claude model names and prices | Opus 5.6, Sonnet 5.6, Haiku 5.5. All prices are in `LLM-Apps/src/engine/texts.ts` | https://platform.claude.com/docs/en/about-claude/pricing |
| Claude settings | The newest models reject `temperature`. More such changes will come | https://platform.claude.com/docs/en/home |
| Top risks for LLM apps | The 2026 list | https://genai.owasp.org/llm-top-10/ |

## Small oddities

- **"Element type is invalid" while editing a lesson:** the dev server read a half-saved file. Save the file again, or restart `npm run dev`.
- **"createRoot() on a container" warning (Redis only):** appears in the browser console while editing. Harmless. In Docker it is fixed by keeping `App.tsx` apart from `main.tsx`.
- **"Reduce motion" setting (Redis only):** some animations still move. Docker respects it everywhere through `MotionConfig` in `main.tsx`.
- **"Some chunks are larger" during a build:** only a size warning. It does not matter on your own computer.
- **"Port 5200 is already in use":** the Docker course is already running in another window.
- **Lesson progress** is saved in one browser only. Clearing browser data resets it.
- **The tiny model in the LLM course** only counts which words follow each other. It shows the loop, not the intelligence. Its search by meaning uses eight ideas chosen by hand.
- **Practice engines are imitations.** They know the common commands, not all of them.

## When something new comes out

1. Read its release notes and look for "breaking changes" and "deprecated".
2. Search this repo for the old version number or command.
3. Change it, then run `npm test` and `npm run build` in that folder.
4. Update the table above and add a line to the log.

## Adding a new topic

Copy this into "Not tested yet", and add the topic to the first table:

    ### Topic name
    - [ ] What to test, and what should happen

## Log

| Date | Topic | What happened | Fixed? |
|---|---|---|---|
| 2026-12-23 | Redis, Docker | File created. Nothing tested on a real Docker yet | |
| 2026-12-25 | LLM apps | Course added. No real model was called yet | |
