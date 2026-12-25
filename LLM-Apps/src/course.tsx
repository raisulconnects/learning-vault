import type { ComponentType } from 'react'
import type { Q } from './ui.tsx'
import * as idea from './lessons/idea.tsx'
import * as talking from './lessons/talking.tsx'
import * as money from './lessons/money.tsx'
import * as know from './lessons/know.tsx'
import * as trust from './lessons/trust.tsx'
import * as decide from './lessons/decide.tsx'
import * as tryIt from './lessons/try.tsx'

export type Lesson = { id: string; part: string; title: string; lead: string; C: ComponentType; quiz?: Q[] }
export const PARTS = ['The idea', 'Talking to a model', 'Speed and money', 'Knowledge and actions', 'Making it reliable', 'Choosing', 'Try it']
const quizzes: Record<string, Q[]> = { ...idea.quizzes, ...talking.quizzes, ...money.quizzes, ...know.quizzes, ...trust.quizzes, ...decide.quizzes }

const list: [id: string, part: number, title: string, lead: string, C: ComponentType][] = [
  ['why', 0, 'What an LLM app really is', 'A brilliant assistant in a room with no phone. You build everything around the room.', idea.Why],
  ['next-word', 0, 'One word at a time', 'The one simple trick behind it all, and you can watch it work.', idea.NextWord],
  ['tokens', 0, 'Tokens', 'The small bricks that text is made of, and that you pay for.', idea.Tokens],
  ['random', 0, 'Why answers change', 'Same question, new answer. That is not a bug.', idea.Random],
  ['request', 1, 'Inside a request', 'The model forgets you after each answer. Your app has to remember.', talking.Request],
  ['context', 1, 'The context window', 'A desk of fixed size. What is not on it does not exist.', talking.Context],
  ['prompts', 1, 'Prompts that hold up', 'A hand-over note for a clever colleague on their first day.', talking.Prompts],
  ['structured', 1, 'Answers your code can use', 'From nice sentences to data you can save.', talking.Structured],
  ['speed', 2, 'Why it feels slow', 'Serve the bread first.', money.Speed],
  ['cost', 2, 'What it costs', 'The meter runs for each message.', money.Cost],
  ['caching', 2, 'Prompt caching', 'Don’t read the whole book again for every question.', money.Caching],
  ['made-up', 3, 'Why models make things up', 'Sure, friendly, and wrong.', know.MadeUp],
  ['rag', 3, 'RAG: give it your documents', 'An exam where you may bring the book.', know.RagBasics],
  ['tools', 3, 'Tools: let it look things up', 'The model asks, your code does.', know.ToolsBasics],
  ['which', 3, 'Prompt, RAG or fine-tuning?', 'Better instructions, a book, a key, or a year of school.', know.Which],
  ['injection', 4, 'Prompt injection', 'When an email gives your assistant orders.', trust.Injection],
  ['evals', 4, 'Evals: know that it works', 'One good answer proves nothing.', trust.Evals],
  ['models', 4, 'Choosing a model, and plan B', 'The right size for the job, and what to do when it fails.', trust.Models],
  ['trade-offs', 5, 'Trade-offs', 'What you buy, and what you pay with.', decide.Tradeoffs],
  ['practice', 5, 'What would you do?', 'Real situations. Make the call.', decide.Practice],
  ['review', 5, 'The agent wrote this', 'It runs. It looks tidy. What is wrong with it?', decide.Review],
  ['playground', 6, 'Playground', 'Train a tiny model on any text you like.', tryIt.Playground],
  ['cheat-sheet', 6, 'Cheat sheet', 'First call, checklists, prices and a word list to come back to.', decide.Cheat],
]
export const COURSE: Lesson[] = list.map(([id, p, title, lead, C]) => ({ id, part: PARTS[p], title, lead, C, quiz: quizzes[id]?.length ? quizzes[id] : undefined }))
