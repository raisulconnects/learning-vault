import type { ComponentType } from 'react'
import type { Q } from './ui.tsx'
import { Why, Inside, Types } from './lessons/basics.tsx'
import { Expiry, Evict, Persist } from './lessons/health.tsx'
import { Caching, Failures, RateLimit, Messaging, Locks } from './lessons/patterns.tsx'
import { AiApp, Semantic } from './lessons/ai.tsx'
import { Scaling } from './lessons/scale.tsx'
import { Tradeoffs, Practice, Playground, Cheat } from './lessons/decide.tsx'

export type Lesson = { id: string; part: string; title: string; lead: string; C: ComponentType; quiz?: Q[] }
export const PARTS = ['The idea', 'Living in memory', 'Everyday patterns', 'Redis and AI', 'Growing and choosing', 'Try it']
const q = (q: string, options: string[], answer: number, why: string): Q => ({ q, options, answer, why })

export const COURSE: Lesson[] = [
  { id: 'why', part: PARTS[0], title: 'Why Redis exists', lead: 'Your database is a storeroom. Redis is the kitchen counter.', C: Why, quiz: [
    q('Why is Redis so fast?', ['It keeps its data in memory', 'It compresses everything', 'It skips the network'], 0, 'Memory is far quicker than disk. The network trip remains, and is usually the biggest part of the wait.'),
    q('You run three copies of your app. Why not keep sessions in a variable?', ['Variables are slower than Redis', 'Each copy has its own variable, so they disagree', 'Variables cannot hold text'], 1, 'Someone logs in on copy 1, the next request lands on copy 2, and copy 2 has never seen them.')] },
  { id: 'inside', part: PARTS[0], title: 'How it works inside', lead: 'One worker, one line, and why that is a strength.', C: Inside, quiz: [
    q('Someone runs KEYS * on a server with 50 million keys. What do other users notice?', ['Nothing, it uses another thread', 'Everything waits until it is done', 'Only writes are slow'], 1, 'Commands run one at a time. SCAN does the same job in small bites.'),
    q('Two servers send INCR at the same instant. Can a count get lost?', ['No, each command runs fully before the next', 'Yes, unless you add a lock'], 0, 'INCR reads, adds and stores in one atomic step.')] },
  { id: 'types', part: PARTS[0], title: 'Data types you can touch', lead: 'Strings, hashes, lists, sets, rankings and streams.', C: Types, quiz: [
    q('You need the ten most read articles, live.', ['List', 'Sorted set', 'Hash'], 1, 'Use the reads as the score. ZINCRBY on each view, ZRANGE with REV for the top ten.'),
    q('A cart changes one quantity at a time. Which type suits it?', ['Hash', 'One JSON string', 'Set'], 0, 'HINCRBY changes one field. With a JSON string you would rewrite everything, and could overwrite someone else’s change.')] },
  { id: 'expiry', part: PARTS[1], title: 'Keys that expire', lead: 'Put a use-by date on data and never write cleanup code.', C: Expiry, quiz: [
    q('A key has 40 seconds left. You run a plain SET on it. What is its TTL now?', ['Still 40 seconds', 'It starts at 40 again', 'None, it stays forever'], 2, 'A plain SET replaces the key and removes the TTL. Add EX or KEEPTTL.')] },
  { id: 'eviction', part: PARTS[1], title: 'When memory is full', lead: 'Something has to go. You decide what.', C: Evict, quiz: [
    q('Your cache suddenly refuses all writes with an OOM error. Likely cause?', ['The policy is noeviction', 'The TTLs are too short', 'Too many replicas'], 0, 'With the default policy, a full Redis refuses writes. Use allkeys-lru for a cache.')] },
  { id: 'persistence', part: PARTS[1], title: 'Surviving a crash', lead: 'Pull the plug and see what is left.', C: Persist, quiz: [
    q('With AOF set to everysec, a power cut costs you roughly…', ['Nothing at all', 'About the last second of writes', 'Everything since the last snapshot'], 1, 'The log is pushed to disk once per second. “always” is safer and slower.')] },
  { id: 'caching', part: PARTS[2], title: 'Caching, step by step', lead: 'The main reason people reach for Redis.', C: Caching, quiz: [
    q('A price changes. What is the safest usual order?', ['Delete the cache, then update the database', 'Update the database, then delete the cached copy', 'Only update the cache'], 1, 'If you delete first, a reader can put the old price back before the database changes.'),
    q('Your hit rate falls from 98% to 90%. Load on the database is now about…', ['8% higher', 'Twice as high', 'Five times as high'], 2, 'Misses went from 2 in 100 to 10 in 100. That is five times more.')] },
  { id: 'failures', part: PARTS[2], title: 'When caches bite', lead: 'Stampedes, avalanches and other things with scary names.', C: Failures, quiz: [
    q('One very popular key expires and 5,000 requests rebuild it. This is…', ['A stampede', 'An avalanche', 'Penetration'], 0, 'One key, many requests: stampede. Many keys at once: avalanche. Keys that never existed: penetration.')] },
  { id: 'rate-limits', part: PARTS[2], title: 'Rate limiting', lead: 'One shared bouncer for all your doors.', C: RateLimit, quiz: [
    q('Why can a fixed window let through twice the limit?', ['Redis miscounts', 'A burst just before and just after the reset both count as fresh', 'The TTL is not exact'], 1, 'Five at 9.9 s and five at 10.1 s are in different windows, although they are 0.2 s apart.')] },
  { id: 'messaging', part: PARTS[2], title: 'Queues and messages', lead: 'What happens when nobody is listening?', C: Messaging, quiz: [
    q('An invoice must be sent even if the mail worker is restarting. What do you avoid?', ['Streams', 'Pub/Sub', 'A list'], 1, 'Pub/Sub stores nothing, so an offline listener misses the message for good.')] },
  { id: 'locks', part: PARTS[2], title: 'Locks', lead: 'Only one at a time, please. And why that is hard.', C: Locks, quiz: [
    q('Why store a random token in the lock?', ['To encrypt it', 'So you only release a lock that is still yours', 'To make it faster'], 1, 'If your lock expired and someone else took it, a plain DEL would remove theirs.')] },
  { id: 'ai-apps', part: PARTS[3], title: 'Redis inside an AI app', lead: 'Follow one chat message through the whole system.', C: AiApp, quiz: [
    q('Why must your app load the chat history for each message?', ['The model remembers nothing between requests', 'Redis deletes it after reading', 'To count users'], 0, 'The model only knows what is in the request. The memory of a chatbot lives in your app’s storage.')] },
  { id: 'semantic-cache', part: PARTS[3], title: 'Caching by meaning', lead: 'Reuse AI answers when the words differ, without fooling people.', C: Semantic, quiz: [
    q('You lower the similarity limit from 0.95 to 0.80. What happens?', ['More hits, and more wrong answers', 'Fewer hits, and more exact ones', 'Only the speed changes'], 0, 'A looser rule accepts questions that merely look alike.')] },
  { id: 'scaling', part: PARTS[4], title: 'Scaling and failover', lead: 'Copies for safety, slices for size.', C: Scaling, quiz: [
    q('Redis said OK to a write, then the primary died. Is the write safe?', ['Yes, OK means every replica has it', 'Not surely, replicas are updated a moment later'], 1, 'Replication is asynchronous. The replica that takes over may not have the last writes.')] },
  { id: 'trade-offs', part: PARTS[4], title: 'Trade-offs and alternatives', lead: 'When to use it, when not to, and what else there is.', C: Tradeoffs },
  { id: 'practice', part: PARTS[4], title: 'What would you do?', lead: 'Nine real situations. Make the call.', C: Practice },
  { id: 'playground', part: PARTS[5], title: 'Playground', lead: 'Type real commands and see memory change.', C: Playground },
  { id: 'cheat-sheet', part: PARTS[5], title: 'Cheat sheet', lead: 'Commands, checklists and a word list to come back to.', C: Cheat },
]
