/* ------------------------------------------------------------------ *
 * The notes document: state shape, pure mutations, localStorage
 * persistence, and cross-window synchronization (a picture-in-picture
 * window is a second document of the same browser tab, so it shares this
 * store instance directly; other tabs get BroadcastChannel messages).
 * ------------------------------------------------------------------ */

DSN.STORAGE_KEY = 'dsh-notes/v1'
DSN.CHANNEL_NAME = '@@DSN_STORE_KEY@@'
DSN.MAX_NOTES = 800
DSN.MAX_HTML = 600000
/**
 * Priority is a four-step scale; `normal` is the default so an untouched board
 * looks exactly like it always did. Higher rank sorts first.
 */
DSN.PRIORITIES = ['urgent', 'high', 'normal', 'low']
DSN.DEFAULT_PRIORITY = 'normal'
DSN.PRIORITY_RANK = { urgent: 3, high: 2, normal: 1, low: 0 }
/** Checklists and comment threads are bounded so one note cannot blow the document up. */
DSN.MAX_TASKS = 60
DSN.MAX_TASK_TEXT = 200
/**
 * A note can hold several named checklists. The tasks stay FLAT in `note.tasks`
 * with a `listId` pointing at one entry of `note.lists`, so an older payload (or
 * another machine on an older bundle) still reads them as one checklist.
 */
DSN.MAX_LISTS = 12
DSN.MAX_LIST_TITLE = 40
DSN.DEFAULT_LIST_ID = 'list-default'
DSN.MAX_COMMENTS = 80
DSN.MAX_COMMENT_HTML = 4000
/**
 * Version history is batched instead of per-keystroke: the first edit opens a
 * window, every change until the window closes lands in ONE version, and the
 * version body is simply the note as it stood when the window shut. Ten minutes
 * per window keeps a day of tinkering down to a handful of snapshots.
 */
DSN.HISTORY_WINDOW_MS = 10 * 60 * 1000
DSN.HISTORY_TICK_MS = 20000
DSN.MAX_VERSIONS = 20
DSN.MAX_VERSION_HTML = 120000
DSN.MAX_HISTORY_HTML = 400000
/** Detached note windows: how many may float at once, and their size bounds. */
DSN.MAX_FLOATERS = 8
DSN.FLOAT_W = 360
DSN.FLOAT_H = 300
DSN.FLOAT_MIN_W = 220
DSN.FLOAT_MIN_H = 110
DSN.FLOAT_MAX_W = 1100
DSN.FLOAT_MAX_H = 2000

DSN.emptyState = function (t) {
  var translate = typeof t === 'function' ? t : DSN.fallbackT
  var inboxId = 'sec-inbox'
  return {
    version: 1,
    sections: [{ id: inboxId, name: translate('section.inbox'), order: 0 }],
    notes: [],
    ui: {
      open: false,
      collapsed: false,
      panel: null,
      activeSectionId: inboxId,
      view: 'board',
      search: '',
      seen: false,
      floaters: [],
      sort: 'time',
      priorityFilter: 'all',
      hideDone: false,
      detailNoteId: null,
    },
  }
}

/**
 * One checklist item: plain text, so it stays readable in the JSON document.
 * `createdAt` / `updatedAt` / `doneAt` drive the single timestamp the row shows:
 * when it was added, when it was ticked, or when it last changed.
 */
function normalizeTask(item) {
  if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id) return null
  var done = item.done === true
  var createdAt = Number(item.createdAt)
  if (!isFinite(createdAt) || createdAt <= 0) createdAt = 0
  var updatedAt = Number(item.updatedAt)
  if (!isFinite(updatedAt) || updatedAt <= 0) updatedAt = createdAt
  var doneAt = Number(item.doneAt)
  if (!isFinite(doneAt) || doneAt <= 0) doneAt = 0
  return {
    id: item.id,
    text: String(item.text == null ? '' : item.text).slice(0, DSN.MAX_TASK_TEXT),
    done: done,
    listId: typeof item.listId === 'string' && item.listId ? item.listId : DSN.DEFAULT_LIST_ID,
    createdAt: createdAt,
    updatedAt: updatedAt,
    doneAt: done ? doneAt || updatedAt || createdAt : 0,
  }
}

/** One named checklist. Tasks carry the id; the list itself only names the group. */
function normalizeChecklist(item) {
  if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id) return null
  var title = typeof item.title === 'string' ? item.title.replace(/\s+/g, ' ').trim() : ''
  return {
    id: item.id,
    title: title.slice(0, DSN.MAX_LIST_TITLE),
    createdAt: Number(item.createdAt) || 0,
  }
}

/** One comment: rich text, the same sanitized subset every other surface uses. */
function normalizeComment(item) {
  if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id) return null
  var html = typeof item.html === 'string' ? item.html.slice(0, DSN.MAX_COMMENT_HTML) : ''
  var text = typeof item.text === 'string' ? item.text : ''
  return {
    id: item.id,
    html: html,
    text: text,
    createdAt: Number(item.createdAt) || Date.now(),
  }
}

function normalizeTaskList(raw) {
  var list = Array.isArray(raw) ? raw : []
  var out = []
  for (var i = 0; i < list.length && out.length < DSN.MAX_TASKS; i += 1) {
    var task = normalizeTask(list[i])
    if (task) out.push(task)
  }
  return out
}

/**
 * Keep the declared checklists, and materialise an entry for every `listId` a
 * task points at — a task must never become unreachable because its group went
 * missing (old payload, hand-edited file, a merge that dropped the list).
 */
function normalizeChecklists(raw, tasks) {
  var list = Array.isArray(raw) ? raw : []
  var out = []
  var seen = {}
  for (var i = 0; i < list.length && out.length < DSN.MAX_LISTS; i += 1) {
    var checklist = normalizeChecklist(list[i])
    if (!checklist || seen[checklist.id]) continue
    seen[checklist.id] = true
    out.push(checklist)
  }
  var pending = Array.isArray(tasks) ? tasks : []
  for (var j = 0; j < pending.length; j += 1) {
    var listId = pending[j].listId
    if (!listId || seen[listId]) continue
    seen[listId] = true
    out.push({ id: listId, title: '', createdAt: 0 })
  }
  return out
}

function normalizeCommentList(raw) {
  var list = Array.isArray(raw) ? raw : []
  var out = []
  for (var i = 0; i < list.length && out.length < DSN.MAX_COMMENTS; i += 1) {
    var comment = normalizeComment(list[i])
    if (comment) out.push(comment)
  }
  out.sort(function (a, b) { return a.createdAt - b.createdAt })
  return out
}

/**
 * Where a captured note came from. The board never renders this; it is the
 * transcript coordinate the capture saw, kept so a note can be quoted back into
 * a composer exactly the way 引用文本 does (the quote body is plain text, the
 * position is only ours to remember).
 */
function normalizeOriginFile(item) {
  if (!item || typeof item !== 'object') return null
  var path = typeof item.path === 'string' ? item.path.trim().slice(0, 400) : ''
  if (!path) return null
  function lineOf(value) {
    var line = Number(value)
    return isFinite(line) && line > 0 ? Math.round(line) : null
  }
  var line = lineOf(item.line)
  var endLine = lineOf(item.endLine)
  if (line !== null && endLine !== null && endLine < line) endLine = line
  return { path: path, line: line, endLine: line === null ? null : endLine === null ? line : endLine }
}

function normalizeSource(item) {
  if (!item || typeof item !== 'object') return null
  var source = {
    sessionId: typeof item.sessionId === 'string' && item.sessionId ? item.sessionId : null,
    sessionTitle: typeof item.sessionTitle === 'string' ? item.sessionTitle.slice(0, 120) : '',
    workspaceId: typeof item.workspaceId === 'string' && item.workspaceId ? item.workspaceId : null,
    workspaceTitle: typeof item.workspaceTitle === 'string' ? item.workspaceTitle.slice(0, 120) : '',
    workspacePath: typeof item.workspacePath === 'string' ? item.workspacePath.slice(0, 400) : '',
  }
  if (!source.sessionId && !source.sessionTitle) return null
  return source
}

function normalizeOrigin(item) {
  if (!item || typeof item !== 'object') return null
  var sessionId = typeof item.sessionId === 'string' && item.sessionId ? item.sessionId : null
  var nodeKey = typeof item.nodeKey === 'string' && item.nodeKey ? item.nodeKey : null
  var anchorKey = typeof item.anchorKey === 'string' && item.anchorKey ? item.anchorKey : null
  var turn = Number(item.turn)
  var file = normalizeOriginFile(item.file)
  var origin = {
    sessionId: sessionId,
    sessionTitle: typeof item.sessionTitle === 'string' ? item.sessionTitle.slice(0, 120) : '',
    turn: isFinite(turn) && turn >= 0 ? Math.round(turn) : null,
    nodeKey: nodeKey,
    anchorKey: anchorKey,
    file: file,
  }
  if (!origin.sessionId && !origin.nodeKey && !origin.anchorKey && origin.turn === null && !file) return null
  return origin
}

/**
 * One archived version of a note. `at` is when the batch window it belongs to
 * closed, not when each keystroke happened.
 */
function normalizeVersion(item) {
  if (!item || typeof item !== 'object') return null
  var id = typeof item.id === 'string' && item.id ? item.id : null
  var at = Number(item.at)
  if (!id || !isFinite(at) || at <= 0) return null
  var html = typeof item.html === 'string' ? item.html.slice(0, DSN.MAX_VERSION_HTML) : ''
  var text = typeof item.text === 'string' && item.text
    ? item.text.slice(0, 20000)
    : (typeof DSN.htmlToText === 'function' ? DSN.htmlToText(html) : '')
  return {
    id: id,
    at: Math.round(at),
    html: html,
    text: text,
    title: typeof item.title === 'string' ? item.title.slice(0, 200) : '',
    kind: typeof item.kind === 'string' ? item.kind : 'text',
    priority: DSN.PRIORITY_RANK[item.priority] === undefined ? DSN.DEFAULT_PRIORITY : item.priority,
    tasks: normalizeTaskList(item.tasks),
  }
}

/** `{ startedAt, versions }` — the open window plus every closed one, oldest first. */
function normalizeHistory(item) {
  var started = Number(item && item.startedAt)
  var raw = Array.isArray(item && item.versions) ? item.versions : []
  var versions = []
  var seen = {}
  for (var i = 0; i < raw.length; i += 1) {
    var version = normalizeVersion(raw[i])
    if (!version || seen[version.id]) continue
    seen[version.id] = true
    versions.push(version)
  }
  versions.sort(function (a, b) { return a.at - b.at })
  if (versions.length > DSN.MAX_VERSIONS) versions = versions.slice(versions.length - DSN.MAX_VERSIONS)
  return {
    startedAt: isFinite(started) && started > 0 ? Math.round(started) : null,
    versions: versions,
  }
}

DSN.normalizeVersion = normalizeVersion
DSN.normalizeHistory = normalizeHistory
DSN.normalizeTaskList = normalizeTaskList
DSN.normalizeChecklists = normalizeChecklists
DSN.normalizeCommentList = normalizeCommentList
DSN.normalizeOrigin = normalizeOrigin
DSN.normalizeSource = normalizeSource

DSN.normalizeState = function (raw, t) {
  var base = DSN.emptyState(t)
  if (!raw || typeof raw !== 'object') return base
  var sections = Array.isArray(raw.sections) ? raw.sections.filter(function (item) {
    return item && typeof item.id === 'string' && item.id
  }).map(function (item, index) {
    return {
      id: item.id,
      name: typeof item.name === 'string' ? item.name : base.sections[0].name,
      order: typeof item.order === 'number' ? item.order : index,
    }
  }) : []
  if (sections.length === 0) sections = base.sections
  sections.sort(function (a, b) { return a.order - b.order })

  var knownSections = new Set(sections.map(function (item) { return item.id }))
  var notes = Array.isArray(raw.notes) ? raw.notes.filter(function (item) {
    return item && typeof item.id === 'string'
  }).map(function (item) {
    var tasks = normalizeTaskList(item.tasks)
    return {
      id: item.id,
      sectionId: knownSections.has(item.sectionId) ? item.sectionId : sections[0].id,
      html: typeof item.html === 'string' ? item.html : '',
      text: typeof item.text === 'string' ? item.text : '',
      title: typeof item.title === 'string' ? item.title : '',
      kind: typeof item.kind === 'string' ? item.kind : 'text',
      source: normalizeSource(item.source),
      origin: normalizeOrigin(item.origin),
      createdAt: Number(item.createdAt) || Date.now(),
      updatedAt: Number(item.updatedAt) || Number(item.createdAt) || Date.now(),
      pinned: item.pinned === true,
      deletedAt: Number(item.deletedAt) || null,
      priority: DSN.PRIORITY_RANK[item.priority] === undefined ? DSN.DEFAULT_PRIORITY : item.priority,
      tasks: tasks,
      lists: normalizeChecklists(item.lists, tasks),
      comments: normalizeCommentList(item.comments),
      history: normalizeHistory(item.history),
    }
  }) : []

  var ui = Object.assign({}, base.ui, raw.ui && typeof raw.ui === 'object' ? raw.ui : {})
  if (!knownSections.has(ui.activeSectionId)) ui.activeSectionId = sections[0].id
  if (ui.view !== 'trash' && ui.view !== 'tasks') ui.view = 'board'
  ui.sort = ui.sort === 'priority' ? 'priority' : 'time'
  ui.priorityFilter = DSN.PRIORITY_RANK[ui.priorityFilter] === undefined ? 'all' : ui.priorityFilter
  ui.hideDone = ui.hideDone === true
  ui.detailNoteId = typeof ui.detailNoteId === 'string' && ui.detailNoteId ? ui.detailNoteId : null
  var panel = ui.panel
  ui.panel = panel && typeof panel === 'object'
    && isFinite(panel.x) && isFinite(panel.y) && isFinite(panel.w) && isFinite(panel.h)
    ? { x: Number(panel.x), y: Number(panel.y), w: Number(panel.w), h: Number(panel.h) }
    : null
  ui.search = typeof ui.search === 'string' ? ui.search : ''
  ui.seen = ui.seen === true
  ui.floaters = DSN.normalizeFloaters(ui.floaters)
  return { version: 1, sections: sections, notes: notes, ui: ui }
}

/** Keep only well-formed detached windows: one per note, clamped geometry. */
DSN.normalizeFloaters = function (raw) {
  var list = Array.isArray(raw) ? raw : []
  var seen = {}
  var out = []
  for (var i = 0; i < list.length; i += 1) {
    var item = list[i]
    if (!item || typeof item.noteId !== 'string' || !item.noteId) continue
    if (seen[item.noteId]) continue
    if (!isFinite(item.x) || !isFinite(item.y)) continue
    seen[item.noteId] = true
    out.push({
      noteId: item.noteId,
      x: Math.round(Number(item.x)),
      y: Math.round(Number(item.y)),
      w: DSN.clamp(Math.round(Number(item.w)) || DSN.FLOAT_W, DSN.FLOAT_MIN_W, DSN.FLOAT_MAX_W),
      h: DSN.clamp(Math.round(Number(item.h)) || DSN.FLOAT_H, DSN.FLOAT_MIN_H, DSN.FLOAT_MAX_H),
      z: Math.round(Number(item.z)) || 1,
      collapsed: item.collapsed === true,
    })
    if (out.length >= DSN.MAX_FLOATERS) break
  }
  return out
}

/**
 * Create the notes store.
 * @param {{ t?: Function, storage?: Storage|null, key?: string }} options
 */
DSN.createStore = function (options) {
  var config = options || {}
  var t = typeof config.t === 'function' ? config.t : DSN.fallbackT
  var key = config.key || DSN.STORAGE_KEY
  var storage = config.storage === undefined
    ? (function () { try { return window.localStorage } catch (error) { return null } })()
    : config.storage

  var listeners = new Set()
  var state = null
  var saveTimer = null
  var lastWrite = 0
  var channel = null
  var disposed = false

  function notify() {
    listeners.forEach(function (fn) {
      try { fn(state) } catch (error) { DSN.log('store listener failed', error) }
    })
  }

  function readStored() {
    if (!storage) return null
    try {
      var raw = storage.getItem(key)
      if (!raw) return null
      return DSN.normalizeState(JSON.parse(raw), t)
    } catch (error) {
      DSN.log('stored notes unreadable', error)
      return null
    }
  }

  function writeStored() {
    if (!storage) return false
    try {
      storage.setItem(key, JSON.stringify(state))
      lastWrite = Date.now()
      return true
    } catch (error) {
      DSN.log('stored notes write failed', error)
      DSN.toast(t('status.storageFull'), 'error')
      return false
    }
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(function () { saveTimer = null; writeStored() }, 250)
  }

  function scheduleBroadcast() {
    if (!channel) return
    try { channel.postMessage({ type: 'state', at: Date.now(), state: state }) } catch (error) {
      DSN.log('broadcast failed', error)
    }
  }

  function commit(next, options) {
    if (disposed) return
    if (!next || next === state) return
    state = next
    notify()
    var flags = options || {}
    if (flags.persist !== false) scheduleSave()
    if (flags.broadcast !== false) scheduleBroadcast()
  }

  function update(mutator) {
    var next = mutator(state)
    if (next !== state) commit(next)
    return next
  }

  function withNotes(mapFn) {
    return update(function (current) {
      return Object.assign({}, current, { notes: current.notes.map(mapFn) })
    })
  }

  /* --------------------------- version history ------------------------ */

  /**
   * The note as it stands right now, frozen into a version. Because history is
   * batched, this is what the note looked like when its window closed — not a
   * replay of individual keystrokes.
   */
  function versionOf(note, at) {
    return normalizeVersion({
      id: DSN.uid('ver'),
      at: at,
      html: note.html,
      text: note.text,
      title: note.title,
      kind: note.kind,
      priority: note.priority,
      tasks: note.tasks,
    })
  }

  /** Drop the oldest versions until count and total html sit inside the caps. */
  function trimVersions(versions) {
    var list = versions.slice()
    var budget = 0
    for (var i = 0; i < list.length; i += 1) budget += (list[i].html || '').length
    while (list.length > 1 && (list.length > DSN.MAX_VERSIONS || budget > DSN.MAX_HISTORY_HTML)) {
      budget -= (list[0].html || '').length
      list.shift()
    }
    return list
  }

  function appendVersion(history, note, at) {
    var versions = history.versions.slice()
    var snapshot = versionOf(note, at)
    if (!snapshot) return history
    var last = versions[versions.length - 1]
    if (last && last.html === snapshot.html && last.title === snapshot.title) return history
    versions.push(snapshot)
    return { startedAt: null, versions: trimVersions(versions) }
  }

  /**
   * An edit is about to be applied. If the open window already ran its ten
   * minutes, archive the pre-edit state and start a fresh window; otherwise the
   * edit simply joins the window that is already open.
   */
  function touchHistory(note) {
    var now = Date.now()
    var history = DSN.normalizeHistory(note.history)
    if (history.startedAt === null) return { startedAt: now, versions: history.versions }
    if (now - history.startedAt < DSN.HISTORY_WINDOW_MS) return history
    var closed = appendVersion(history, note, history.startedAt + DSN.HISTORY_WINDOW_MS)
    return { startedAt: now, versions: closed.versions }
  }

  /** Archive a window whose time is up, even if nobody edited again. */
  function closeHistory(note, now) {
    var history = DSN.normalizeHistory(note.history)
    if (history.startedAt === null) return null
    if (now - history.startedAt < DSN.HISTORY_WINDOW_MS) return null
    return appendVersion(history, note, history.startedAt + DSN.HISTORY_WINDOW_MS)
  }

  function historyDue(note, now) {
    var history = DSN.normalizeHistory(note && note.history)
    return history.startedAt !== null && now - history.startedAt >= DSN.HISTORY_WINDOW_MS
  }

  /* ------------------------------ actions ---------------------------- */

  var actions = {
    setOpen: function (open) {
      update(function (current) {
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { open: open === true, seen: true }) })
      })
    },
    toggleOpen: function () {
      update(function (current) {
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { open: !current.ui.open, seen: true }) })
      })
    },
    setCollapsed: function (collapsed) {
      update(function (current) {
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { collapsed: collapsed === true }) })
      })
    },
    setPanelRect: function (rect) {
      update(function (current) {
        return Object.assign({}, current, {
          ui: Object.assign({}, current.ui, {
            panel: rect
              ? { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.w), h: Math.round(rect.h) }
              : null,
          }),
        })
      })
    },
    setActiveSection: function (sectionId) {
      update(function (current) {
        return Object.assign({}, current, {
          ui: Object.assign({}, current.ui, { activeSectionId: sectionId, view: 'board' }),
        })
      })
    },
    setView: function (view) {
      var next = view === 'trash' || view === 'tasks' ? view : 'board'
      update(function (current) {
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { view: next }) })
      })
    },
    setSearch: function (query) {
      update(function (current) {
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { search: String(query || '') }) })
      })
    },
    /** Ordering of the visible notes: the historical time order, or by priority. */
    setSort: function (sort) {
      var next = sort === 'priority' ? 'priority' : 'time'
      update(function (current) {
        if (current.ui.sort === next) return current
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { sort: next }) })
      })
    },
    /** `'all'` or one of DSN.PRIORITIES. */
    setPriorityFilter: function (priority) {
      var next = DSN.PRIORITY_RANK[priority] === undefined ? 'all' : priority
      update(function (current) {
        if (current.ui.priorityFilter === next) return current
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { priorityFilter: next }) })
      })
    },
    setHideDone: function (hide) {
      update(function (current) {
        var next = hide === true
        if (current.ui.hideDone === next) return current
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { hideDone: next }) })
      })
    },
    toggleHideDone: function () {
      update(function (current) {
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { hideDone: !current.ui.hideDone }) })
      })
    },
    /** Which note is open in the detail/comment sheet, or null. */
    setDetail: function (noteId) {
      var next = typeof noteId === 'string' && noteId ? noteId : null
      update(function (current) {
        if (current.ui.detailNoteId === next) return current
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { detailNoteId: next }) })
      })
    },
    /* -------------------- detached note windows ---------------------- */
    /** Open a floating window for `noteId` (or raise it when already open). */
    addFloater: function (noteId, rect) {
      var id = String(noteId || '')
      if (!id) return null
      update(function (current) {
        var floaters = current.ui.floaters || []
        var topZ = 1
        for (var i = 0; i < floaters.length; i += 1) topZ = Math.max(topZ, floaters[i].z || 1)
        var existing = -1
        for (var j = 0; j < floaters.length; j += 1) if (floaters[j].noteId === id) existing = j
        if (existing >= 0) {
          return Object.assign({}, current, {
            ui: Object.assign({}, current.ui, {
              floaters: floaters.map(function (item) {
                return item.noteId === id ? Object.assign({}, item, { z: topZ + 1, collapsed: false }) : item
              }),
            }),
          })
        }
        var next = floaters.slice()
        if (next.length >= DSN.MAX_FLOATERS) {
          var lowest = 0
          for (var k = 1; k < next.length; k += 1) if ((next[k].z || 1) < (next[lowest].z || 1)) lowest = k
          next.splice(lowest, 1)
        }
        var box = rect || {}
        next.push({
          noteId: id,
          x: Math.round(Number(box.x) || 0),
          y: Math.round(Number(box.y) || 0),
          w: DSN.clamp(Math.round(Number(box.w)) || DSN.FLOAT_W, DSN.FLOAT_MIN_W, DSN.FLOAT_MAX_W),
          h: DSN.clamp(Math.round(Number(box.h)) || DSN.FLOAT_H, DSN.FLOAT_MIN_H, DSN.FLOAT_MAX_H),
          z: topZ + 1,
          collapsed: false,
        })
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { floaters: next }) })
      })
      return id
    },
    moveFloater: function (noteId, x, y) {
      update(function (current) {
        return Object.assign({}, current, {
          ui: Object.assign({}, current.ui, {
            floaters: (current.ui.floaters || []).map(function (item) {
              return item.noteId === noteId
                ? Object.assign({}, item, { x: Math.round(Number(x) || 0), y: Math.round(Number(y) || 0) })
                : item
            }),
          }),
        })
      })
    },
    resizeFloater: function (noteId, w, h) {
      update(function (current) {
        return Object.assign({}, current, {
          ui: Object.assign({}, current.ui, {
            floaters: (current.ui.floaters || []).map(function (item) {
              return item.noteId === noteId
                ? Object.assign({}, item, {
                  w: DSN.clamp(Math.round(Number(w)) || DSN.FLOAT_W, DSN.FLOAT_MIN_W, DSN.FLOAT_MAX_W),
                  h: DSN.clamp(Math.round(Number(h)) || DSN.FLOAT_H, DSN.FLOAT_MIN_H, DSN.FLOAT_MAX_H),
                })
                : item
            }),
          }),
        })
      })
    },
    raiseFloater: function (noteId) {
      update(function (current) {
        var floaters = current.ui.floaters || []
        var topZ = 0
        for (var i = 0; i < floaters.length; i += 1) topZ = Math.max(topZ, floaters[i].z || 1)
        var currentEntry = null
        for (var j = 0; j < floaters.length; j += 1) if (floaters[j].noteId === noteId) currentEntry = floaters[j]
        if (!currentEntry || currentEntry.z === topZ) return current
        return Object.assign({}, current, {
          ui: Object.assign({}, current.ui, {
            floaters: floaters.map(function (item) {
              return item.noteId === noteId ? Object.assign({}, item, { z: topZ + 1 }) : item
            }),
          }),
        })
      })
    },
    removeFloater: function (noteId) {
      update(function (current) {
        var floaters = current.ui.floaters || []
        if (!floaters.some(function (item) { return item.noteId === noteId })) return current
        return Object.assign({}, current, {
          ui: Object.assign({}, current.ui, {
            floaters: floaters.filter(function (item) { return item.noteId !== noteId }),
          }),
        })
      })
    },
    setFloaterCollapsed: function (noteId, collapsed) {
      update(function (current) {
        return Object.assign({}, current, {
          ui: Object.assign({}, current.ui, {
            floaters: (current.ui.floaters || []).map(function (item) {
              return item.noteId === noteId ? Object.assign({}, item, { collapsed: collapsed === true }) : item
            }),
          }),
        })
      })
    },
    closeAllFloaters: function () {
      update(function (current) {
        if (!(current.ui.floaters || []).length) return current
        return Object.assign({}, current, { ui: Object.assign({}, current.ui, { floaters: [] }) })
      })
    },
    addNote: function (payload) {
      var input = payload || {}
      var sectionId = input.sectionId || state.ui.activeSectionId || state.sections[0].id
      if (!state.sections.some(function (item) { return item.id === sectionId })) sectionId = state.sections[0].id
      var now = Date.now()
      var html = String(input.html || '')
      if (html.length > DSN.MAX_HTML) html = html.slice(0, DSN.MAX_HTML)
      var text = String(input.text || '')
      var tasks = normalizeTaskList(input.tasks)
      var note = {
        id: input.id || DSN.uid('note'),
        sectionId: sectionId,
        html: html,
        text: text || DSN.htmlToText(html),
        title: String(input.title || ''),
        kind: input.kind || DSN.detectKind(html, text),
        source: normalizeSource(input.source),
        origin: normalizeOrigin(input.origin),
        createdAt: now,
        updatedAt: now,
        pinned: input.pinned === true,
        deletedAt: null,
        priority: DSN.PRIORITY_RANK[input.priority] === undefined ? DSN.DEFAULT_PRIORITY : input.priority,
        tasks: tasks,
        lists: normalizeChecklists(input.lists, tasks),
        comments: normalizeCommentList(input.comments),
        history: normalizeHistory(input.history),
      }
      var notes = state.notes.slice()
      if (notes.length >= DSN.MAX_NOTES) {
        var oldest = null
        for (var i = notes.length - 1; i >= 0; i--) {
          if (notes[i].deletedAt) { oldest = i; break }
        }
        if (oldest === null) oldest = notes.length - 1
        notes.splice(oldest, 1)
      }
      notes.unshift(note)
      commit(Object.assign({}, state, { notes: notes }))
      return note.id
    },
    updateNote: function (noteId, patch) {
      var input = patch || {}
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var next = Object.assign({}, note, input, { updatedAt: Date.now() })
        if (typeof input.html === 'string') {
          next.html = input.html.slice(0, DSN.MAX_HTML)
          if (input.text === undefined) next.text = DSN.htmlToText(next.html)
        }
        if (input.text !== undefined) next.text = String(input.text)
        var touchesBody = input.html !== undefined || input.text !== undefined || input.title !== undefined
        if (touchesBody && input.history === undefined) next.history = touchHistory(note)
        return next
      })
    },
    deleteNote: function (noteId) {
      // Deleting closes the detached window first — a floating window must never
      // outlive (or show) a note that moved to the trash.
      update(function (current) {
        return Object.assign({}, current, {
          notes: current.notes.map(function (note) {
            return note.id === noteId ? Object.assign({}, note, { deletedAt: Date.now(), pinned: false }) : note
          }),
          ui: Object.assign({}, current.ui, {
            floaters: (current.ui.floaters || []).filter(function (item) { return item.noteId !== noteId }),
          }),
        })
      })
    },
    restoreNote: function (noteId) {
      withNotes(function (note) {
        if (note.id !== noteId) return note
        return Object.assign({}, note, { deletedAt: null })
      })
    },
    purgeNote: function (noteId) {
      update(function (current) {
        return Object.assign({}, current, {
          notes: current.notes.filter(function (note) { return note.id !== noteId }),
          ui: Object.assign({}, current.ui, {
            floaters: (current.ui.floaters || []).filter(function (item) { return item.noteId !== noteId }),
          }),
        })
      })
    },
    emptyTrash: function () {
      update(function (current) {
        var keep = current.notes.filter(function (note) { return !note.deletedAt })
        var alive = {}
        for (var i = 0; i < keep.length; i += 1) alive[keep[i].id] = true
        return Object.assign({}, current, {
          notes: keep,
          ui: Object.assign({}, current.ui, {
            floaters: (current.ui.floaters || []).filter(function (item) { return alive[item.noteId] }),
          }),
        })
      })
    },
    setPinned: function (noteId, pinned) {
      withNotes(function (note) {
        if (note.id !== noteId) return note
        return Object.assign({}, note, { pinned: pinned === true })
      })
    },
    togglePin: function (noteId) {
      withNotes(function (note) {
        if (note.id !== noteId) return note
        return Object.assign({}, note, { pinned: !note.pinned })
      })
    },
    /* -------------------- priority ---------------------- */
    /** `'low' | 'normal' | 'high' | 'urgent'`; anything else falls back to normal. */
    setPriority: function (noteId, priority) {
      var next = DSN.PRIORITY_RANK[priority] === undefined ? DSN.DEFAULT_PRIORITY : priority
      withNotes(function (note) {
        if (note.id !== noteId || note.priority === next) return note
        return Object.assign({}, note, { priority: next, updatedAt: Date.now(), history: touchHistory(note) })
      })
    },
    /* -------------------- checklists --------------------- */
    /**
     * Append an item to one checklist. The list defaults to the note's first one,
     * and a note without any named list gets a default entry, so a to-do typed on
     * an old note keeps working exactly like before.
     */
    addTask: function (noteId, text, listId) {
      var value = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, DSN.MAX_TASK_TEXT)
      if (!value) return null
      var taskId = null
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var tasks = (note.tasks || []).slice()
        if (tasks.length >= DSN.MAX_TASKS) return note
        var lists = (note.lists || []).slice()
        var targetId = typeof listId === 'string' && listId ? listId : (lists[0] ? lists[0].id : DSN.DEFAULT_LIST_ID)
        var known = false
        for (var i = 0; i < lists.length; i += 1) if (lists[i].id === targetId) known = true
        if (!known) {
          if (lists.length >= DSN.MAX_LISTS) return note
          lists.push({ id: targetId, title: '', createdAt: 0 })
        }
        var now = Date.now()
        taskId = DSN.uid('task')
        tasks.push({
          id: taskId,
          text: value,
          done: false,
          listId: targetId,
          createdAt: now,
          updatedAt: now,
          doneAt: 0,
        })
        return Object.assign({}, note, { tasks: tasks, lists: lists, updatedAt: now, history: touchHistory(note) })
      })
      return taskId
    },
    /** Add an empty named checklist; returns its id, or null when the note is full. */
    addList: function (noteId, title) {
      var listId = null
      var value = String(title == null ? '' : title).replace(/\s+/g, ' ').trim().slice(0, DSN.MAX_LIST_TITLE)
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var lists = (note.lists || []).slice()
        if (lists.length >= DSN.MAX_LISTS) return note
        listId = DSN.uid('list')
        lists.push({ id: listId, title: value, createdAt: Date.now() })
        return Object.assign({}, note, { lists: lists, updatedAt: Date.now(), history: touchHistory(note) })
      })
      return listId
    },
    renameList: function (noteId, listId, title) {
      var value = String(title == null ? '' : title).replace(/\s+/g, ' ').trim().slice(0, DSN.MAX_LIST_TITLE)
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var found = false
        var lists = (note.lists || []).map(function (list) {
          if (list.id !== listId || list.title === value) return list
          found = true
          return Object.assign({}, list, { title: value })
        })
        return found ? Object.assign({}, note, { lists: lists, updatedAt: Date.now(), history: touchHistory(note) }) : note
      })
    },
    /** Drop a checklist together with the items it owned. */
    removeList: function (noteId, listId) {
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var lists = (note.lists || []).filter(function (list) { return list.id !== listId })
        if (lists.length === (note.lists || []).length) return note
        var tasks = (note.tasks || []).filter(function (task) { return task.listId !== listId })
        return Object.assign({}, note, { lists: lists, tasks: tasks, updatedAt: Date.now(), history: touchHistory(note) })
      })
    },
    setTaskText: function (noteId, taskId, text) {
      var value = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, DSN.MAX_TASK_TEXT)
      if (!value) return
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var changed = false
        var now = Date.now()
        var tasks = (note.tasks || []).map(function (task) {
          if (task.id !== taskId || task.text === value) return task
          changed = true
          return Object.assign({}, task, { text: value, updatedAt: now })
        })
        return changed ? Object.assign({}, note, { tasks: tasks, updatedAt: now, history: touchHistory(note) }) : note
      })
    },
    /** Tick or untick one item; the row then shows the tick time or the last change. */
    toggleTask: function (noteId, taskId) {
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var found = false
        var now = Date.now()
        var tasks = (note.tasks || []).map(function (task) {
          if (task.id !== taskId) return task
          found = true
          var done = !task.done
          return Object.assign({}, task, {
            done: done,
            doneAt: done ? now : 0,
            updatedAt: now,
          })
        })
        return found ? Object.assign({}, note, { tasks: tasks, updatedAt: now, history: touchHistory(note) }) : note
      })
    },
    /** Reorder one item inside its own checklist; `beforeTaskId` null drops it last. */
    moveTask: function (noteId, taskId, beforeTaskId) {
      var moved = false
      if (taskId && beforeTaskId && taskId === beforeTaskId) return false
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var tasks = (note.tasks || []).slice()
        var from = -1
        var i
        for (i = 0; i < tasks.length; i += 1) if (tasks[i].id === taskId) from = i
        if (from < 0) return note
        var listId = tasks[from].listId
        var slots = []
        var orderIds = []
        for (i = 0; i < tasks.length; i += 1) {
          if (tasks[i].listId !== listId) continue
          slots.push(i)
          orderIds.push(tasks[i].id)
        }
        if (slots.length < 2) return note
        var before = orderIds.slice()
        var pos = orderIds.indexOf(taskId)
        orderIds.splice(pos, 1)
        var insertAt = beforeTaskId ? orderIds.indexOf(beforeTaskId) : -1
        if (insertAt < 0) orderIds.push(taskId)
        else orderIds.splice(insertAt, 0, taskId)
        if (before.join('|') === orderIds.join('|')) return note
        var byId = {}
        for (i = 0; i < tasks.length; i += 1) byId[tasks[i].id] = tasks[i]
        for (i = 0; i < slots.length; i += 1) tasks[slots[i]] = byId[orderIds[i]]
        moved = true
        return Object.assign({}, note, { tasks: tasks, updatedAt: Date.now() })
      })
      return moved
    },
    removeTask: function (noteId, taskId) {
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var tasks = (note.tasks || []).filter(function (task) { return task.id !== taskId })
        if (tasks.length === (note.tasks || []).length) return note
        return Object.assign({}, note, { tasks: tasks, updatedAt: Date.now(), history: touchHistory(note) })
      })
    },
    /** Drop every finished item so a long checklist can be reset in one click. */
    clearDoneTasks: function (noteId, listId) {
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var tasks = (note.tasks || []).filter(function (task) {
          if (listId && task.listId !== listId) return true
          return !task.done
        })
        if (tasks.length === (note.tasks || []).length) return note
        return Object.assign({}, note, { tasks: tasks, updatedAt: Date.now(), history: touchHistory(note) })
      })
    },
    /* -------------------- comments ---------------------- */
    addComment: function (noteId, html, text) {
      var raw = typeof html === 'string' ? html : ''
      var safe = ''
      try {
        safe = typeof DSN.sanitizeHtml === 'function' ? DSN.sanitizeHtml(raw) : raw
      } catch (error) {
        DSN.log('comment sanitize failed', error)
        safe = ''
      }
      var plain = typeof text === 'string' && text
        ? text
        : (typeof DSN.htmlToText === 'function' ? DSN.htmlToText(safe) : '')
      plain = String(plain || '').trim()
      var body = safe.length > DSN.MAX_COMMENT_HTML ? safe.slice(0, DSN.MAX_COMMENT_HTML) : safe
      if (typeof DSN.htmlToText === 'function' && !DSN.htmlToText(body).trim()) return null
      var commentId = null
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var comments = (note.comments || []).slice()
        if (comments.length >= DSN.MAX_COMMENTS) return note
        commentId = DSN.uid('cmt')
        comments.push({ id: commentId, html: body, text: plain, createdAt: Date.now() })
        return Object.assign({}, note, { comments: comments, updatedAt: Date.now() })
      })
      return commentId
    },
    removeComment: function (noteId, commentId) {
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var comments = (note.comments || []).filter(function (item) { return item.id !== commentId })
        if (comments.length === (note.comments || []).length) return note
        return Object.assign({}, note, { comments: comments, updatedAt: Date.now() })
      })
    },
    /* -------------------- version history ---------------- */
    /**
     * Archive every window whose ten minutes are up. Called by the sweeper every
     * few seconds and before the page hides, so a note left alone still gets its
     * version. Returns how many notes were archived.
     */
    flushHistory: function () {
      var now = Date.now()
      var due = state.notes.some(function (note) { return historyDue(note, now) })
      if (!due) return 0
      var count = 0
      withNotes(function (note) {
        var history = closeHistory(note, now)
        if (!history) return note
        count += 1
        return Object.assign({}, note, { history: history })
      })
      return count
    },
    /** Put a version's body back. The state it replaces is archived first, so a rollback is itself undoable. */
    restoreVersion: function (noteId, versionId) {
      var restored = null
      withNotes(function (note) {
        if (note.id !== noteId || restored) return note
        var history = DSN.normalizeHistory(note.history)
        var version = null
        for (var i = 0; i < history.versions.length; i += 1) {
          if (history.versions[i].id === versionId) { version = history.versions[i]; break }
        }
        if (!version) return note
        var now = Date.now()
        var archived = appendVersion(history, note, now)
        restored = version
        return Object.assign({}, note, {
          html: version.html,
          text: version.text,
          title: version.title,
          kind: version.kind,
          priority: version.priority,
          tasks: version.tasks.map(function (task) { return Object.assign({}, task) }),
          updatedAt: now,
          history: { startedAt: now, versions: archived.versions },
        })
      })
      return restored
    },
    removeVersion: function (noteId, versionId) {
      var removed = false
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var history = DSN.normalizeHistory(note.history)
        var versions = history.versions.filter(function (version) { return version.id !== versionId })
        if (versions.length === history.versions.length) return note
        removed = true
        return Object.assign({}, note, { history: { startedAt: history.startedAt, versions: versions } })
      })
      return removed
    },
    /**
     * Fill in the workspace half of a note's source after the fact.
     *
     * Notes captured before workspaces were recorded only carry a Session, and
     * the board fills the rest in once the client's session/workspace lists are
     * readable. `updatedAt` is deliberately untouched so the card keeps its
     * place in the time-sorted board.
     */
    setNoteSource: function (noteId, patch) {
      var extra = patch && typeof patch === 'object' ? patch : null
      if (!extra) return false
      var applied = false
      withNotes(function (note) {
        if (note.id !== noteId) return note
        var current = normalizeSource(note.source)
        if (!current) return note
        var merged = normalizeSource(Object.assign({}, current, {
          sessionId: extra.sessionId || current.sessionId,
          sessionTitle: extra.sessionTitle || current.sessionTitle,
          workspaceId: extra.workspaceId || current.workspaceId,
          workspaceTitle: extra.workspaceTitle || current.workspaceTitle,
          workspacePath: extra.workspacePath || current.workspacePath,
        }))
        if (!merged || merged.workspaceTitle === current.workspaceTitle) return note
        applied = true
        return Object.assign({}, note, { source: merged })
      })
      return applied
    },
    /** Move a note into `sectionId`, placing it before `beforeId` when given. */
    moveNote: function (noteId, sectionId, beforeId) {
      update(function (current) {
        var index = current.notes.findIndex(function (note) { return note.id === noteId })
        if (index < 0) return current
        var target = current.sections.some(function (item) { return item.id === sectionId })
          ? sectionId
          : current.notes[index].sectionId
        var notes = current.notes.slice()
        var moved = Object.assign({}, notes[index], {
          sectionId: target,
          pinned: beforeId === null ? notes[index].pinned : notes[index].pinned,
          updatedAt: Date.now(),
        })
        notes.splice(index, 1)
        var insertAt = beforeId ? notes.findIndex(function (note) { return note.id === beforeId }) : -1
        if (insertAt < 0) {
          var lastInSection = -1
          for (var i = 0; i < notes.length; i++) if (notes[i].sectionId === target) lastInSection = i
          insertAt = lastInSection + 1 || 0
          if (insertAt === 0) {
            // empty target section: insert after the last note of the preceding sections
            insertAt = 0
          }
        }
        notes.splice(insertAt, 0, moved)
        return Object.assign({}, current, { notes: notes })
      })
    },
    addSection: function (name) {
      var id = DSN.uid('sec')
      update(function (current) {
        var order = current.sections.reduce(function (max, item) { return Math.max(max, item.order + 1) }, 0)
        return Object.assign({}, current, {
          sections: current.sections.concat([{
            id: id,
            name: String(name || '').trim() || t('section.inbox'),
            order: order,
          }]),
          ui: Object.assign({}, current.ui, { activeSectionId: id, view: 'board' }),
        })
      })
      return id
    },
    renameSection: function (sectionId, name) {
      update(function (current) {
        return Object.assign({}, current, {
          sections: current.sections.map(function (item) {
            return item.id === sectionId ? Object.assign({}, item, { name: String(name || '').trim() || item.name }) : item
          }),
        })
      })
    },
    deleteSection: function (sectionId) {
      update(function (current) {
        if (current.sections.length <= 1) return current
        var sections = current.sections.filter(function (item) { return item.id !== sectionId })
        var fallback = sections[0].id
        return Object.assign({}, current, {
          sections: sections,
          notes: current.notes.map(function (note) {
            return note.sectionId === sectionId ? Object.assign({}, note, { sectionId: fallback }) : note
          }),
          ui: Object.assign({}, current.ui, {
            activeSectionId: current.ui.activeSectionId === sectionId ? fallback : current.ui.activeSectionId,
          }),
        })
      })
    },
    importState: function (raw) {
      var next = DSN.normalizeState(raw, t)
      commit(next)
      return next
    },
    replaceState: function (raw) {
      commit(DSN.normalizeState(raw, t))
    },
  }

  /* --------------------------- init and sync ------------------------- */

  state = readStored() || DSN.emptyState(t)

  try {
    if (typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function') {
      channel = new window.BroadcastChannel(DSN.CHANNEL_NAME)
      channel.onmessage = function (event) {
        var data = event && event.data
        if (!data || data.type !== 'state' || !data.state) return
        if (data.origin === DSN.storeId) return
        // Last writer wins; adopting never echoes back.
        state = DSN.normalizeState(data.state, t)
        notify()
      }
    }
  } catch (error) {
    DSN.log('BroadcastChannel unavailable', error)
    channel = null
  }

  // A second tab may also write localStorage without a channel delivery.
  var onStorage = function (event) {
    if (!event || event.key !== key || !event.newValue) return
    try {
      state = DSN.normalizeState(JSON.parse(event.newValue), t)
      notify()
    } catch (error) { DSN.log('storage event unreadable', error) }
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)

  var wrappedActions = {}
  // High-frequency, purely local geometry: persisted, but not broadcast (other
  // windows keep their own copy until the next meaningful change).
  var QUIET = { setSearch: 1, setPanelRect: 1, moveFloater: 1, resizeFloater: 1, raiseFloater: 1 }
  Object.keys(actions).forEach(function (name) {
    wrappedActions[name] = function () {
      var result = actions[name].apply(null, arguments)
      if (channel && !QUIET[name]) {
        try { channel.postMessage({ type: 'state', origin: DSN.storeId, state: state }) } catch (error) { /* ignore */ }
      }
      return result
    }
  })

  return {
    getSnapshot: function () { return state },
    subscribe: function (fn) {
      listeners.add(fn)
      return function () { listeners.delete(fn) }
    },
    actions: wrappedActions,
    flush: function () {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null }
      return writeStored()
    },
    getLastWrite: function () { return lastWrite },
    dispose: function () {
      disposed = true
      if (saveTimer) clearTimeout(saveTimer)
      saveTimer = null
      listeners.clear()
      if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
      if (channel) {
        try { channel.close() } catch (error) { /* ignore */ }
        channel = null
      }
    },
  }
}

DSN.storeId = DSN.uid('store')
