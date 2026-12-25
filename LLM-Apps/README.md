# Learn how LLM apps work

An interactive course that runs on your own machine. You need no API key, and nothing is sent anywhere.

    npm install     (first time only)
    npm run dev     then open http://127.0.0.1:5201

- `src/lessons/` the lessons, one file per topic group
- `src/course.tsx` lesson order
- `src/engine/tiny.ts` the small real parts: word model, tokenizer, search, cache and cost sums
- `src/engine/texts.ts` training texts, shop rules and model prices (with their date)
- `npm test` checks the engine
