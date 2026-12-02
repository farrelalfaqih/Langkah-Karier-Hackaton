/**
 * DIHASILKAN oleh scripts/theme-icons.cjs. Jangan diedit tangan; ubah tabel PAIRS di skrip itu.
 *
 * Pasangan ikon terang → Halloween. Nama ekspor sama dengan ikon lucide aslinya (dengan atau tanpa
 * akhiran "Icon"), jadi untuk memakai versi bertema cukup ganti sumber impor:
 *
 *   import { SparklesIcon } from '@/components/ui/theme-icons'
 *
 * Yang sengaja TIDAK ada di sini: ikon fungsional (panah, tutup, tambah, centang, hapus, edit, simpan,
 * cari, menu, keluar, loading), ikon status, dan ikon navigasi sidebar.
 */
import {
  AwardIcon as LAward,
  BookOpenIcon as LBookOpen,
  BookOpenCheckIcon as LBookOpenCheck,
  BookOpenTextIcon as LBookOpenText,
  BotIcon as LBot,
  BrainCircuitIcon as LBrainCircuit,
  BriefcaseIcon as LBriefcase,
  BriefcaseBusinessIcon as LBriefcaseBusiness,
  CalendarIcon as LCalendar,
  CalendarCheckIcon as LCalendarCheck,
  CalendarClockIcon as LCalendarClock,
  CalendarDaysIcon as LCalendarDays,
  ClipboardListIcon as LClipboardList,
  ClockIcon as LClock,
  Clock3Icon as LClock3,
  CoinsIcon as LCoins,
  CompassIcon as LCompass,
  CrownIcon as LCrown,
  FilePenLineIcon as LFilePenLine,
  FileQuestionIcon as LFileQuestion,
  FileTextIcon as LFileText,
  GraduationCapIcon as LGraduationCap,
  LayoutTemplateIcon as LLayoutTemplate,
  LibraryBigIcon as LLibraryBig,
  LightbulbIcon as LLightbulb,
  RocketIcon as LRocket,
  ShieldCheckIcon as LShieldCheck,
  ShoppingCartIcon as LShoppingCart,
  SparklesIcon as LSparkles,
  StickyNoteIcon as LStickyNote,
  TicketIcon as LTicket,
  TicketPercentIcon as LTicketPercent,
  TrophyIcon as LTrophy,
  WalletCardsIcon as LWalletCards,
  CandyIcon as HCandy,
  CandyCaneIcon as HCandyCane,
  CastleIcon as HCastle,
  FeatherIcon as HFeather,
  FlashlightIcon as HFlashlight,
  FlaskConicalIcon as HFlaskConical,
  GemIcon as HGem,
  GhostIcon as HGhost,
  HourglassIcon as HHourglass,
  KeyRoundIcon as HKeyRound,
  OrbitIcon as HOrbit,
  ScrollIcon as HScroll,
  ScrollTextIcon as HScrollText,
  SkullIcon as HSkull,
  SwordsIcon as HSwords,
  WandSparklesIcon as HWandSparkles,
} from 'lucide-react'

import { PumpkinIcon } from './halloween-icons'
import { themedIcon } from './theme-icon'

export const SparklesIcon = themedIcon(LSparkles, HWandSparkles) // fitur AI → tongkat sihir
export const BotIcon = themedIcon(LBot, HGhost) // asisten AI → hantu
export const BrainCircuitIcon = themedIcon(LBrainCircuit, HOrbit) // kecerdasan AI → bola kristal
export const RocketIcon = themedIcon(LRocket, HWandSparkles) // mulai/luncurkan → tongkat sihir
export const CoinsIcon = themedIcon(LCoins, HCandy) // saldo Kredit → permen
export const CrownIcon = themedIcon(LCrown, HGem) // Langkah Go → permata
export const AwardIcon = themedIcon(LAward, HGem) // penghargaan → permata
export const WalletCardsIcon = themedIcon(LWalletCards, HGem) // paket & kredit → permata
export const TicketIcon = themedIcon(LTicket, HCandyCane) // voucher → permen tongkat
export const TicketPercentIcon = themedIcon(LTicketPercent, HCandyCane) // voucher/diskon → permen tongkat
export const ShoppingCartIcon = themedIcon(LShoppingCart, HCandyCane) // beli paket → permen tongkat
export const CompassIcon = themedIcon(LCompass, HFlashlight) // langkah berikutnya → senter
export const FilePenLineIcon = themedIcon(LFilePenLine, HScrollText) // CV → gulungan mantra
export const FileTextIcon = themedIcon(LFileText, HScroll) // laporan → gulungan
export const LayoutTemplateIcon = themedIcon(LLayoutTemplate, HScroll) // template → gulungan
export const ClipboardListIcon = themedIcon(LClipboardList, HScroll) // daftar → gulungan
export const FileQuestionIcon = themedIcon(LFileQuestion, HScroll) // soal → gulungan
export const BookOpenIcon = themedIcon(LBookOpen, HScroll) // buku → gulungan
export const BookOpenTextIcon = themedIcon(LBookOpenText, HScrollText) // panduan → gulungan mantra
export const BookOpenCheckIcon = themedIcon(LBookOpenCheck, HFlaskConical) // tryout → ramuan
export const BriefcaseBusinessIcon = themedIcon(LBriefcaseBusiness, HKeyRound) // lamaran → kunci
export const BriefcaseIcon = themedIcon(LBriefcase, HKeyRound) // pekerjaan → kunci
export const LibraryBigIcon = themedIcon(LLibraryBig, HCastle) // kelas → kastil
export const ShieldCheckIcon = themedIcon(LShieldCheck, HCastle) // keamanan → benteng
export const GraduationCapIcon = themedIcon(LGraduationCap, HSwords) // bootcamp → pedang
export const LightbulbIcon = themedIcon(LLightbulb, PumpkinIcon) // tips → labu
export const StickyNoteIcon = themedIcon(LStickyNote, HFeather) // catatan → pena bulu
export const CalendarClockIcon = themedIcon(LCalendarClock, HHourglass) // tenggat → jam pasir
export const CalendarDaysIcon = themedIcon(LCalendarDays, HHourglass) // jadwal → jam pasir
export const CalendarCheckIcon = themedIcon(LCalendarCheck, HHourglass) // jadwal → jam pasir
export const CalendarIcon = themedIcon(LCalendar, HHourglass) // tanggal → jam pasir
export const Clock3Icon = themedIcon(LClock3, HHourglass) // durasi → jam pasir
export const ClockIcon = themedIcon(LClock, HHourglass) // waktu → jam pasir
export const TrophyIcon = themedIcon(LTrophy, HSkull) // peringkat → tengkorak (hanya lencana kecil)

// Nama tanpa akhiran "Icon", untuk file yang mengimpor ikon dengan nama itu.
export const Sparkles = SparklesIcon
export const Bot = BotIcon
export const BrainCircuit = BrainCircuitIcon
export const Rocket = RocketIcon
export const Coins = CoinsIcon
export const Crown = CrownIcon
export const Award = AwardIcon
export const WalletCards = WalletCardsIcon
export const Ticket = TicketIcon
export const TicketPercent = TicketPercentIcon
export const ShoppingCart = ShoppingCartIcon
export const Compass = CompassIcon
export const FilePenLine = FilePenLineIcon
export const FileText = FileTextIcon
export const LayoutTemplate = LayoutTemplateIcon
export const ClipboardList = ClipboardListIcon
export const FileQuestion = FileQuestionIcon
export const BookOpen = BookOpenIcon
export const BookOpenText = BookOpenTextIcon
export const BookOpenCheck = BookOpenCheckIcon
export const BriefcaseBusiness = BriefcaseBusinessIcon
export const Briefcase = BriefcaseIcon
export const LibraryBig = LibraryBigIcon
export const ShieldCheck = ShieldCheckIcon
export const GraduationCap = GraduationCapIcon
export const Lightbulb = LightbulbIcon
export const StickyNote = StickyNoteIcon
export const CalendarClock = CalendarClockIcon
export const CalendarDays = CalendarDaysIcon
export const CalendarCheck = CalendarCheckIcon
export const Calendar = CalendarIcon
export const Clock3 = Clock3Icon
export const Clock = ClockIcon
export const Trophy = TrophyIcon
