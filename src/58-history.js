/* ------------------------------------------------------------------ *
 * Version history for a single note.
 *
 * Edits are batched: the first edit opens a ten-minute window, everything
 * changed inside it lands in ONE version, and the version body is the note as
 * it stood when the window shut. A note you keep editing all afternoon ends up
 * with a handful of snapshots instead of thousands of keystroke frames.
 *
 * The panel lives at the bottom of the note sheet and stays collapsed until it
 * is asked for, so normal reading is unchanged.
 * ------------------------------------------------------------------ */

;(function () {
  'use strict'

  DSN.addStrings({
    'history.title': '历史版本',
    'history.count': '{count} 个版本',
    'history.empty': '还没有历史版本。第一次修改后，10 分钟内的改动会归并成一个版本。',
    'history.pending': '正在记录：还有 {minutes} 分钟归档',
    'history.soon': '正在记录：即将归档',
    'history.restore': '恢复',
    'history.restoreHint': '用这个版本覆盖当前内容（当前内容会先存成一个版本）',
    'history.copy': '复制',
    'history.remove': '删除',
    'history.removeHint': '删除这个版本',
    'history.restored': '已恢复到这个版本',
    'history.restoreFailed': '这个版本已经不在了',
    'history.copied': '已复制这个版本的内容',
    'history.copyFailed': '复制失败，当前浏览器不允许写入剪贴板',
    'history.removed': '已删除这个版本',
    'history.tasks': '{done}/{total} 待办',
    'history.byFile': '文件预览',
  }, {
    'history.title': 'History',
    'history.count': '{count} versions',
    'history.empty': 'No versions yet. After the first edit, everything within ten minutes becomes one version.',
    'history.pending': 'Recording — archived in {minutes} min',
    'history.soon': 'Recording — about to archive',
    'history.restore': 'Restore',
    'history.restoreHint': 'Replace the note with this version (the current content is saved first)',
    'history.copy': 'Copy',
    'history.remove': 'Delete',
    'history.removeHint': 'Delete this version',
    'history.restored': 'Restored that version',
    'history.restoreFailed': 'That version is gone',
    'history.copied': 'Copied that version',
    'history.copyFailed': 'Copy failed — this browser blocked the clipboard',
    'history.removed': 'Deleted that version',
    'history.tasks': '{done}/{total} to-dos',
    'history.byFile': 'File preview',
  })

  function historyPrevent(event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
  }

  function historyStop(event) {
    if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
  }

  function excerptOf(version) {
    var text = String(version.text || '').replace(/\s+/g, ' ').trim()
    if (!text) return ''
    return text.length > 90 ? text.slice(0, 90) + '…' : text
  }

  function minutesLeft(history) {
    if (history.startedAt === null) return -1
    var left = history.startedAt + DSN.HISTORY_WINDOW_MS - Date.now()
    return left <= 0 ? 0 : Math.ceil(left / 60000)
  }

  function copyVersion(version, t) {
    try {
      var result = DSN.copyRich(version.html || '', version.text || '')
      if (result && typeof result.then === 'function') {
        result.then(function () {
          DSN.toast(t('history.copied'), 'success')
        }, function () {
          DSN.toast(t('history.copyFailed'), 'error')
        })
        return
      }
      var ok = result !== false
      DSN.toast(t(ok ? 'history.copied' : 'history.copyFailed'), ok ? 'success' : 'error')
    } catch (error) {
      DSN.log('history copy failed', error)
      DSN.toast(t('history.copyFailed'), 'error')
    }
  }

  DSN.HistoryPanel = function HistoryPanel(props) {
    var React = DSN.React
    var store = props.store
    var t = props.t || DSN.fallbackT
    var note = props.note
    var openState = React.useState(false)
    var open = openState[0]
    var setOpen = openState[1]
    var history = DSN.normalizeHistory(note.history)
    var versions = history.versions.slice().sort(function (a, b) { return b.at - a.at })
    var left = minutesLeft(history)

    function toggle() {
      setOpen(!open)
    }

    function restore(version) {
      var done = store.actions.restoreVersion(note.id, version.id)
      DSN.toast(t(done ? 'history.restored' : 'history.restoreFailed'), done ? 'success' : 'error')
    }

    function remove(version) {
      var done = store.actions.removeVersion(note.id, version.id)
      if (done) DSN.toast(t('history.removed'), 'success')
    }

    var head = [
      h('span', { key: 'icon', className: 'dsn-history-chevron' + (open ? ' is-open' : '') }, h(DSN.Icon, { name: 'chevron', size: 10 })),
      h('span', { key: 'title', className: 'dsn-history-title' }, t('history.title')),
      versions.length
        ? h('span', { key: 'count', className: 'dsn-history-count' }, t('history.count', { count: versions.length }))
        : null,
      left >= 0
        ? h('span', {
          key: 'pending',
          className: 'dsn-history-pending',
          title: t('history.pending', { minutes: left }),
        }, left === 0 ? t('history.soon') : t('history.pending', { minutes: left }))
        : null,
    ]

    var rows = null
    if (open) {
      rows = versions.length
        ? versions.map(function (version) {
          var done = (version.tasks || []).filter(function (task) { return task.done }).length
          var total = (version.tasks || []).length
          return h('div', { key: version.id, className: 'dsn-history-row' },
            h('div', { className: 'dsn-history-rowhead' },
              h('span', { className: 'dsn-history-when' }, DSN.formatAge(version.at, t)),
              h('span', { className: 'dsn-history-excerpt', title: excerptOf(version) }, excerptOf(version) || t('detail.title')),
              total ? h('span', { className: 'dsn-history-tasks' }, t('history.tasks', { done: done, total: total })) : null),
            h('div', { className: 'dsn-history-actions' },
              h('button', {
                type: 'button',
                className: 'dsn-history-btn is-primary',
                title: t('history.restoreHint'),
                onClick: function (event) { historyPrevent(event); historyStop(event); restore(version) },
              }, t('history.restore')),
              h('button', {
                type: 'button',
                className: 'dsn-history-btn',
                onClick: function (event) { historyPrevent(event); historyStop(event); copyVersion(version, t) },
              }, t('history.copy')),
              h('button', {
                type: 'button',
                className: 'dsn-history-btn is-danger',
                title: t('history.removeHint'),
                onClick: function (event) { historyPrevent(event); historyStop(event); remove(version) },
              }, t('history.remove'))))
        })
        : h('p', { className: 'dsn-history-empty' }, t('history.empty'))
    }

    return h('div', { className: 'dsn-history' + (open ? ' is-open' : ''), 'data-dsn-history': '1' },
      h('button', {
        type: 'button',
        className: 'dsn-history-head',
        'aria-expanded': open ? 'true' : 'false',
        onClick: function (event) { historyPrevent(event); historyStop(event); toggle() },
      }, head),
      rows ? h('div', { className: 'dsn-history-body' }, rows) : null)
  }

  /**
   * Commit windows whose ten minutes elapsed with no further edit. Polls while
   * the board is open and flushes once more when the page is hidden or closed,
   * so a note that was edited and then abandoned still gets its version.
   */
  DSN.installHistory = function (options) {
    var store = options && options.store
    if (!store || !store.actions || typeof store.actions.flushHistory !== 'function') return function () {}
    var disposed = false

    function sweep() {
      if (disposed) return
      try {
        store.actions.flushHistory()
      } catch (error) {
        DSN.log('history sweep failed', error)
      }
    }

    var timer = setInterval(sweep, DSN.HISTORY_TICK_MS)
    if (timer && typeof timer.unref === 'function') timer.unref()

    function onHide() {
      if (document.visibilityState === 'hidden') sweep()
    }

    window.addEventListener('pagehide', sweep)
    document.addEventListener('visibilitychange', onHide)
    sweep()

    return function dispose() {
      disposed = true
      clearInterval(timer)
      window.removeEventListener('pagehide', sweep)
      document.removeEventListener('visibilitychange', onHide)
    }
  }

  DSN.addCss('history', [
    /* ------------------------- version history ------------------------ */
    '.dsn-history { margin-top: 12px; border-top: 0.5px solid var(--dsw-alias-border-l3, rgba(0,0,0,0.08)); padding-top: 8px; }',
    '.dsn-history-head { display: flex; align-items: center; gap: 6px; width: 100%; padding: 4px 2px;',
    '  border: 0; background: transparent; text-align: left; cursor: pointer; border-radius: 7px;',
    '  font: inherit; color: var(--dsw-alias-label-secondary, #586273); }',
    '.dsn-history-head:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.05)); }',
    '.dsn-history-head:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #3b6ef6); outline-offset: 1px; }',
    '.dsn-history-chevron { display: inline-flex; align-items: center; transition: transform 120ms ease; opacity: 0.7; }',
    '.dsn-history-chevron.is-open { transform: rotate(180deg); }',
    '.dsn-history-title { font-size: 11.5px; font-weight: 600; }',
    '.dsn-history-count { font-size: 11px; color: var(--dsw-alias-label-tertiary, #8a929e); }',
    '.dsn-history-pending { margin-left: auto; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8a929e);',
    '  padding: 1px 6px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2, rgba(15,17,21,0.04)); }',
    '.dsn-history-body { display: flex; flex-direction: column; gap: 6px; padding: 6px 0 2px; }',
    '.dsn-history-row { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px;',
    '  background: var(--dsw-alias-bg-layer-2, rgba(15,17,21,0.035)); }',
    '.dsn-history-rowhead { display: flex; align-items: baseline; gap: 8px; min-width: 0; flex: 1 1 auto; }',
    '.dsn-history-when { flex: 0 0 auto; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8a929e); }',
    '.dsn-history-excerpt { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;',
    '  font-size: 11.5px; color: var(--dsw-alias-label-primary, #1f2329); }',
    '.dsn-history-tasks { flex: 0 0 auto; font-size: 10px; color: var(--dsw-alias-label-tertiary, #8a929e); }',
    '.dsn-history-actions { display: flex; align-items: center; gap: 4px; flex: 0 0 auto; }',
    '.dsn-history-btn { border: 0; background: transparent; padding: 2px 6px; border-radius: 6px; cursor: pointer;',
    '  font: inherit; font-size: 11px; color: var(--dsw-alias-label-secondary, #586273); }',
    '.dsn-history-btn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.06));',
    '  color: var(--dsw-alias-label-primary, #1f2329); }',
    '.dsn-history-btn.is-primary { color: var(--dsw-alias-state-business-primary, #3b6ef6); font-weight: 600; }',
    '.dsn-history-btn.is-danger { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8a929e); }',
    '.dsn-history-btn.is-danger:hover { color: var(--dsw-alias-label-error, #d83931); }',
    '.dsn-history-empty { margin: 0; padding: 4px 2px 2px; font-size: 11px; line-height: 1.5;',
    '  color: var(--dsw-alias-label-tertiary, #8a929e); }',
  ].join('\n'))
})();
