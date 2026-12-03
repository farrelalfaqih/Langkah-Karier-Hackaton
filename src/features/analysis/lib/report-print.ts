/** Expand only this report, then restore the exact screen state after print/cancel. */
export function bindAnalysisReportPrinting(
  root: Pick<HTMLElement, 'querySelectorAll'>,
  host: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  page: Pick<Document, 'title'>,
  printTitle: string,
) {
  let restore: (() => void) | undefined

  const prepare = () => {
    if (restore) return
    const previousTitle = page.title
    const sections = Array.from(root.querySelectorAll<HTMLDetailsElement>('details'))
      .map(element => ({ element, open: element.open }))
    page.title = printTitle.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180)
    sections.forEach(({ element }) => { element.open = true })
    restore = () => {
      sections.forEach(({ element, open }) => { element.open = open })
      page.title = previousTitle
    }
  }
  const finish = () => {
    restore?.()
    restore = undefined
  }

  host.addEventListener('beforeprint', prepare)
  host.addEventListener('afterprint', finish)
  return () => {
    host.removeEventListener('beforeprint', prepare)
    host.removeEventListener('afterprint', finish)
    finish()
  }
}
