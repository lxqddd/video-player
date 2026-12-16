import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SyntheticEvent } from 'react'
import type { Locale, MediaNode } from '../../shared/types'
import type { ArchiveNode, FlatItem } from './lib/archive'
import {
  collectFolderPaths,
  collectWebUrls,
  filterArchive,
  flattenArchive,
  mergeRoots
} from './lib/archive'
import { buildWebRoots, collectDroppedFiles, isIos } from './lib/import-web'
import { clamp, extensionOf, formatRate, formatTime } from './lib/format'
import type { MessageKey } from './lib/i18n'
import { createTranslator, detectLocale } from './lib/i18n'
import {
  readResumeMap,
  readStored,
  writeResumeEntry,
  writeStored
} from './lib/storage'
import type { ResumeMap } from './lib/storage'
import { stepRate } from './lib/rate'
import { Sidebar } from './components/Sidebar'
import { Deck } from './components/Deck'
import { EmptyStage } from './components/EmptyStage'
import { HelpModal } from './components/HelpModal'
import { UpdateModal } from './components/UpdateModal'
import { DropVeil } from './components/DropVeil'
import { HelpIcon, PanelLeftIcon, PlusIcon, UpdateIcon } from './components/Icons'

const desktopApi = typeof window !== 'undefined' ? window.nocturne : undefined
const isDesktop = Boolean(desktopApi)
const initialResumeMap = typeof window !== 'undefined' ? readResumeMap() : {}

interface Flash {
  id: number
  text: string
}

interface Toast {
  id: number
  key: MessageKey
  vars?: Record<string, string | number>
}

function errorDetailKey(code: number): MessageKey {
  switch (code) {
    case 1:
      return 'app.errorInterrupted'
    case 2:
      return 'app.errorRead'
    case 3:
      return 'app.errorCodec'
    case 4:
      return 'app.errorContainer'
    default:
      return 'app.errorGeneric'
  }
}

function normalizeDesktopRoots(nodes: MediaNode[]): ArchiveNode[] {
  return nodes.map((node) => {
    if (node.kind === 'file') {
      const displayName = node.name.replace(/\.[^.]+$/, '') || node.name
      return {
        name: displayName,
        path: `single:${node.path}`,
        kind: 'dir',
        source: 'desktop',
        sourcePath: node.path,
        children: [{ ...node }]
      }
    }
    return { ...node, source: 'desktop' }
  })
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  )

  useEffect(() => {
    const media = window.matchMedia(query)
    const listener = (event: MediaQueryListEvent) => setMatches(event.matches)
    setMatches(media.matches)
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [query])

  return matches
}

export default function App() {
  const [roots, setRoots] = useState<ArchiveNode[]>([])
  const [active, setActive] = useState<FlatItem | null>(null)
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    readStored<boolean>('sidebarCollapsed', false)
  )
  const [mobileOpen, setMobileOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [updatesOpen, setUpdatesOpen] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null)
  const [rate, setRate] = useState(() => clamp(readStored<number>('rate', 1), 0.25, 3))
  const [volume, setVolume] = useState(() => clamp(readStored<number>('volume', 0.85), 0, 1))
  const [muted, setMuted] = useState(false)
  const [autoplayNext, setAutoplayNext] = useState(() => readStored<boolean>('autoplayNext', true))
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [idle, setIdle] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorCode, setErrorCode] = useState<number | null>(null)
  const [rateFlash, setRateFlash] = useState<Flash | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const [mediaNonce, setMediaNonce] = useState(0)
  const [locale, setLocale] = useState<Locale>(() => detectLocale())

  const t = useMemo(() => createTranslator(locale), [locale])

  const videoRef = useRef<HTMLVideoElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const activeRef = useRef<FlatItem | null>(null)
  const rateRef = useRef(rate)
  const resumeMapRef = useRef<ResumeMap>(initialResumeMap)
  const pendingAutoplayRef = useRef(false)
  const lastAutoSaveRef = useRef(0)
  const restoreStartedRef = useRef(false)
  const clickTimerRef = useRef<number | null>(null)

  const isMobile = useMediaQuery('(max-width: 880px)')

  const flatItems = useMemo(() => flattenArchive(roots), [roots])
  const flatIndex = useMemo(
    () => new Map(flatItems.map((item) => [item.path, item])),
    [flatItems]
  )
  const visibleRoots = useMemo(() => filterArchive(roots, query), [roots, query])
  const totalBytes = useMemo(
    () => flatItems.reduce((total, item) => total + item.size, 0),
    [flatItems]
  )
  const activeSrc = active
    ? active.url ?? (desktopApi ? desktopApi.mediaUrl(active.path) : undefined)
    : undefined
  const pipSupported =
    typeof document !== 'undefined' && document.pictureInPictureEnabled === true

  const notify = useCallback((key: MessageKey, vars?: Record<string, string | number>) => {
    setToast({ id: Date.now() + Math.random(), key, vars })
  }, [])

  useEffect(() => {
    rateRef.current = rate
  }, [rate])

  useEffect(() => {
    writeStored('sidebarCollapsed', sidebarCollapsed)
  }, [sidebarCollapsed])

  useEffect(() => {
    writeStored('autoplayNext', autoplayNext)
  }, [autoplayNext])

  useEffect(() => {
    writeStored('locale', locale)
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
    desktopApi?.setLocale(locale)
  }, [locale])

  useEffect(() => {
    if (!isMobile) setMobileOpen(false)
  }, [isMobile])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3400)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!rateFlash) return
    const timer = window.setTimeout(() => setRateFlash(null), 1400)
    return () => window.clearTimeout(timer)
  }, [rateFlash])

  useEffect(() => {
    const video = videoRef.current
    if (video) video.playbackRate = rate
  }, [rate, active?.path, mediaNonce])

  useEffect(() => {
    const video = videoRef.current
    if (video) video.volume = volume
  }, [volume, active?.path, mediaNonce])

  useEffect(() => {
    const video = videoRef.current
    if (video) video.muted = muted
  }, [muted, active?.path, mediaNonce])

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!isFullscreen) {
      setIdle(false)
      return
    }

    let timer = window.setTimeout(() => setIdle(true), 2600)
    const wake = () => {
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), 2600)
    }

    window.addEventListener('pointermove', wake)
    window.addEventListener('pointerdown', wake)
    window.addEventListener('keydown', wake)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [isFullscreen])

  useEffect(
    () => () => {
      if (clickTimerRef.current !== null) window.clearTimeout(clickTimerRef.current)
    },
    []
  )

  const savePosition = useCallback(
    (item: FlatItem | null, video: HTMLVideoElement | null) => {
      if (!item || !video) return
      const mediaDuration = Number.isFinite(video.duration) ? video.duration : 0
      resumeMapRef.current = writeResumeEntry(
        resumeMapRef.current,
        item.path,
        video.currentTime,
        mediaDuration
      )
    },
    []
  )

  const clearResume = useCallback((path: string) => {
    const nextMap = { ...resumeMapRef.current }
    delete nextMap[path]
    writeStored('resume', nextMap)
    resumeMapRef.current = nextMap
  }, [])

  const selectItem = useCallback(
    (item: FlatItem, options: { autoplay?: boolean } = {}) => {
      const autoplay = options.autoplay ?? true
      const video = videoRef.current

      if (activeRef.current?.path === item.path) {
        if (autoplay && video?.paused) {
          void video.play().catch(() => undefined)
        }
        setMobileOpen(false)
        return
      }

      savePosition(activeRef.current, video)
      pendingAutoplayRef.current = autoplay
      activeRef.current = item
      setActive(item)
      writeStored('lastActive', item.path)
      setErrorCode(null)
      setLoading(true)
      setCurrentTime(0)
      setDuration(0)
      setBuffered(0)
      setDimensions(null)
      setIsPlaying(false)
      setMediaNonce(0)
      setMobileOpen(false)
    },
    [savePosition]
  )

  const addRoots = useCallback(
    (incoming: ArchiveNode[], autoSelect: boolean) => {
      if (incoming.length === 0) {
        notify('notify.noReels')
        return
      }

      setRoots((previous) => mergeRoots(previous, incoming))
      setExpanded((previous) => {
        const next = new Set(previous)
        for (const path of collectFolderPaths(incoming)) next.add(path)
        return next
      })

      if (autoSelect) {
        const first = flattenArchive(incoming)[0]
        if (first) selectItem(first, { autoplay: false })
      }
    },
    [notify, selectItem]
  )

  const importWebFiles = useCallback(
    (files: File[]) => {
      addRoots(buildWebRoots(files), true)
    },
    [addRoots]
  )

  const openWebPicker = useCallback(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = 'video/*,.mkv,.m2ts,.mts,.ts,.mov,.m4v,.avi,.flv,.wmv,.ogv,.mpg,.mpeg,.3gp'
    if (!isIos()) input.setAttribute('webkitdirectory', '')
    input.style.display = 'none'
    input.addEventListener('change', () => {
      const files = input.files ? Array.from(input.files) : []
      if (files.length > 0) importWebFiles(files)
      input.remove()
    })
    document.body.appendChild(input)
    input.click()
  }, [importWebFiles])

  const handleImport = useCallback(async () => {
    setMobileOpen(false)
    if (desktopApi) {
      try {
        const nodes = (await desktopApi.importDirectories()) as MediaNode[] | null
        if (nodes === null) return
        addRoots(normalizeDesktopRoots(nodes), true)
      } catch {
        notify('notify.folderUnreadable')
      }
      return
    }
    openWebPicker()
  }, [addRoots, notify, openWebPicker])

  const handleRemoveRoot = useCallback(
    async (root: ArchiveNode) => {
      if (root.source === 'web') {
        for (const url of collectWebUrls(root)) URL.revokeObjectURL(url)
      } else if (desktopApi) {
        try {
          await desktopApi.removeRoot(root.sourcePath ?? root.path)
        } catch {
          notify('notify.indexUpdateFailed')
        }
      }

      setRoots((previous) => previous.filter((entry) => entry.path !== root.path))
      if (activeRef.current?.rootPath === root.path) {
        videoRef.current?.pause()
        activeRef.current = null
        setActive(null)
        setCurrentTime(0)
        setDuration(0)
        setBuffered(0)
        setDimensions(null)
        setErrorCode(null)
        setIsPlaying(false)
      }
      notify('notify.removed')
    },
    [notify]
  )

  useEffect(() => {
    if (!desktopApi || restoreStartedRef.current) return
    restoreStartedRef.current = true

    void desktopApi
      .restoreLibrary()
      .then((nodes) => {
        const restored = normalizeDesktopRoots((nodes ?? []) as MediaNode[])
        if (restored.length === 0) return
        setRoots((previous) => mergeRoots(previous, restored))
        setExpanded((previous) => {
          const next = new Set(previous)
          for (const path of collectFolderPaths(restored)) next.add(path)
          return next
        })
        const lastPath = readStored<string | null>('lastActive', null)
        const flat = flattenArchive(restored)
        const last = lastPath ? flat.find((item) => item.path === lastPath) : undefined
        if (last) selectItem(last, { autoplay: false })
      })
      .catch(() => undefined)
  }, [selectItem])

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileOpen((open) => !open)
    } else {
      setSidebarCollapsed((collapsed) => !collapsed)
    }
  }, [isMobile])

  useEffect(() => {
    if (!desktopApi) return
    const offImport = desktopApi.onMenuImport(() => {
      void handleImport()
    })
    const offToggle = desktopApi.onMenuToggleSidebar(() => {
      toggleSidebar()
    })
    const offUpdates = desktopApi.onMenuCheckUpdates(() => {
      setUpdatesOpen(true)
    })
    return () => {
      offImport()
      offToggle()
      offUpdates()
    }
  }, [handleImport, toggleSidebar])

  const toggleExpanded = useCallback((path: string) => {
    setExpanded((previous) => {
      const next = new Set(previous)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }, [])

  const applyRate = useCallback((value: number) => {
    const next = clamp(value, 0.25, 3)
    rateRef.current = next
    setRate(next)
    writeStored('rate', next)
    const video = videoRef.current
    if (video) video.playbackRate = next
    setRateFlash({ id: Date.now(), text: formatRate(next) })
  }, [])

  const stepRateBy = useCallback(
    (direction: 1 | -1) => {
      applyRate(stepRate(rateRef.current, direction))
    },
    [applyRate]
  )

  const applyVolume = useCallback((value: number) => {
    const next = clamp(value, 0, 1)
    setVolume(next)
    setMuted(next === 0)
    writeStored('volume', next)
  }, [])

  const toggleMute = useCallback(() => {
    setMuted((previous) => !previous)
  }, [])

  const toggleAutoplay = useCallback(() => {
    setAutoplayNext((enabled) => !enabled)
  }, [])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video || !activeRef.current) return
    if (video.paused) {
      void video.play().catch(() => notify('notify.playbackBlocked'))
    } else {
      video.pause()
    }
  }, [notify])

  const seekTo = useCallback((time: number) => {
    const video = videoRef.current
    if (!video || !Number.isFinite(video.duration)) return
    const next = clamp(time, 0, video.duration)
    video.currentTime = next
    setCurrentTime(next)
  }, [])

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current
      if (!video || !Number.isFinite(video.duration)) return
      seekTo(video.currentTime + delta)
    },
    [seekTo]
  )

  const toggleFullscreen = useCallback(async () => {
    const shell = shellRef.current
    const video = videoRef.current
    if (!shell) return
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
        return
      }
      if (typeof shell.requestFullscreen === 'function') {
        await shell.requestFullscreen()
        return
      }
      video?.webkitEnterFullscreen?.()
    } catch {
      notify('notify.fullscreenUnavailable')
    }
  }, [notify])

  const togglePip = useCallback(async () => {
    const video = videoRef.current
    if (!video || !document.pictureInPictureEnabled) return
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture()
      } else {
        await video.requestPictureInPicture()
      }
    } catch {
      notify('notify.pipUnavailable')
    }
  }, [notify])

  const playNext = useCallback(() => {
    if (flatItems.length === 0) return
    const currentIndex = activeRef.current
      ? flatItems.findIndex((item) => item.path === activeRef.current?.path)
      : -1
    const next = flatItems[(currentIndex + 1) % flatItems.length]
    if (next) selectItem(next)
  }, [flatItems, selectItem])

  const playPrev = useCallback(() => {
    if (flatItems.length === 0) return
    const currentIndex = activeRef.current
      ? flatItems.findIndex((item) => item.path === activeRef.current?.path)
      : 0
    const previous = flatItems[currentIndex <= 0 ? flatItems.length - 1 : currentIndex - 1]
    if (previous) selectItem(previous)
  }, [flatItems, selectItem])

  const handleScreenClick = useCallback(() => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current)
      clickTimerRef.current = null
      void toggleFullscreen()
      return
    }
    clickTimerRef.current = window.setTimeout(() => {
      clickTimerRef.current = null
      togglePlay()
    }, 230)
  }, [toggleFullscreen, togglePlay])

  const handleLoadedMetadata = (event: SyntheticEvent<HTMLVideoElement>) => {
    const video = event.currentTarget
    const item = activeRef.current
    if (!item) return
    const nextDuration = Number.isFinite(video.duration) ? video.duration : 0
    setDuration(nextDuration)
    setDimensions({ width: video.videoWidth, height: video.videoHeight })

    const saved = resumeMapRef.current[item.path]
    if (saved && nextDuration > 0 && saved.time > 3 && saved.time < nextDuration - 4) {
      video.currentTime = saved.time
      setCurrentTime(saved.time)
      notify('notify.resumedAt', { time: formatTime(saved.time) })
    } else {
      setCurrentTime(0)
    }

    video.playbackRate = rateRef.current
    if (pendingAutoplayRef.current) {
      pendingAutoplayRef.current = false
      void video.play().catch(() => notify('notify.pressToStart'))
    }
  }

  const handleTimeUpdate = (event: SyntheticEvent<HTMLVideoElement>) => {
    const video = event.currentTarget
    setCurrentTime(video.currentTime)
    const item = activeRef.current
    if (!item) return
    const now = Date.now()
    if (now - lastAutoSaveRef.current > 4000) {
      lastAutoSaveRef.current = now
      resumeMapRef.current = writeResumeEntry(
        resumeMapRef.current,
        item.path,
        video.currentTime,
        video.duration
      )
    }
  }

  const handleProgress = (event: SyntheticEvent<HTMLVideoElement>) => {
    const video = event.currentTarget
    if (video.buffered.length > 0) {
      setBuffered(video.buffered.end(video.buffered.length - 1))
    }
  }

  const handlePause = () => {
    setIsPlaying(false)
    savePosition(activeRef.current, videoRef.current)
  }

  const handleEnded = () => {
    setIsPlaying(false)
    const current = activeRef.current
    if (!current) return

    if (!autoplayNext) {
      clearResume(current.path)
      return
    }

    if (flatItems.length === 0) return
    const currentIndex = flatItems.findIndex((item) => item.path === current.path)
    const next = flatItems[(currentIndex + 1) % flatItems.length]
    if (!next) return

    if (next.path === current.path) {
      const video = videoRef.current
      clearResume(current.path)
      if (video) {
        video.currentTime = 0
        setCurrentTime(0)
        void video.play().catch(() => notify('notify.playbackBlocked'))
      }
      return
    }

    selectItem(next)
  }

  const handleError = () => {
    setErrorCode(videoRef.current?.error?.code ?? 0)
    setLoading(false)
    setIsPlaying(false)
  }

  const retryPlayback = () => {
    setErrorCode(null)
    setLoading(true)
    setDimensions(null)
    pendingAutoplayRef.current = true
    setMediaNonce((nonce) => nonce + 1)
  }

  const focusFilter = useCallback(() => {
    if (isMobile) setMobileOpen(true)
    else if (sidebarCollapsed) setSidebarCollapsed(false)
    window.setTimeout(() => searchRef.current?.focus(), 60)
  }, [isMobile, sidebarCollapsed])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target) {
        const tag = target.tagName.toLowerCase()
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable) {
          if (event.key === 'Escape') target.blur()
          return
        }
      }

      const modifier = event.metaKey || event.ctrlKey
      if (modifier && event.key.toLowerCase() === 'o') {
        event.preventDefault()
        void handleImport()
        return
      }
      if (modifier && event.key.toLowerCase() === 'b') {
        event.preventDefault()
        toggleSidebar()
        return
      }
      if (modifier || event.altKey) return
      if (helpOpen || updatesOpen) return

      switch (event.key) {
        case ' ':
        case 'k':
        case 'K':
          event.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          event.preventDefault()
          seekBy(event.shiftKey ? -30 : -5)
          break
        case 'ArrowRight':
          event.preventDefault()
          seekBy(event.shiftKey ? 30 : 5)
          break
        case 'j':
        case 'J':
          seekBy(-10)
          break
        case 'l':
        case 'L':
          seekBy(10)
          break
        case 'm':
        case 'M':
          toggleMute()
          break
        case 'f':
        case 'F':
          void toggleFullscreen()
          break
        case ',':
          event.preventDefault()
          stepRateBy(-1)
          break
        case '.':
          event.preventDefault()
          stepRateBy(1)
          break
        case 'n':
        case 'N':
          playNext()
          break
        case 'p':
        case 'P':
          playPrev()
          break
        case '?':
          event.preventDefault()
          setHelpOpen((open) => !open)
          break
        case '/':
          event.preventDefault()
          focusFilter()
          break
        case 'Home':
          event.preventDefault()
          seekTo(0)
          break
        case 'End': {
          event.preventDefault()
          const video = videoRef.current
          if (video && Number.isFinite(video.duration)) seekTo(video.duration)
          break
        }
        default:
          break
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    focusFilter,
    handleImport,
    helpOpen,
    updatesOpen,
    playNext,
    playPrev,
    seekBy,
    seekTo,
    stepRateBy,
    toggleFullscreen,
    toggleMute,
    togglePlay,
    toggleSidebar
  ])

  useEffect(() => {
    let depth = 0
    const hasFiles = (event: DragEvent): boolean =>
      Boolean(event.dataTransfer && Array.from(event.dataTransfer.types).includes('Files'))

    const onDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth += 1
      setDragActive(true)
    }
    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    }
    const onDragLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDragActive(false)
    }
    const onDragEnd = () => {
      depth = 0
      setDragActive(false)
    }
    const onDrop = async (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth = 0
      setDragActive(false)
      const transfer = event.dataTransfer
      if (!transfer) return

      if (desktopApi) {
        const paths = Array.from(transfer.files)
          .map((file) => desktopApi.getPathForFile(file))
          .filter((path): path is string => path.length > 0)
        if (paths.length > 0) {
          try {
            const nodes = (await desktopApi.scanPaths(paths)) as MediaNode[]
            addRoots(normalizeDesktopRoots(nodes), true)
          } catch {
            notify('notify.dropUnreadable')
          }
          return
        }
      }

      try {
        const files = await collectDroppedFiles(transfer)
        if (files.length === 0) {
          notify('notify.noReelsInDrop')
          return
        }
        importWebFiles(files)
      } catch {
        notify('notify.dropUnreadable')
      }
    }

    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('dragend', onDragEnd)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('dragend', onDragEnd)
      window.removeEventListener('drop', onDrop)
    }
  }, [addRoots, importWebFiles, notify])

  const nowPath = active
    ? [active.rootName, active.location].filter(Boolean).join('  /  ')
    : flatItems.length > 0
      ? flatItems.length === 1
        ? t('app.archiveCountOne')
        : t('app.archiveCount', { count: flatItems.length })
      : t('app.localPlayer')

  return (
    <div className="app" data-testid="app">
      <Sidebar
        roots={roots}
        visibleRoots={visibleRoots}
        query={query}
        onQueryChange={setQuery}
        expanded={expanded}
        onToggleFolder={toggleExpanded}
        activePath={active?.path}
        onSelect={selectItem}
        onImport={() => void handleImport()}
        onRemoveRoot={(root) => void handleRemoveRoot(root)}
        collapsed={!isMobile && sidebarCollapsed}
        onCollapse={toggleSidebar}
        onCloseMobile={() => setMobileOpen(false)}
        totalFiles={flatItems.length}
        totalBytes={totalBytes}
        flatIndex={flatIndex}
        searchRef={searchRef}
        isDesktop={isDesktop}
        mobileOpen={mobileOpen}
        t={t}
      />

      {isMobile && mobileOpen && (
        <button
          type="button"
          className="sidebar-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label={t('sidebar.close')}
        />
      )}

      <main className="main">
        <header className="stage-head drag-region">
          <button
            type="button"
            className="ghost-icon mobile-menu mobile-only"
            onClick={() => setMobileOpen(true)}
            aria-label={t('app.openIndex')}
            data-testid="mobile-menu"
          >
            <PanelLeftIcon size={17} />
          </button>

          <div className="now-block">
            <p className="now-kicker">
              <span className="amber-dot" aria-hidden="true" />
              {active ? t('app.nowScreening') : t('app.archiveKicker')}
            </p>
            <div className="now-title-row">
              <h1 className="now-title">{active ? active.name : t('app.defaultTitle')}</h1>
              {active && <span className="now-ext">{extensionOf(active.name)}</span>}
            </div>
            <p className="now-path">{nowPath}</p>
          </div>

          <div className="head-tools">
            <div className="lang-toggle" role="group" aria-label={t('lang.label')}>
              <button
                type="button"
                className={`lang-option ${locale === 'en' ? 'is-active' : ''}`}
                onClick={() => setLocale('en')}
                aria-pressed={locale === 'en'}
                data-testid="lang-en"
              >
                EN
              </button>
              <button
                type="button"
                className={`lang-option ${locale === 'zh' ? 'is-active' : ''}`}
                onClick={() => setLocale('zh')}
                aria-pressed={locale === 'zh'}
                data-testid="lang-zh"
              >
                中文
              </button>
            </div>

            {isDesktop && (
              <button
                type="button"
                className="tool-button updates-button"
                onClick={() => setUpdatesOpen(true)}
                aria-label={t('updates.buttonTitle')}
                title={t('updates.buttonTitle')}
                data-testid="updates-button"
              >
                <UpdateIcon size={15} />
                <span className="tool-label">{t('updates.button')}</span>
              </button>
            )}
            <button
              type="button"
              className="tool-button"
              onClick={() => setHelpOpen(true)}
              aria-label={t('app.openManualAria')}
              title={t('app.openManualTitle')}
              data-testid="help-button"
            >
              <HelpIcon size={15} />
              <span className="tool-label">{t('app.keys')}</span>
            </button>
            <button
              type="button"
              className="tool-button tool-button-accent"
              onClick={() => void handleImport()}
              data-testid="header-import"
            >
              <PlusIcon size={14} />
              <span className="tool-label">{t('app.import')}</span>
            </button>
          </div>
        </header>

        <div
          ref={shellRef}
          className={`stage-shell ${isFullscreen ? 'is-fullscreen' : ''} ${
            isFullscreen && idle ? 'is-idle' : ''
          }`}
        >
          <div className={`screen ${active ? 'has-film' : ''}`} data-testid="screen">
            <span className="screen-corners" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="screen-grain" aria-hidden="true" />

            {active && activeSrc ? (
              <video
                key={`${active.path}:${mediaNonce}`}
                ref={videoRef}
                className="player-video"
                src={activeSrc}
                preload="auto"
                playsInline
                onClick={handleScreenClick}
                onLoadedMetadata={handleLoadedMetadata}
                onLoadedData={() => setLoading(false)}
                onCanPlay={() => setLoading(false)}
                onPlaying={() => {
                  setIsPlaying(true)
                  setLoading(false)
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={handlePause}
                onWaiting={() => setLoading(true)}
                onSeeked={() => setLoading(false)}
                onTimeUpdate={handleTimeUpdate}
                onProgress={handleProgress}
                onEnded={handleEnded}
                onError={handleError}
                data-testid="video"
              />
            ) : (
              <EmptyStage
                hasLibrary={flatItems.length > 0}
                fileCount={flatItems.length}
                onImport={() => void handleImport()}
                showShortcut={isDesktop}
                t={t}
              />
            )}

            {active && loading && errorCode === null && (
              <div className="cue-indicator" aria-hidden="true">
                <span className="cue-dot" />
                <span>{t('app.cueing')}</span>
              </div>
            )}

            {errorCode !== null && (
              <div className="screen-error" role="alert">
                <span className="error-kicker">{t('app.errorKicker')}</span>
                <h2>{t('app.errorTitle')}</h2>
                <p>{t(errorDetailKey(errorCode))}</p>
                <div className="error-actions">
                  <button type="button" className="error-retry" onClick={retryPlayback}>
                    {t('app.errorRetry')}
                  </button>
                  <span className="error-file">{active?.name}</span>
                </div>
              </div>
            )}

            {rateFlash && (
              <div key={rateFlash.id} className="rate-flash" aria-hidden="true">
                <span>{rateFlash.text}</span>
              </div>
            )}

            {toast && (
              <div key={toast.id} className="stage-toast" role="status">
                {t(toast.key, toast.vars)}
              </div>
            )}
          </div>

          <Deck
            active={active}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            buffered={buffered}
            rate={rate}
            volume={volume}
            muted={muted}
            isFullscreen={isFullscreen}
            autoplayNext={autoplayNext}
            dimensions={dimensions}
            pipSupported={pipSupported}
            onTogglePlay={togglePlay}
            onSeek={seekTo}
            onSkip={seekBy}
            onPrev={playPrev}
            onNext={playNext}
            onRateChange={applyRate}
            onVolumeChange={applyVolume}
            onToggleMute={toggleMute}
            onToggleAutoplay={toggleAutoplay}
            onTogglePip={() => void togglePip()}
            onToggleFullscreen={() => void toggleFullscreen()}
            t={t}
          />
        </div>
      </main>

      {dragActive && <DropVeil t={t} />}
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} t={t} />
      <UpdateModal
        open={updatesOpen}
        onClose={() => setUpdatesOpen(false)}
        locale={locale}
        t={t}
      />
    </div>
  )
}
