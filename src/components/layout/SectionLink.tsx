"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import type { MouseEvent, ReactNode } from "react"

type SectionLinkProps = {
  sectionId: string
  children: ReactNode
  className?: string
  onClick?: () => void
}

const STORAGE_KEY = "lk-scroll-target"
const HEADER_OFFSET = 96

function scrollToSection(sectionId: string) {
  const target = document.getElementById(sectionId)

  if (!target) return

  const top =
    target.getBoundingClientRect().top +
    window.scrollY -
    HEADER_OFFSET

  window.scrollTo({
    top,
    behavior: "smooth",
  })
}

export default function SectionLink({
  sectionId,
  children,
  className,
  onClick,
}: SectionLinkProps) {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (pathname !== "/") return

    const pendingSection = sessionStorage.getItem(STORAGE_KEY)

    if (!pendingSection) return

    sessionStorage.removeItem(STORAGE_KEY)

    const timeout = window.setTimeout(() => {
      scrollToSection(pendingSection)
    }, 50)

    return () => {
      window.clearTimeout(timeout)
    }
  }, [pathname])

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return
    }

    event.preventDefault()

    onClick?.()

    if (pathname === "/") {
      scrollToSection(sectionId)
      return
    }

    sessionStorage.setItem(STORAGE_KEY, sectionId)
    router.push("/")
  }

  return (
    <a
      href={sectionId === "beranda" ? "/" : `/#${sectionId}`}
      className={className}
      onClick={handleClick}
    >
      {children}
    </a>
  )
}