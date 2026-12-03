'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  CheckCircle2,
  Eye,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpenText } from '@/components/ui/theme-icons'
import { useRouter } from 'next/navigation'
import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { BLOG_CATEGORIES, BLOG_TAG_SUGGESTIONS, slugifyBlogTitle } from '@/features/blog/content'

export type AdminBlogArticle = {
  id: string
  slug: string
  title: string
  description: string
  authorName: string
  category: string
  tags: string[]
  content: string
  status: string
  coverImagePath: string | null
  publishedAt: string | null
  updatedAt: string
}

const EMPTY_CONTENT = `## Pembuka
Jelaskan konteks dan manfaat yang akan pembaca dapatkan dari artikel ini.

## Langkah yang bisa dilakukan
- Tulis langkah pertama secara jelas.
- Tambahkan langkah berikutnya yang mudah dipraktikkan.

## Penutup
Rangkum poin penting dan berikan tindakan berikutnya untuk pembaca.`

export function BlogAdminPanel({ initialArticles }: { initialArticles: AdminBlogArticle[] }) {
  const router = useRouter()
  const formRef = React.useRef<HTMLFormElement>(null)
  const noticeRef = React.useRef<HTMLDivElement>(null)
  const [editing, setEditing] = React.useState<AdminBlogArticle | null>(null)
  const [title, setTitle] = React.useState('')
  const [slug, setSlug] = React.useState('')
  const [slugEdited, setSlugEdited] = React.useState(false)
  const [status, setStatus] = React.useState<'draft' | 'published'>('draft')
  const [authorName, setAuthorName] = React.useState('Tim Langkah Karier')
  const [category, setCategory] = React.useState('Tips CV')
  const [tags, setTags] = React.useState('')
  const [preview, setPreview] = React.useState<string | null>(null)
  const [removeCover, setRemoveCover] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [success, setSuccess] = React.useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = React.useState<AdminBlogArticle | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => () => {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
  }, [preview])

  // The notice renders above the form; keep it in view when it appears so
  // errors are not missed while the long form is scrolled down.
  React.useEffect(() => {
    if ((error || success) && noticeRef.current) {
      requestAnimationFrame(() => noticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }
  }, [error, success])

  function resetEditor() {
    setEditing(null); setTitle(''); setSlug(''); setSlugEdited(false); setStatus('draft'); setAuthorName('Tim Langkah Karier'); setCategory('Tips CV'); setTags('')
    setPreview(null); setRemoveCover(false); setError(null); formRef.current?.reset()
  }

  function editArticle(article: AdminBlogArticle) {
    setEditing(article); setTitle(article.title); setSlug(article.slug); setSlugEdited(true)
    setStatus(article.status === 'published' ? 'published' : 'draft')
    setAuthorName(article.authorName); setCategory(article.category); setTags(article.tags.join(', '))
    setPreview(article.coverImagePath ? `/api/blog/images/${article.id}` : null)
    setRemoveCover(false); setError(null); setSuccess(null)
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  function changeTitle(value: string) {
    setTitle(value)
    if (!slugEdited) setSlug(slugifyBlogTitle(value))
  }

  function selectCover(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(file)); setRemoveCover(false)
  }

  function removeSelectedCover() {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    const input = formRef.current?.querySelector<HTMLInputElement>('input[name="cover"]')
    if (input) input.value = ''
    setPreview(null); setRemoveCover(true)
  }

  async function saveArticle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    setLoading(true); setError(null); setSuccess(null)
    const form = new FormData(event.currentTarget)
    form.set('title', title); form.set('slug', slug); form.set('status', status)
    form.set('authorName', authorName); form.set('category', category); form.set('tags', tags)
    form.set('removeCover', String(removeCover))
    try {
      const response = await fetch(editing ? `/api/admin/blog/${editing.id}` : '/api/admin/blog', {
        method: editing ? 'PATCH' : 'POST', body: form,
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Artikel gagal disimpan.')
      setSuccess(status === 'published' ? 'Artikel tersimpan dan sudah terbit.' : 'Draft artikel berhasil disimpan.')
      resetEditor(); router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Artikel gagal disimpan.')
    } finally { setLoading(false) }
  }

  async function deleteArticle() {
    if (!pendingDelete) return
    setDeleting(true); setError(null)
    try {
      const response = await fetch(`/api/admin/blog/${pendingDelete.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Artikel gagal dihapus.')
      if (editing?.id === pendingDelete.id) resetEditor()
      setPendingDelete(null); setSuccess('Artikel berhasil dihapus.'); router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Artikel gagal dihapus.') }
    finally { setDeleting(false) }
  }

  return <>
    {(error || success) && <div ref={noticeRef} role={error ? 'alert' : 'status'} className={`scroll-mt-24 rounded-xl border px-4 py-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error ?? success}</div>}
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.04fr)_minmax(380px,.96fr)]">
      <form ref={formRef} onSubmit={saveArticle} className="scroll-mt-24 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:var(--hx-eaf3ff)] text-brand-600"><BookOpenText className="h-5 w-5" /></span><div><h2 className="font-bold text-[color:var(--hx-091b4a)]">{editing ? 'Edit artikel' : 'Tulis artikel baru'}</h2><p className="text-xs text-[color:var(--hx-607ca7)]">Simpan dahulu sebagai draft atau langsung terbitkan.</p></div></div>
          {editing && <button type="button" onClick={resetEditor} className="rounded-lg border border-[color:var(--hx-d9e5f5)] px-3 py-2 text-xs font-bold text-[color:var(--hx-526987)]">Artikel baru</button>}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2 text-sm font-semibold text-[color:var(--hx-20375c)]">Judul artikel<input value={title} onChange={(event) => changeTitle(event.target.value)} required minLength={5} maxLength={200} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3 outline-none focus:border-brand-500" placeholder="Contoh: 7 Cara Membuat CV ATS-Friendly" /></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Slug URL<input value={slug} onChange={(event) => { setSlug(event.target.value.toLowerCase()); setSlugEdited(true) }} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3 font-mono text-sm outline-none focus:border-brand-500" placeholder="cara-membuat-cv" /></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Nama penulis<input name="authorName" value={authorName} onChange={(event) => setAuthorName(event.target.value)} required minLength={2} maxLength={100} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3 outline-none focus:border-brand-500" placeholder="Contoh: Farrel Al Faqih" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Nama ini tampil sebagai byline di halaman publik.</span></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Klasifikasi artikel<input name="category" list="blog-categories" value={category} onChange={(event) => setCategory(event.target.value)} required maxLength={80} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3 outline-none focus:border-brand-500" placeholder="Tips CV" /><datalist id="blog-categories">{BLOG_CATEGORIES.map((item) => <option key={item} value={item} />)}</datalist><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Pilih saran yang tersedia atau tulis klasifikasi baru.</span></label>
          <label className="sm:col-span-2 text-sm font-semibold text-[color:var(--hx-20375c)]">Ringkasan<textarea name="description" defaultValue={editing?.description ?? ''} key={`description-${editing?.id ?? 'new'}`} required minLength={20} maxLength={500} rows={3} className="mt-1.5 w-full resize-y rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3 leading-6 outline-none focus:border-brand-500" placeholder="Ringkasan singkat yang tampil di kartu artikel dan mesin pencari." /></label>
          <label className="sm:col-span-2 text-sm font-semibold text-[color:var(--hx-20375c)]">Tag <span className="font-normal text-[color:var(--hx-7184a1)]">(pisahkan dengan koma)</span><input name="tags" value={tags} onChange={(event) => setTags(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3 outline-none focus:border-brand-500" placeholder="CV ATS, Fresh Graduate, Recruiter" /><span className="mt-2 flex flex-wrap gap-1.5">{BLOG_TAG_SUGGESTIONS.map((tag) => <button key={tag} type="button" onClick={() => { const values = tags.split(',').map((item) => item.trim()).filter(Boolean); if (!values.includes(tag)) setTags([...values, tag].join(', ')) }} className="rounded-full border border-[color:var(--hx-d5e3f5)] bg-[color:var(--hx-f7faff)] px-2.5 py-1 text-[10px] font-bold text-[color:var(--hx-56739a)]">+ {tag}</button>)}</span></label>
        </div>

        <div className="mt-4 rounded-xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f7faff)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold text-[color:var(--hx-20375c)]">Gambar cover</p><p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">JPG, PNG, atau WebP · maksimal 5 MB.</p></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[color:var(--hx-bfd3f1)] bg-white px-3 py-2 text-xs font-bold text-brand-700"><ImagePlus className="h-4 w-4" />Pilih gambar<input name="cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectCover} className="sr-only" /></label></div>
          {preview && !removeCover && <div className="mt-4 overflow-hidden rounded-xl border border-[color:var(--hx-d7e3f3)] bg-white"><Image src={preview} alt="Pratinjau cover artikel" width={900} height={480} unoptimized className="h-48 w-full object-cover" /><button type="button" onClick={removeSelectedCover} className="w-full border-t border-[color:var(--hx-e3ebf6)] px-3 py-2 text-xs font-bold text-red-600">Hapus cover</button></div>}
        </div>

        <label className="mt-4 block text-sm font-semibold text-[color:var(--hx-20375c)]">Isi artikel<textarea name="content" defaultValue={editing?.content ?? EMPTY_CONTENT} key={`content-${editing?.id ?? 'new'}`} required minLength={100} rows={18} className="mt-1.5 w-full resize-y rounded-xl border border-[color:var(--hx-cddbf0)] px-4 py-3 font-mono text-sm leading-6 outline-none focus:border-brand-500" /></label>
        <p className="mt-2 text-xs leading-5 text-[color:var(--hx-7184a1)]">Gunakan <strong>## Subjudul</strong> untuk bagian baru, baris kosong untuk paragraf baru, dan <strong>- poin</strong> untuk daftar.</p>

        <div className="mt-5 flex flex-col gap-3 border-t border-[color:var(--hx-e7eef8)] pt-5 sm:flex-row sm:items-end sm:justify-between">
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Status<select value={status} onChange={(event) => setStatus(event.target.value as 'draft' | 'published')} className="mt-1.5 block min-w-44 rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3"><option value="draft">Draft — belum publik</option><option value="published">Terbit — tampil di blog</option></select></label>
          <button disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60">{loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{editing ? 'Simpan Perubahan' : 'Simpan Artikel'}</button>
        </div>
      </form>

      <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold text-[color:var(--hx-091b4a)]">Daftar artikel</h2><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">{initialArticles.length} artikel buatan admin</p></div><Link href="/blog" target="_blank" className="inline-flex items-center gap-2 text-xs font-bold text-brand-700">Lihat blog <Eye className="h-4 w-4" /></Link></div>
        <div className="mt-5 space-y-3">
          {initialArticles.length === 0 ? <div className="rounded-xl border border-dashed border-[color:var(--hx-cbdcf3)] px-5 py-12 text-center"><Plus className="mx-auto h-7 w-7 text-[color:var(--hx-78a4e9)]" /><p className="mt-3 text-sm font-bold text-[color:var(--hx-20375c)]">Belum ada artikel admin</p><p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">Artikel bawaan tetap tampil di halaman publik.</p></div> : initialArticles.map((article) => <article key={article.id} className="rounded-xl border border-[color:var(--hx-e1eaf6)] p-4">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${article.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{article.status === 'published' ? 'TERBIT' : 'DRAFT'}</span><span className="text-[11px] font-semibold text-[color:var(--hx-7184a1)]">{article.category}</span></div><h3 className="mt-2 font-bold leading-6 text-heading">{article.title}</h3><p className="mt-1 text-[11px] font-semibold text-[color:var(--hx-607ca7)]">Oleh {article.authorName}</p><p className="mt-1 truncate font-mono text-[11px] text-[color:var(--hx-8494aa)]">/blog/{article.slug}</p></div>{article.status === 'published' && <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-emerald-500" />}</div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[color:var(--hx-edf2f8)] pt-3"><button type="button" onClick={() => editArticle(article)} className="inline-flex items-center gap-1.5 rounded-lg bg-[color:var(--hx-edf4ff)] px-3 py-2 text-xs font-bold text-brand-700"><Pencil className="h-3.5 w-3.5" />Edit</button>{article.status === 'published' && <Link href={`/blog/${article.slug}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--hx-dbe6f5)] px-3 py-2 text-xs font-bold text-[color:var(--hx-526987)]"><Eye className="h-3.5 w-3.5" />Lihat</Link>}<button type="button" onClick={() => setPendingDelete(article)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-red-600"><Trash2 className="h-3.5 w-3.5" />Hapus</button></div>
          </article>)}
        </div>
      </section>
    </div>

    <ConfirmationDialog open={pendingDelete !== null} variant="danger" title="Hapus artikel ini?" description="Artikel dan gambar cover akan dihapus permanen. Tindakan ini tidak dapat dibatalkan." confirmLabel="Ya, Hapus Artikel" cancelLabel="Batal" busy={deleting} details={pendingDelete ? <p className="font-bold text-[color:var(--hx-263756)]">{pendingDelete.title}</p> : null} onCancel={() => { if (!deleting) setPendingDelete(null) }} onConfirm={deleteArticle} />
  </>
}
