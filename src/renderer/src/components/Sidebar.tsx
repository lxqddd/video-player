import type { CSSProperties, RefObject } from 'react'
import type { ArchiveNode, FlatItem } from '../lib/archive'
import { countFiles, flattenArchive } from '../lib/archive'
import type { Translator } from '../lib/i18n'
import { formatBytes } from '../lib/format'
import {
  ChevronIcon,
  CloseIcon,
  CrescentIcon,
  PanelLeftIcon,
  PlusIcon,
  SearchIcon
} from './Icons'

interface SidebarProps {
  roots: ArchiveNode[]
  visibleRoots: ArchiveNode[]
  query: string
  onQueryChange: (query: string) => void
  expanded: Set<string>
  onToggleFolder: (path: string) => void
  activePath?: string
  onSelect: (item: FlatItem) => void
  onImport: () => void
  onRemoveRoot: (root: ArchiveNode) => void
  collapsed: boolean
  onCollapse: () => void
  onCloseMobile: () => void
  totalFiles: number
  totalBytes: number
  flatIndex: Map<string, FlatItem>
  searchRef: RefObject<HTMLInputElement | null>
  isDesktop: boolean
  mobileOpen: boolean
  t: Translator
}

interface BranchProps {
  node: ArchiveNode
  depth: number
  expanded: Set<string>
  filtering: boolean
  activePath?: string
  flatIndex: Map<string, FlatItem>
  onToggleFolder: (path: string) => void
  onSelect: (item: FlatItem) => void
  onRemoveRoot: (root: ArchiveNode) => void
  t: Translator
}

function Branch({
  node,
  depth,
  expanded,
  filtering,
  activePath,
  flatIndex,
  onToggleFolder,
  onSelect,
  onRemoveRoot,
  t
}: BranchProps) {
  const open = filtering || expanded.has(node.path)
  const count = countFiles(node)
  const indent = 12 + depth * 13

  if (node.kind === 'file') {
    const item = flatIndex.get(node.path)
    const isActive = node.path === activePath
    return (
      <li className="tree-item">
        <button
          type="button"
          className={`tree-file ${isActive ? 'is-active' : ''}`}
          style={{ paddingLeft: `${indent + 14}px` } as CSSProperties}
          onClick={() => item && onSelect(item)}
          aria-current={isActive ? 'true' : undefined}
          title={`${node.name} — ${formatBytes(node.size)}`}
          data-testid="file-row"
        >
          <span className="file-index">
            {String(item ? item.index : 0).padStart(3, '0')}
          </span>
          <span className="file-name">{node.name}</span>
          <span className="file-size">{formatBytes(node.size)}</span>
        </button>
      </li>
    )
  }

  return (
    <li className={`tree-item ${depth === 0 ? 'tree-root' : 'tree-branch'}`}>
      <div className="folder-row" style={{ paddingLeft: `${indent}px` } as CSSProperties}>
        <button
          type="button"
          className={`folder-main ${depth === 0 ? 'is-root' : ''}`}
          onClick={() => onToggleFolder(node.path)}
          aria-expanded={open}
          title={node.path}
        >
          <ChevronIcon size={10} className={`chevron ${open ? 'is-open' : ''}`} />
          <span className="folder-name">{node.name}</span>
          <span className="folder-count">{count}</span>
        </button>
        {depth === 0 && (
          <button
            type="button"
            className="root-remove"
            onClick={() => onRemoveRoot(node)}
            aria-label={t('sidebar.removeRootAria', { name: node.name })}
            title={t('sidebar.removeRootTitle')}
          >
            <CloseIcon size={11} />
          </button>
        )}
      </div>
      {open && (node.children?.length ?? 0) > 0 && (
        <ul className="tree-children">
          {node.children?.map((child) => (
            <Branch
              key={child.path}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              filtering={filtering}
              activePath={activePath}
              flatIndex={flatIndex}
              onToggleFolder={onToggleFolder}
              onSelect={onSelect}
              onRemoveRoot={onRemoveRoot}
              t={t}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export function Sidebar({
  roots,
  visibleRoots,
  query,
  onQueryChange,
  expanded,
  onToggleFolder,
  activePath,
  onSelect,
  onImport,
  onRemoveRoot,
  collapsed,
  onCollapse,
  onCloseMobile,
  totalFiles,
  totalBytes,
  flatIndex,
  searchRef,
  isDesktop,
  mobileOpen,
  t
}: SidebarProps) {
  const filtering = query.trim().length > 0
  const visibleCount = visibleRoots.reduce((total, root) => total + countFiles(root), 0)
  const tallyTitle =
    totalFiles === 1
      ? t('app.archiveCountOne')
      : t('app.archiveCount', { count: String(totalFiles).padStart(2, '0') })

  const submitFilter = () => {
    const first = flattenArchive(visibleRoots)[0]
    if (first) onSelect(first)
  }

  if (collapsed) {
    return (
      <aside className="sidebar sidebar-rail drag-region" data-testid="sidebar">
        <div className="rail-traffic-space" aria-hidden="true" />
        <button
          type="button"
          className="rail-button"
          onClick={onCollapse}
          aria-label={t('sidebar.expand')}
          title={t('sidebar.expandTitle')}
        >
          <PanelLeftIcon size={15} />
        </button>
        <div className="rail-mark" aria-hidden="true">
          <CrescentIcon size={18} />
          <span className="rail-word">NOCTURNE</span>
        </div>
        <button
          type="button"
          className="rail-button rail-import"
          onClick={onImport}
          aria-label={t('sidebar.import')}
          title={t('sidebar.importTitle')}
        >
          <PlusIcon size={16} />
        </button>
        <div className="rail-tally" title={tallyTitle}>
          <span className="rail-tally-number">{String(totalFiles).padStart(2, '0')}</span>
          <span className="rail-tally-label">{t('sidebar.railReels')}</span>
        </div>
        <div className="rail-foot" aria-hidden="true">
          {t('sidebar.railFoot')}
        </div>
      </aside>
    )
  }

  return (
    <aside
      className={`sidebar ${mobileOpen ? 'is-mobile-open' : ''}`}
      data-testid="sidebar"
    >
      <header className="sidebar-head drag-region">
        <div className="brand">
          <span className="brand-mark">
            <CrescentIcon size={19} />
          </span>
          <div className="brand-words">
            <span className="brand-name">Nocturne</span>
            <span className="brand-caption">{t('brand.caption')}</span>
          </div>
        </div>
        <button
          type="button"
          className="ghost-icon collapse-button desktop-only"
          onClick={onCollapse}
          aria-label={t('sidebar.collapse')}
          title={t('sidebar.collapseTitle')}
        >
          <PanelLeftIcon size={15} />
        </button>
        <button
          type="button"
          className="ghost-icon close-button mobile-only"
          onClick={onCloseMobile}
          aria-label={t('sidebar.close')}
        >
          <CloseIcon size={16} />
        </button>
      </header>

      <div className="leader-line" aria-hidden="true" />

      <div className="sidebar-controls">
        <button
          type="button"
          className="import-cta"
          onClick={onImport}
          data-testid="import-button"
        >
          <PlusIcon size={13} />
          <span className="import-label">{t('sidebar.import')}</span>
          {isDesktop && <kbd>⌘O</kbd>}
        </button>

        <label className="filter-field">
          <SearchIcon size={13} className="filter-icon" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                submitFilter()
              }
              if (event.key === 'Escape') {
                onQueryChange('')
                event.currentTarget.blur()
              }
            }}
            placeholder={t('sidebar.filterPlaceholder')}
            aria-label={t('sidebar.filterAria')}
            spellCheck={false}
            autoComplete="off"
            data-testid="filter-input"
          />
          {query && (
            <button
              type="button"
              className="filter-clear"
              onClick={() => onQueryChange('')}
              aria-label={t('sidebar.clearFilter')}
            >
              <CloseIcon size={11} />
            </button>
          )}
        </label>
      </div>

      <div className="tree-head">
        <span>{t('sidebar.indexHead')}</span>
        <span className="tree-head-rule" aria-hidden="true" />
        <span className="tree-head-count">{String(visibleCount).padStart(2, '0')}</span>
      </div>

      <div className="tree-scroll">
        {roots.length === 0 ? (
          <div className="tree-empty">
            <span className="tree-empty-mark" aria-hidden="true">
              ∅
            </span>
            <p>{t('sidebar.treeEmptyTitle')}</p>
            <span>{t('sidebar.treeEmptyHint')}</span>
          </div>
        ) : visibleRoots.length === 0 ? (
          <div className="tree-empty">
            <span className="tree-empty-mark" aria-hidden="true">
              ∅
            </span>
            <p>{t('sidebar.treeNoMatchTitle', { query })}</p>
            <span>{t('sidebar.treeNoMatchHint')}</span>
          </div>
        ) : (
          <ul className="tree-list">
            {visibleRoots.map((root) => (
              <Branch
                key={root.path}
                node={root}
                depth={0}
                expanded={expanded}
                filtering={filtering}
                activePath={activePath}
                flatIndex={flatIndex}
                onToggleFolder={onToggleFolder}
                onSelect={onSelect}
                onRemoveRoot={onRemoveRoot}
                t={t}
              />
            ))}
          </ul>
        )}
      </div>

      <footer className="sidebar-foot">
        <div className="foot-stats">
          <span>{t('sidebar.footReels', { count: String(totalFiles).padStart(2, '0') })}</span>
          <span className="foot-sep" aria-hidden="true">
            ·
          </span>
          <span>{formatBytes(totalBytes)}</span>
        </div>
        <div className="foot-note">{t('sidebar.footPrivacy')}</div>
      </footer>
    </aside>
  )
}
