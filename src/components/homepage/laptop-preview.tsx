import Image from 'next/image'
import {
  ArrowRight,
  Bell,
  Check,
  Database,
  Flame,
  House,
  LogOut,
  SkipForward,
  UserRound,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  BookOpenCheck,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarClock,
  Crown,
  FilePenLine,
  FileText,
  GraduationCap,
  Sparkles,
  WalletCards,
} from '@/components/ui/theme-icons'
import type { ComponentType } from 'react'
import { getAnalysisCreditsPerReport } from '@/features/wallet/lib/config'
import s from './home-landing.module.css'

// Mockup ini meniru dashboard sungguhan (DashboardShell, DashboardOverview, TodoCard).
// Semua isi adalah data contoh. Perbarui bila tampilan dashboard berubah.

type Icon = ComponentType<{ className?: string }>

const navItems: Array<{ label: string; icon: Icon; active?: boolean }> = [
  { label: 'Dashboard', icon: House, active: true },
  { label: 'Analisis CV', icon: FileText },
  { label: 'CV Saya', icon: FilePenLine },
  { label: 'Tryout & Psikotes', icon: BookOpenCheck },
  { label: 'Bootcamp & Pelatihan', icon: GraduationCap },
  { label: 'Tracker Lamaran', icon: CalendarCheck },
  { label: 'Paket & Kredit', icon: WalletCards },
]

const creditsPerReport = getAnalysisCreditsPerReport()

const metrics: Array<{ label: string; value: string; helper: string; icon: Icon }> = [
  { label: 'Kredit tersedia', value: '6 Kredit', helper: `${creditsPerReport} kredit per analisis`, icon: Database },
  { label: 'Analisis bulan ini', value: '3 Analisis', helper: '3 analisis berhasil', icon: FileText },
  { label: 'Lamaran dikirim', value: '12 Lamaran', helper: '4 masih dalam proses', icon: BriefcaseBusiness },
  { label: 'CV tersimpan', value: '2 CV', helper: 'Kelola versi CV kamu', icon: FilePenLine },
]

const weekDays: Array<{ label: string; state: 'active' | 'upcoming'; today?: boolean }> = [
  { label: 'Sen', state: 'active' },
  { label: 'Sel', state: 'active' },
  { label: 'Rab', state: 'active', today: true },
  { label: 'Kam', state: 'upcoming' },
  { label: 'Jum', state: 'upcoming' },
  { label: 'Sab', state: 'upcoming' },
  { label: 'Min', state: 'upcoming' },
]

const RING_SIZE = 68
const RING_STROKE = 6
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS
const RING_PERCENT = 33

export function LaptopPreview() {
  return <figure className={s.laptop}>
    <div role="img" aria-label="Contoh dashboard Langkah Karier di dalam laptop: ringkasan akun, fokus hari ini, dan streak harian." className={s.laptopDevice}>
      <div className={s.laptopLid}>
        <div className={s.camera}><span /><i /></div>
        <div className={s.laptopScreen} aria-hidden="true">
          <aside className={s.dbSide}>
            <div className={s.dbLogo}>
              <Image src="/images/brand/logo-langkah-karier.svg" alt="" width={520} height={180} sizes="120px" className="halloween:hidden!" unoptimized />
              <Image src="/images/brand/logo-langkah-karier-halloween.svg" alt="" width={520} height={180} sizes="120px" className="hidden halloween:block" unoptimized />
            </div>
            <div className={s.dbNav}>
              {navItems.map(({ label, icon: NavIcon, active }) => (
                <div key={label} className={active ? s.dbNavActive : undefined}><NavIcon />{label}</div>
              ))}
              <small>AKUN</small>
              <div><UserRound />Profil Saya</div>
            </div>
            <div className={s.dbUpgrade}>
              <div className={s.dbUpgradeHead}>
                <span><Crown /></span>
                <div><strong>LangkahKarier Go</strong><small>CV Builder AI dan kredit dalam satu paket.</small></div>
              </div>
              <span className={s.dbUpgradeButton}>Upgrade Sekarang <ArrowRight /></span>
            </div>
            <div className={s.dbLogout}><LogOut />Keluar</div>
          </aside>

          <div className={s.dbMain}>
            <div className={s.dbTop}>
              <strong>Dashboard</strong>
              <div className={s.dbTopRight}>
                <span className={s.dbBell}><Bell /></span>
                <span className={s.dbAvatar}>F</span>
                <span className={s.dbUserName}>Farel</span>
                <span className={s.dbPlan}>Free</span>
              </div>
            </div>

            <div className={s.dbContent}>
              <section className={s.dbWelcome}>
                <div className={s.dbWelcomeText}>
                  <p>Selamat datang kembali,</p>
                  <h3>Halo, Farel</h3>
                  <p className={s.dbWelcomeLead}>Lanjutkan perjalanan kariermu dengan analisis CV, buat CV profesional, dan kelola lamaran dalam satu tempat.</p>
                </div>
                <Image src="/images/illustrations/dashboard-welcome-soft.webp" alt="" width={1056} height={704} sizes="320px" unoptimized className={`${s.dbWelcomeArt} halloween:hidden!`} />
                <Image src="/images/illustrations/halloween/dashboard-welcome.webp?v=2" alt="" width={1056} height={704} sizes="320px" unoptimized className={`${s.dbWelcomeArt} hidden halloween:block`} />
              </section>

              <section className={s.dbMetrics}>
                {metrics.map(({ label, value, helper, icon: MetricIcon }) => (
                  <div key={label} className={s.dbMetric}>
                    <span className={s.dbMetricIcon}><MetricIcon /></span>
                    <span className={s.dbMetricText}><small>{label}</small><strong>{value}</strong><small>{helper}</small></span>
                    <span className={s.dbMetricArrow}><ArrowRight /></span>
                  </div>
                ))}
              </section>

              <section className={s.dbFocus}>
                <div className={s.dbFocusHead}>
                  <div className={s.dbFocusTitle}>
                    <div className={s.dbRing}>
                      <svg viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
                        <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} fill="none" stroke="var(--border)" strokeWidth={RING_STROKE} />
                        <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} fill="none" stroke="var(--primary)" strokeWidth={RING_STROKE} strokeLinecap="round" strokeDasharray={RING_CIRCUMFERENCE} strokeDashoffset={RING_CIRCUMFERENCE * (1 - RING_PERCENT / 100)} />
                      </svg>
                      <b>{RING_PERCENT}%</b>
                    </div>
                    <div><h4>Fokus Hari Ini</h4><p>1 dari 3 target fokus selesai hari ini</p></div>
                  </div>
                  <div className={s.dbStreak}>
                    <span className={s.dbStreakPill}><Flame />3 hari streak<i>·</i>Aktif hari ini</span>
                    <div className={s.dbWeek}>
                      {weekDays.map(({ label, state, today }) => (
                        <div key={label} className={today ? s.dbDayToday : undefined}>
                          <span className={state === 'active' ? s.dbDayActive : undefined}>{state === 'active' ? <Check /> : null}</span>
                          <em>{label}</em>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className={s.dbFocusBody}>
                  <div className={s.dbFocusLabel}><span><Sparkles /></span><strong>Langkah Fokus</strong><b>2 aktif</b></div>

                  <div className={s.dbTaskDone}>
                    <span className={s.dbTaskCheck}><Check /></span>
                    <div>
                      <p><em className={s.dbBadgeBlue}>Analisis CV</em><em className={s.dbBadgeGreenSolid}>Selesai hari ini</em></p>
                      <strong>Buat draft CV dari analisis Product Designer</strong>
                    </div>
                    <span className={s.dbTaskLink}>Lihat <ArrowRight /></span>
                  </div>

                  <div className={s.dbTask}>
                    <div>
                      <p><em className={s.dbBadgeGreen}>CV Builder</em><em className={s.dbBadgeBlue}>Prioritas tinggi</em></p>
                      <strong>Perkuat poin pengalaman (UI Designer · Studio Contoh)</strong>
                      <small>Tambahkan angka atau dampak terukur agar kontribusimu lebih meyakinkan.</small>
                    </div>
                    <div className={s.dbTaskActions}>
                      <span className={s.dbCta}>Perbaiki Bullet <ArrowRight /></span>
                      <span className={s.dbSkip}><SkipForward />Lewati 3 hari</span>
                    </div>
                  </div>

                  <div className={s.dbTask}>
                    <div>
                      <p><em className={s.dbBadgeSky}>Lamaran</em><em className={s.dbBadgeAmber}><CalendarClock />7 hari menunggu</em></p>
                      <strong>Follow-up lamaran: Product Designer di Perusahaan Contoh</strong>
                      <small>Belum ada pembaruan 7 hari sejak tahap Melamar.</small>
                    </div>
                    <div className={s.dbTaskActions}>
                      <span className={s.dbCta}>Catat Follow-up <ArrowRight /></span>
                      <span className={s.dbSkip}><SkipForward />Lewati 3 hari</span>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
        <div className={s.laptopChin}>LANGKAH KARIER</div>
      </div>
      <div className={s.laptopBase}><span /></div><div className={s.laptopFoot} />
    </div>
    <figcaption className={s.laptopDisclosure}>Pratinjau antarmuka produk · data contoh</figcaption>
  </figure>
}
