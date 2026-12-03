'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  PlayCircle,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpen } from '@/components/ui/theme-icons'
import * as React from 'react'

import type { LearningBlock, PublicLearningContent } from '../types'
import { LearningFormattedText } from './LearningFormattedText'

type Progress = { completedLessonIds: string[]; passedQuizIds: string[]; total: number; done: number; finished: boolean }
type Props = { course: { id: string; title: string; summary: string }; content: PublicLearningContent; enrollmentId: string | null; initialProgress: Progress | null }

function LessonBlock({ block }: { block: LearningBlock }) {
  if (block.type === 'heading') return <h3 className="mt-7 text-xl font-bold text-[color:var(--hx-091b4a)]"><LearningFormattedText text={block.text} inlineOnly /></h3>
  if (block.type === 'paragraph') return <div className="mt-5 text-[15px] leading-8 text-[color:var(--hx-34496c)]"><LearningFormattedText text={block.text} /></div>
  if (block.type === 'callout') return <div className="mt-6 rounded-xl border border-[color:var(--hx-c9eee3)] bg-[color:var(--hx-f0fbf7)] px-5 py-4 text-sm leading-7 text-[color:var(--hx-156c58)]"><LearningFormattedText text={block.text} /></div>
  if (block.type === 'image') return <figure className="mx-auto my-7 max-w-[820px] text-center"><Image src={`/api/learning/images/${block.imageId}`} alt={block.alt} width={1200} height={760} unoptimized className="mx-auto h-auto max-h-[620px] w-auto max-w-full rounded-xl border border-[color:var(--hx-e0e8f3)] object-contain" /><figcaption className="mt-2 text-sm text-[color:var(--hx-71819a)]">{block.caption}</figcaption></figure>
  return <figure className="mx-auto my-7 max-w-[820px] text-center"><div className="aspect-video overflow-hidden rounded-xl bg-[color:var(--hx-0d1f40)]"><iframe title={block.caption} src={`https://www.youtube-nocookie.com/embed/${block.videoId}`} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div><figcaption className="mt-2 text-sm text-[color:var(--hx-71819a)]">{block.caption}</figcaption></figure>
}

export function LearningCourseView({ course, content, enrollmentId, initialProgress }: Props) {
  const router = useRouter()
  const first = content.modules.flatMap((module) => [...module.lessons.map((lesson) => lesson.id), ...(module.quiz ? [module.quiz.id] : [])])
    .find((id) => !initialProgress?.completedLessonIds.includes(id) && !initialProgress?.passedQuizIds.includes(id))
    ?? content.modules[0]?.lessons[0]?.id ?? ''
  const [activeId, setActiveId] = React.useState(first)
  const [progress, setProgress] = React.useState<Progress | null>(initialProgress)
  const [answers, setAnswers] = React.useState<Record<string, number>>({})
  const [review, setReview] = React.useState<{ score: number; passed: boolean; review: Array<{ id: string; correctIndex: number; explanation: string }> } | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [message, setMessage] = React.useState<string | null>(null)
  const selectedModule = content.modules.find((module) => module.lessons.some((lesson) => lesson.id === activeId) || module.quiz?.id === activeId) ?? content.modules[0]
  const selectedLesson = selectedModule?.lessons.find((lesson) => lesson.id === activeId)
  const selectedQuiz = selectedModule?.quiz?.id === activeId ? selectedModule.quiz : null
  const allActivities = content.modules.flatMap((module) => [...module.lessons.map((lesson) => lesson.id), ...(module.quiz ? [module.quiz.id] : [])])

  async function enroll() {
    setBusy(true); setMessage(null)
    try {
      const response = await fetch(`/api/learning/courses/${course.id}/enroll`, { method: 'POST' })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error ?? 'Kelas gagal dimulai.')
      router.refresh()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Kelas gagal dimulai.') }
    finally { setBusy(false) }
  }

  async function completeLesson() {
    if (!enrollmentId || !selectedLesson) return
    setBusy(true); setMessage(null)
    try {
      const response = await fetch(`/api/learning/enrollments/${enrollmentId}/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lessonId: selectedLesson.id }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error ?? 'Progres gagal disimpan.')
      setProgress(body.progress)
      const nextId = allActivities[allActivities.indexOf(selectedLesson.id) + 1]
      if (nextId) { setActiveId(nextId); setReview(null); setAnswers({}) }
      else setMessage('Materi selesai. Progresmu sudah tersimpan.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Progres gagal disimpan.') }
    finally { setBusy(false) }
  }

  async function submitQuiz() {
    if (!enrollmentId || !selectedQuiz) return
    setBusy(true); setMessage(null)
    try {
      const response = await fetch(`/api/learning/enrollments/${enrollmentId}/quiz`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ quizId: selectedQuiz.id, answers }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error ?? 'Jawaban gagal dikirim.')
      setReview(body); setProgress(body.progress)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Jawaban gagal dikirim.') }
    finally { setBusy(false) }
  }

  const outline = <div className="space-y-2">{content.modules.map((module, index) => <details key={module.id} open={module.id === selectedModule?.id} className="group rounded-xl border border-[color:var(--hx-e0e9f5)] bg-white p-2">
    <summary className="cursor-pointer list-none rounded-lg px-3 py-2 text-sm font-bold text-[color:var(--hx-18345e)] [&::-webkit-details-marker]:hidden">{index + 1}. {module.title}</summary>
    <div className="mt-1 space-y-1">{module.lessons.map((lesson) => <button key={lesson.id} type="button" onClick={() => { setActiveId(lesson.id); setReview(null); setMessage(null) }} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${activeId === lesson.id ? 'bg-[color:var(--hx-e8f1ff)] font-semibold text-brand-700' : 'text-[color:var(--hx-536785)] hover:bg-[color:var(--hx-f5f8fd)]'}`}>
      {progress?.completedLessonIds.includes(lesson.id) ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[color:var(--hx-0d9c70)]" /> : <Circle className="h-4 w-4 shrink-0 text-[color:var(--hx-95a6be)]" />}{lesson.title}</button>)}
      {module.quiz && <button type="button" onClick={() => { setActiveId(module.quiz!.id); setReview(null); setMessage(null) }} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${activeId === module.quiz.id ? 'bg-[color:var(--hx-e8f1ff)] font-semibold text-brand-700' : 'text-[color:var(--hx-536785)] hover:bg-[color:var(--hx-f5f8fd)]'}`}>
        {progress?.passedQuizIds.includes(module.quiz.id) ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[color:var(--hx-0d9c70)]" /> : <Circle className="h-4 w-4 shrink-0 text-[color:var(--hx-95a6be)]" />}{module.quiz.title}</button>}
    </div>
  </details>)}</div>

  return <div className="mx-auto max-w-[1450px] pb-8">
    <Link href="/dashboard/kelas" className="inline-flex items-center gap-2 text-sm font-medium text-[color:var(--hx-637999)] hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Semua kelas</Link>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><span className="text-xs font-bold uppercase tracking-[.14em] text-brand-600">{course.title}</span><h1 className="mt-2 text-3xl font-bold tracking-tight text-[color:var(--hx-091b4a)]">{enrollmentId && selectedLesson ? selectedLesson.title : enrollmentId && selectedQuiz ? selectedQuiz.title : course.title}</h1><p className="mt-2 text-sm text-[color:var(--hx-607596)]">{enrollmentId && selectedModule ? `Modul ${content.modules.indexOf(selectedModule) + 1} · ${selectedModule.title}` : course.summary}</p></div>{progress && <span className="text-sm font-semibold text-brand-700">{progress.done} dari {progress.total} aktivitas</span>}</div>
    {enrollmentId ? <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <article className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white px-5 py-6 sm:px-8">
        {selectedLesson ? <><div className="space-y-2">{selectedLesson.blocks.map((block) => <LessonBlock key={block.id} block={block} />)}</div><div className="mt-7 flex justify-end border-t border-[color:var(--hx-e8edf5)] pt-5"><button type="button" onClick={completeLesson} disabled={busy || progress?.completedLessonIds.includes(selectedLesson.id)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white disabled:bg-[color:var(--hx-a9c5f5)]"><Check className="h-4 w-4" />{progress?.completedLessonIds.includes(selectedLesson.id) ? 'Sudah selesai' : 'Tandai selesai'}</button></div></> : selectedQuiz ? <div className="space-y-5"><div><span className="text-xs font-bold uppercase tracking-[.15em] text-brand-600">Kuis modul</span><h2 className="mt-2 text-xl font-bold">{selectedQuiz.title}</h2><p className="mt-2 text-sm text-[color:var(--hx-607596)]">Nilai lulus {selectedQuiz.passingPercent}%. Kamu boleh mencoba lagi.</p></div>{selectedQuiz.questions.map((question, index) => <fieldset key={question.id} className="rounded-xl border border-[color:var(--hx-dce8f7)] p-5"><legend className="px-1 text-sm font-bold text-[color:var(--hx-1c3155)]"><span className="mr-1">{index + 1}.</span><LearningFormattedText text={question.prompt} inlineOnly /></legend><div className="mt-2 space-y-2">{question.options.map((option, optionIndex) => <label key={optionIndex} className="flex cursor-pointer items-center gap-3 rounded-lg border border-[color:var(--hx-e3eaf5)] p-3 text-sm text-[color:var(--hx-405675)] hover:bg-[color:var(--hx-f5f9ff)]"><input type="radio" name={question.id} checked={answers[question.id] === optionIndex} onChange={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))} /><span className="min-w-0 flex-1"><LearningFormattedText text={option} inlineOnly /></span></label>)}</div>{review && <div className="mt-3 text-sm text-[color:var(--hx-405675)]"><LearningFormattedText text={review.review.find((item) => item.id === question.id)?.explanation ?? ''} /></div>}</fieldset>)}{review && <p className={`rounded-xl p-4 text-sm font-semibold ${review.passed ? 'bg-[color:var(--hx-eafaf3)] text-[color:var(--hx-087455)]' : 'bg-[color:var(--hx-fff7e7)] text-[color:var(--hx-9b6500)]'}`}>Nilai {review.score}%. {review.passed ? 'Kuis lulus dan progres tersimpan.' : 'Belum lulus. Baca lagi materinya lalu coba ulang.'}</p>}<button type="button" onClick={submitQuiz} disabled={busy} className="min-h-11 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white disabled:opacity-60">Kirim jawaban</button></div> : null}
        {message && <p role="status" className="mt-4 rounded-xl bg-[color:var(--hx-eef5ff)] p-3 text-sm text-[color:var(--hx-24569a)]">{message}</p>}
      </article>
      <aside className="xl:sticky xl:top-24"><details className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-5 xl:hidden"><summary className="cursor-pointer font-bold text-[color:var(--hx-091b4a)]">Daftar Materi · {progress?.done ?? 0}/{progress?.total ?? 0}</summary><div className="mt-4">{outline}</div></details><div className="hidden rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-5 xl:block"><div className="flex items-center justify-between"><h2 className="text-lg font-bold text-[color:var(--hx-091b4a)]">Daftar Materi</h2><BookOpen className="h-5 w-5 text-brand-600" /></div><p className="mt-2 text-sm text-[color:var(--hx-607596)]">{progress?.done ?? 0} dari {progress?.total ?? 0} aktivitas</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-[color:var(--hx-e4edfb)]"><div className="h-full rounded-full bg-brand-600" style={{ width: `${progress?.total ? Math.round(progress.done / progress.total * 100) : 0}%` }} /></div><div className="mt-5">{outline}</div></div></aside>
    </div> : <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]"><div className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-6 sm:p-8"><h2 className="text-xl font-bold text-[color:var(--hx-091b4a)]">Isi kelas</h2><div className="mt-4 space-y-4">{content.modules.map((module, index) => <div key={module.id} className="border-t border-[color:var(--hx-e4eaf3)] pt-4"><h3 className="font-bold text-[color:var(--hx-18345e)]">{index + 1}. {module.title}</h3><p className="mt-1 text-sm text-[color:var(--hx-607596)]">{module.description}</p><p className="mt-2 text-xs text-[color:var(--hx-8292aa)]">{module.lessons.length} materi{module.quiz ? ' · 1 kuis' : ''}</p></div>)}</div></div><div className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-6"><PlayCircle className="h-8 w-8 text-brand-600" /><h2 className="mt-4 text-lg font-bold">Mulai belajar</h2><p className="mt-2 text-sm leading-6 text-[color:var(--hx-607596)]">Belajar sesuai ritmemu. Materi dan progres tersimpan di akunmu.</p><button type="button" onClick={enroll} disabled={busy} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white disabled:opacity-60">Mulai kelas<ArrowRight className="h-4 w-4" /></button>{message && <p role="alert" className="mt-3 text-sm text-red-600">{message}</p>}</div></div>}
  </div>
}
