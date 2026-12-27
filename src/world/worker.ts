import { runner, type Answer, type Job } from './jobs.ts'
const scope = self as unknown as { onmessage: (e: MessageEvent<Job>) => void; postMessage(m: Answer, t: ArrayBufferLike[]): void }, run = runner()
scope.onmessage = e => { const { answer, move } = run(e.data); scope.postMessage(answer, move) }
