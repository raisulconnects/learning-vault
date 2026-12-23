# Learn Redis by watching it move

An interactive course that runs on your own machine.

    npm install     (first time only)
    npm run dev     then open http://127.0.0.1:5199

Optional, for the "Real Redis" tab in the playground (needs Docker Desktop):

    npm run redis:up      start Redis 8 on port 6390
    npm run redis:down    stop it (your data is kept)

- `src/lessons/` the lessons, one file per topic group
- `src/course.tsx` lesson order and quiz questions
- `src/engine/miniRedis.ts` the practice Redis that runs in the page
- `server/redisBridge.ts` forwards playground commands to the real Redis
- `npm test` checks the engine and the bridge
