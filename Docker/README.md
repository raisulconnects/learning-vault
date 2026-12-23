# Learn Docker by watching it ship

An interactive course that runs on your own machine. You do not need Docker installed to take it.

    npm install     (first time only)
    npm run dev     then open http://127.0.0.1:5200

- `src/lessons/` the lessons, one file per topic group
- `src/course.tsx` lesson order
- `src/engine/miniDocker.ts` the practice Docker that runs in the page
- `npm test` checks the engine

## Run the course in Docker

Once you have Docker Desktop running, this folder is also a real example to learn from.
Read `Dockerfile` and `compose.yaml` first, then:

    docker compose up --build     then open http://localhost:8088
    docker compose down           stop and remove it
