import type { ComponentType } from 'react'
import type { Q } from './ui.tsx'
import * as idea from './lessons/idea.tsx'
import * as images from './lessons/images.tsx'
import * as running from './lessons/running.tsx'
import * as together from './lessons/together.tsx'
import * as ai from './lessons/ai.tsx'
import * as decide from './lessons/decide.tsx'
import * as tryIt from './lessons/try.tsx'

export type Lesson = { id: string; part: string; title: string; lead: string; C: ComponentType; quiz?: Q[] }
export const PARTS = ['The idea', 'Images', 'Running containers', 'Many containers', 'Docker and AI', 'Choosing', 'Try it']
const quizzes: Record<string, Q[]> = { ...idea.quizzes, ...images.quizzes, ...running.quizzes, ...together.quizzes, ...ai.quizzes, ...decide.quizzes, ...tryIt.quizzes }

const list: [id: string, part: number, title: string, lead: string, C: ComponentType][] = [
  ['why', 0, 'Why Docker exists', '“But it works on my machine.” Ship the machine too.', idea.Why],
  ['vs-vms', 0, 'Containers and virtual machines', 'A flat in a building, or a whole house.', idea.VsVm],
  ['inside', 0, 'What a container really is', 'No magic box. A normal process with blinkers on.', idea.Inside],
  ['layers', 1, 'Images are stacks of layers', 'Like see-through sheets laid on top of each other.', images.Layers],
  ['dockerfile', 1, 'Writing a Dockerfile', 'A recipe that anyone can cook, with the same result.', images.Dockerfile],
  ['build-cache', 1, 'Fast builds', 'Why one line in the wrong place costs you minutes.', images.Cache],
  ['small-and-safe', 1, 'Small and safe images', 'Ship the cake, not the kitchen.', images.Slim],
  ['lifecycle', 2, 'The life of a container', 'Create, run, stop, remove. And where the files go.', running.Lifecycle],
  ['volumes', 2, 'Keeping your data', 'Containers are throwaway. Your database is not.', running.Volumes],
  ['networking', 2, 'Ports and networks', 'How a request finds its way into the box.', running.Network],
  ['config-and-limits', 2, 'Settings, secrets and limits', 'Same image, different place.', running.Settings],
  ['compose', 3, 'Several containers with Compose', 'One file, one command, the whole app.', together.Compose],
  ['registries', 3, 'Sharing images', 'Tags, registries, and why “latest” will bite you.', together.Registry],
  ['production', 3, 'Running it for real', 'Health checks, restarts, updates, and where Kubernetes comes in.', together.Production],
  ['ai-apps', 4, 'Docker in AI projects', 'Models, GPUs, huge images, and keeping them under control.', ai.AiApps],
  ['ai-sandboxes', 4, 'Letting AI run code safely', 'A room with a lock on the door, for code nobody has read.', ai.Sandbox],
  ['trade-offs', 5, 'Trade-offs and alternatives', 'When Docker helps, when it gets in the way.', decide.Tradeoffs],
  ['practice', 5, 'What would you do?', 'Real situations. Make the call.', decide.Practice],
  ['playground', 6, 'Playground', 'Type docker commands and see what changes.', tryIt.Playground],
  ['cheat-sheet', 6, 'Cheat sheet', 'Commands, checklists and a word list to come back to.', decide.Cheat],
]
export const COURSE: Lesson[] = list.map(([id, p, title, lead, C]) => ({ id, part: PARTS[p], title, lead, C, quiz: quizzes[id]?.length ? quizzes[id] : undefined }))
