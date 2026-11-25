/* ------------------------------------------------------------------ *
 * Priorities, checklists and comments.
 *
 * Three small surfaces that all hang off one note:
 *   - priority: a four-step scale, shown as a coloured pill that is also a
 *     native <select> so choosing one costs exactly one interaction;
 *   - tasks: a checklist with progress, edited in place or from the sheet;
 *   - comments: the "note about the note" thread, rendered with the same
 *     sanitizer and typography as the note body.
 * They live in their own fragment so 50-board.js only has to place them.
 * ------------------------------------------------------------------ */

;(function () {
  'use strict'

  var ReactDOM = require('react-dom')

  /* The panel is a backdrop-filter container, so a `position: fixed` popover
   * rendered inside it would be positioned against the panel instead of the
   * viewport. Menus are therefore portalled into <body> and placed by hand. */

  DSN.addStrings({
    'priority.urgent': '紧急',
    'priority.high': '高',
    'priority.normal': '普通',
    'priority.low': '低',
    'priority.label': '优先级',
    'tab.tasks': '待办',
    'filter.sort': '排序',
    'filter.sortTime': '时间',
    'filter.sortPriority': '优先级',
    'filter.priority': '优先级',
    'filter.all': '全部',
    'filter.hideDone': '隐藏已完成',
    'filter.hideDoneHint': '隐藏所有待办都已勾选的便签',
    'task.add': '添加待办',
    'task.title': '待办',
    'task.placeholder': '添加一条待办，回车保存',
    'task.progress': '{done}/{total}',
    'task.clearDone': '清空已完成',
    'task.remove': '删除待办',
    'task.empty': '这条便签还没有待办',
    'task.note': '所属便签',
    'task.chip': '待办',
    'task.timeAdded': '添加于 {when}',
    'task.timeDone': '完成于 {when}',
    'task.timeEdited': '修改于 {when}',
    'task.dragHint': '拖动可以调整顺序',
    'list.new': '新建清单',
    'list.placeholder': '清单名称',
    'list.remove': '删除清单',
    'list.all': '全部清单',
    'list.filter': '按清单筛选',
    'comment.title': '评论',
    'comment.placeholder': '写下评论，Enter 发送，Shift+Enter 换行',
    'comment.send': '发送',
    'comment.empty': '还没有评论',
    'comment.remove': '删除评论',
    'comment.author': '我',
    'comment.hint': 'Enter 发送 · Shift+Enter 换行',
    'detail.title': '便签详情',
    'detail.open': '打开评论与待办',
    'detail.close': '关闭详情',
    'detail.emptyTask': '还没有待办',
    'tasks.title': '待办',
    'tasks.openTasks': '{n} 条待办',
    'tasks.groupNote': '便签',
    'tasks.empty': '所有便签都没有未完成的待办',
    'tasks.emptyList': '「{name}」里没有未完成的待办',
    'tasks.summary': '{open} 条未完成 · {notes} 个便签',
    'tasks.emptySection': '这个分区还没有待办',
    'tasks.emptyHint': '待办来自便签里的清单。在下面写一条，回车就会新建一个「待办清单」便签。',
    'tasks.addFirst': '写一条待办，回车创建清单',
    'tasks.listTitle': '待办清单',
  }, {
    'priority.urgent': 'Urgent',
    'priority.high': 'High',
    'priority.normal': 'Normal',
    'priority.low': 'Low',
    'priority.label': 'Priority',
    'tab.tasks': 'To-dos',
    'filter.sort': 'Sort',
    'filter.sortTime': 'Time',
    'filter.sortPriority': 'Priority',
    'filter.priority': 'Priority',
    'filter.all': 'All',
    'filter.hideDone': 'Hide finished',
    'filter.hideDoneHint': 'Hide notes whose checklist is fully done',
    'task.add': 'Add to-do',
    'task.title': 'To-do',
    'task.placeholder': 'Add a to-do, press Enter',
    'task.progress': '{done}/{total}',
    'task.clearDone': 'Clear finished',
    'task.remove': 'Remove to-do',
    'task.empty': 'This note has no to-dos yet',
    'task.note': 'Note',
    'task.chip': 'To-do',
    'task.timeAdded': 'Added {when}',
    'task.timeDone': 'Done {when}',
    'task.timeEdited': 'Edited {when}',
    'task.dragHint': 'Drag to reorder',
    'list.new': 'New list',
    'list.placeholder': 'List name',
    'list.remove': 'Delete list',
    'list.all': 'All lists',
    'list.filter': 'Filter by list',
    'comment.title': 'Comments',
    'comment.placeholder': 'Write a comment — Enter sends, Shift+Enter breaks the line',
    'comment.send': 'Send',
    'comment.empty': 'No comments yet',
    'comment.remove': 'Remove comment',
    'comment.author': 'Me',
    'comment.hint': 'Enter sends · Shift+Enter breaks the line',
    'detail.title': 'Note details',
    'detail.open': 'Open comments and to-dos',
    'detail.close': 'Close details',
    'detail.emptyTask': 'No to-dos yet',
    'tasks.title': 'To-dos',
    'tasks.openTasks': '{n} open',
    'tasks.groupNote': 'Note',
    'tasks.empty': 'No open to-dos across all notes',
    'tasks.emptyList': 'Nothing open in “{name}”',
    'tasks.summary': '{open} open across {notes} notes',
    'tasks.emptySection': 'No to-dos in this section yet',
    'tasks.emptyHint': 'To-dos live in the checklist of a note. Type one below and press Enter to create a to-do note.',
    'tasks.addFirst': 'Type a to-do, press Enter',
    'tasks.listTitle': 'To-dos',
  })

  DSN.PRIORITY_META = {
    urgent: {
      token: 'var(--dsw-alias-label-error, #d9534f)',
      soft: 'color-mix(in srgb, var(--dsw-alias-label-error, #d9534f) 13%, transparent)',
    },
    high: {
      token: 'var(--dsw-alias-state-business-primary, #4176e6)',
      soft: 'color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 13%, transparent)',
    },
    normal: {
      token: 'var(--dsw-alias-label-secondary, #6b7280)',
      soft: 'color-mix(in srgb, var(--dsw-alias-label-secondary, #6b7280) 10%, transparent)',
    },
    low: {
      token: 'var(--dsw-alias-label-tertiary, #adb2b8)',
      soft: 'transparent',
    },
  }

  DSN.priorityMeta = function (priority) {
    return DSN.PRIORITY_META[priority] || DSN.PRIORITY_META.normal
  }

  function extraPrevent(event) {
    if (event && event.preventDefault) event.preventDefault()
  }

  function extraStop(event) {
    if (event && event.stopPropagation) event.stopPropagation()
  }

  /* ------------------------------------------------------------------ *
   * priority
   * ------------------------------------------------------------------ */

  /* ------------------------------------------------------------------ *
   * select menu
   *
   * A themed replacement for the native <select>: the browser control brings
   * its own OS styling that clashes with the board, so every choice is a pill
   * button plus a portalled popover that matches the rest of the UI.
   *
   * props: { t, value, options: [{ value, label, dot? }], onChange(value),
   *          variant: 'filter' | 'pill', ariaLabel?, title?, className? }
   * ------------------------------------------------------------------ */

  var MENU_Z = 2147483005

  DSN.SelectMenu = function SelectMenu(props) {
    var React = DSN.React
    var t = props.t || DSN.fallbackT
    var options = props.options || []
    var variant = props.variant === 'pill' ? 'pill' : 'filter'
    var openState = React.useState(false)
    var open = openState[0]
    var setOpen = openState[1]
    var activeState = React.useState(-1)
    var active = activeState[0]
    var setActive = activeState[1]
    var btnRef = React.useRef(null)
    var menuRef = React.useRef(null)

    var currentIndex = -1
    for (var i = 0; i < options.length; i += 1) {
      if (options[i].value === props.value) currentIndex = i
    }
    var currentOption = currentIndex >= 0 ? options[currentIndex] : null

    function closeMenu(refocus) {
      setOpen(false)
      setActive(-1)
      if (refocus && btnRef.current && typeof btnRef.current.focus === 'function') btnRef.current.focus()
    }

    function choose(index) {
      var option = options[index]
      closeMenu(true)
      if (!option) return
      if (option.value !== props.value && typeof props.onChange === 'function') props.onChange(option.value)
    }

    function placeMenu() {
      var button = btnRef.current
      var menu = menuRef.current
      if (!button || !menu || typeof button.getBoundingClientRect !== 'function') return
      var anchor = button.getBoundingClientRect()
      var box = menu.getBoundingClientRect()
      var vw = window.innerWidth || 1024
      var vh = window.innerHeight || 768
      var left = Math.min(Math.max(6, anchor.left), Math.max(6, vw - box.width - 6))
      var top = anchor.bottom + 4
      if (top + box.height > vh - 6) top = Math.max(6, anchor.top - box.height - 4)
      menu.style.left = Math.round(left) + 'px'
      menu.style.top = Math.round(top) + 'px'
      menu.style.minWidth = Math.round(Math.max(anchor.width, 132)) + 'px'
      menu.style.visibility = 'visible'
    }

    React.useEffect(function () {
      if (open) placeMenu()
    }, [open])

    React.useEffect(function () {
      if (!open) return undefined

      function onPointerDown(event) {
        var menu = menuRef.current
        var button = btnRef.current
        if (menu && menu.contains && menu.contains(event.target)) return
        if (button && button.contains && button.contains(event.target)) return
        setOpen(false)
        setActive(-1)
      }

      function onKeyDown(event) {
        var count = options.length
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          closeMenu(true)
          return
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          var step = event.key === 'ArrowDown' ? 1 : -1
          setActive(function (previous) {
            var base = previous < 0 ? (step > 0 ? -1 : 0) : previous
            return (base + step + count + count) % count
          })
          return
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.stopPropagation()
          choose(active >= 0 ? active : currentIndex)
          return
        }
        if (event.key === 'Tab') {
          setOpen(false)
          setActive(-1)
        }
      }

      document.addEventListener('pointerdown', onPointerDown, true)
      document.addEventListener('keydown', onKeyDown, true)
      window.addEventListener('resize', placeMenu)
      window.addEventListener('scroll', placeMenu, true)
      return function () {
        document.removeEventListener('pointerdown', onPointerDown, true)
        document.removeEventListener('keydown', onKeyDown, true)
        window.removeEventListener('resize', placeMenu)
        window.removeEventListener('scroll', placeMenu, true)
      }
    }, [open, active, props.value, options.length])

    function toggle() {
      if (open) {
        closeMenu(false)
        return
      }
      setActive(currentIndex)
      setOpen(true)
    }

    var triggerClass = variant === 'pill'
      ? 'dsn-prio dsn-prio--' + (currentOption ? currentOption.value : DSN.DEFAULT_PRIORITY) + ' dsn-prio--pick dsn-select--pill'
      : 'dsn-select dsn-select--filter'

    var trigger = h('button', {
      ref: btnRef,
      type: 'button',
      className: triggerClass + (open ? ' is-open' : '') + (props.className ? ' ' + props.className : ''),
      title: props.title || props.ariaLabel || undefined,
      'aria-haspopup': 'listbox',
      'aria-expanded': open ? 'true' : 'false',
      'aria-label': props.ariaLabel || undefined,
      'data-dsn-nodrag': '1',
      'data-dsn-select': variant,
      'data-value': props.value,
      onPointerDown: function (event) { event.preventDefault(); event.stopPropagation() },
      onClick: function (event) { event.preventDefault(); event.stopPropagation(); toggle() },
    },
      currentOption && currentOption.dot
        ? h('span', { className: 'dsn-prio-dot', style: { background: currentOption.dot }, 'aria-hidden': 'true' })
        : null,
      h('span', { className: 'dsn-select-text' }, currentOption ? currentOption.label : ''),
      h('span', { className: 'dsn-select-chevron', 'aria-hidden': 'true' }, h(DSN.Icon, { name: 'chevron', size: 10 })))

    var menu = open ? ReactDOM.createPortal(
      h('div', {
        ref: menuRef,
        className: 'dsn-menu',
        role: 'listbox',
        'aria-label': props.ariaLabel || undefined,
        'data-dsn-menu': '1',
        style: { zIndex: MENU_Z, visibility: 'hidden' },
      },
        options.map(function (option, index) {
          var selected = option.value === props.value
          return h('button', {
            key: option.value,
            type: 'button',
            role: 'option',
            className: 'dsn-menu-item' + (selected ? ' is-selected' : '') + (index === active ? ' is-active' : ''),
            'aria-selected': selected ? 'true' : 'false',
            'data-value': option.value,
            onPointerDown: function (event) { event.preventDefault() },
            onMouseEnter: function () { setActive(index) },
            onClick: function (event) { event.preventDefault(); event.stopPropagation(); choose(index) },
          },
            option.dot ? h('span', { className: 'dsn-menu-dot', style: { background: option.dot }, 'aria-hidden': 'true' }) : null,
            h('span', { className: 'dsn-menu-label' }, option.label),
            selected ? h('span', { className: 'dsn-menu-check', 'aria-hidden': 'true' }, h(DSN.Icon, { name: 'check', size: 12 })) : null)
        })),
      document.body) : null

    return h('span', { className: 'dsn-select-wrap' }, trigger, menu)
  }

  /** Coloured read-only pill (used in the tasks view and the sheet header). */
  DSN.PriorityPill = function PriorityPill(props) {
    var t = props.t || DSN.fallbackT
    var priority = DSN.PRIORITY_RANK[props.priority] === undefined ? DSN.DEFAULT_PRIORITY : props.priority
    var meta = DSN.priorityMeta(priority)
    return h('span', {
      className: 'dsn-prio dsn-prio--' + priority + (props.className ? ' ' + props.className : ''),
      title: t('priority.label') + ' · ' + t('priority.' + priority),
      'data-priority': priority,
    },
      h('span', { className: 'dsn-prio-dot', 'aria-hidden': 'true' }),
      h('span', { className: 'dsn-prio-text' }, t('priority.' + priority)))
  }

  /** Priority pill that opens the four-step menu. */
  DSN.PrioritySelect = function PrioritySelect(props) {
    var t = props.t || DSN.fallbackT
    var note = props.note || {}
    var priority = DSN.PRIORITY_RANK[note.priority] === undefined ? DSN.DEFAULT_PRIORITY : note.priority
    return h(DSN.SelectMenu, {
      t: t,
      variant: 'pill',
      value: priority,
      className: props.className,
      ariaLabel: t('priority.label'),
      title: t('priority.label'),
      options: DSN.PRIORITIES.map(function (name) {
        return { value: name, label: t('priority.' + name), dot: DSN.priorityMeta(name).token }
      }),
      onChange: function (next) {
        if (props.store && props.store.actions) props.store.actions.setPriority(note.id, next)
      },
    })
  }

  /* ------------------------------------------------------------------ *
   * checklists
   * ------------------------------------------------------------------ */

  /**
   * The single timestamp a row shows: when it was ticked off, or when it last
   * changed, or when it was added — in that order of preference.
   */
  function taskTimeLabel(task, t) {
    var stamp = task.done
      ? (task.doneAt || task.updatedAt || task.createdAt)
      : (task.updatedAt || task.createdAt)
    if (!stamp) return ''
    var when = DSN.formatAge(stamp, t)
    if (task.done) return t('task.timeDone', { when: when })
    if (task.createdAt && task.updatedAt && task.updatedAt - task.createdAt > 60000) {
      return t('task.timeEdited', { when: when })
    }
    return t('task.timeAdded', { when: when })
  }

  function taskFullStamp(task) {
    var stamp = task.done
      ? (task.doneAt || task.updatedAt || task.createdAt)
      : (task.updatedAt || task.createdAt)
    if (!stamp) return ''
    try {
      return new Date(stamp).toLocaleString()
    } catch (error) {
      return ''
    }
  }

  /** One row: tick, the text, the stamp at the right edge, delete. */
  DSN.TaskRow = function TaskRow(props) {
    var store = props.store
    var t = props.t || DSN.fallbackT
    var note = props.note || {}
    var task = props.task || {}
    var stamp = taskTimeLabel(task, t)
    var full = taskFullStamp(task)
    var drag = props.drag || null
    var classes = 'dsn-task'
    if (task.done) classes += ' is-done'
    if (drag && drag.taskId === task.id) classes += ' is-dragging'
    if (drag && drag.taskId !== task.id && drag.overId === task.id) {
      classes += drag.after === true ? ' is-drop-after' : ' is-drop-before'
    }

    return h('div', {
      className: classes,
      'data-task-id': task.id,
      'data-task-list': task.listId || DSN.DEFAULT_LIST_ID,
      'data-dsn-nodrag': '1',
      onPointerDown: function (event) {
        if (typeof props.onRowPointerDown === 'function') props.onRowPointerDown(event, task)
      },
    },
      h('input', {
        className: 'dsn-task-check',
        type: 'checkbox',
        checked: task.done === true,
        'aria-label': task.text,
        onChange: function () { store.actions.toggleTask(note.id, task.id) },
      }),
      h('span', { className: 'dsn-task-text', title: task.text }, task.text),
      stamp ? h('span', { className: 'dsn-task-time', title: full }, stamp) : null,
      h('button', {
        type: 'button',
        className: 'dsn-task-remove',
        'aria-label': t('task.remove'),
        title: t('task.remove'),
        tabIndex: -1,
        onPointerDown: extraPrevent,
        onClick: function (event) {
          extraStop(event)
          store.actions.removeTask(note.id, task.id)
        },
      }, h(DSN.Icon, { name: 'close', size: 11 })))
  }

  /**
   * Every checklist of a note, each one a named group with its own add field.
   * The sheet shows all of them; the aggregated to-do view passes `mode: 'view'`
   * so finished rows and rows that miss the search stay out.
   */
  DSN.TaskList = function TaskList(props) {
    var React = DSN.React
    var store = props.store
    var t = props.t || DSN.fallbackT
    var note = props.note || {}
    var mode = props.mode === 'view' ? 'view' : 'sheet'
    var hideDone = mode === 'view' && props.hideDone === true
    var query = mode === 'view' && typeof props.query === 'string' ? props.query.toLowerCase() : ''
    var tasks = Array.isArray(note.tasks) ? note.tasks : []
    var lists = Array.isArray(note.lists) ? note.lists.slice() : []
    if (!lists.length) lists = [{ id: DSN.DEFAULT_LIST_ID, title: '', createdAt: 0 }]
    var inputs = React.useRef({})
    var bodyRef = React.useRef(null)
    var dragPair = React.useState(null)
    var drag = dragPair[0]
    var setDrag = dragPair[1]
    var dragRef = React.useRef(null)
    var done = 0
    var i

    for (i = 0; i < tasks.length; i += 1) if (tasks[i].done) done += 1

    function bindInput(listId) {
      return function (node) {
        if (node) inputs.current[listId] = node
        else delete inputs.current[listId]
      }
    }

    function addToList(listId) {
      var node = inputs.current[listId]
      if (!node) return
      var value = String(node.value || '').trim()
      if (!value) return
      if (store.actions.addTask(note.id, value, listId)) node.value = ''
      node.focus()
    }

    function addKeyDown(listId) {
      return function (event) {
        if (event.key === 'Enter') {
          extraPrevent(event)
          extraStop(event)
          addToList(listId)
        } else if (event.key === 'Escape') {
          extraStop(event)
          if (inputs.current[listId]) inputs.current[listId].value = ''
        }
      }
    }

    function renameKeyDown(event) {
      if (event.key === 'Enter') {
        extraPrevent(event)
        event.currentTarget.blur()
      }
    }

    /**
     * The rows of one checklist, in visual order. Pointer dragging needs no
     * native HTML5 drag: the row follows the pointer and the model gets one
     * `moveTask` on release, which also lets a row move DOWN a step (a plain
     * "insert before the target" drop cannot express that).
     */
    function rowEntries(listId) {
      var root = bodyRef.current
      var out = []
      if (!root) return out
      var groups = root.querySelectorAll('.dsn-checklist')
      for (var g = 0; g < groups.length; g += 1) {
        if (groups[g].getAttribute('data-list-id') !== listId) continue
        var rows = groups[g].querySelectorAll('.dsn-task')
        for (var r = 0; r < rows.length; r += 1) {
          out.push({ id: rows[r].getAttribute('data-task-id'), el: rows[r] })
        }
      }
      return out
    }

    function dropTarget(listId, taskId, y) {
      var rows = rowEntries(listId)
      var first = null
      var last = null
      for (var r = 0; r < rows.length; r += 1) {
        if (rows[r].id === taskId) continue
        var rect = rows[r].el.getBoundingClientRect()
        if (!first) first = { id: rows[r].id, top: rect.top }
        if (y >= rect.top && y <= rect.bottom) {
          return { id: rows[r].id, after: y > rect.top + rect.height / 2 }
        }
        if (rect.bottom < y) last = { id: rows[r].id, after: true }
      }
      if (last) return last
      if (first && y < first.top) return { id: first.id, after: false }
      return null
    }

    function beginRowDrag(event, task) {
      if (event.button && event.button !== 0) return
      var origin = event.target
      if (origin && typeof origin.closest === 'function' && origin.closest('input, button, textarea, a')) return
      /* Claim the gesture: without this the browser starts selecting the row
       * text while the pointer moves, and the selection flickers behind the
       * dragged row. */
      if (event.cancelable) event.preventDefault()
      var listId = task.listId || DSN.DEFAULT_LIST_ID
      var startX = event.clientX
      var startY = event.clientY
      var moved = false

      function paint(next) {
        var previous = dragRef.current
        if (previous && next && previous.taskId === next.taskId
          && previous.overId === next.overId && previous.after === next.after) return
        if (!previous && !next) return
        dragRef.current = next
        setDrag(next)
      }

      function stopListening() {
        window.removeEventListener('pointermove', onMove, true)
        window.removeEventListener('pointerup', onUp, true)
        window.removeEventListener('pointercancel', onCancel, true)
        window.removeEventListener('keydown', onKey, true)
        if (document.body && document.body.classList) document.body.classList.remove('dsn-task-dragging')
      }

      function onMove(moveEvent) {
        if (!moved) {
          if (Math.abs(moveEvent.clientY - startY) < 4 && Math.abs(moveEvent.clientX - startX) < 4) return
          moved = true
          if (document.body && document.body.classList) document.body.classList.add('dsn-task-dragging')
        }
        var hit = dropTarget(listId, task.id, moveEvent.clientY)
        paint(hit ? { taskId: task.id, listId: listId, overId: hit.id, after: hit.after } : null)
      }

      function onUp() {
        stopListening()
        var final = dragRef.current
        dragRef.current = null
        setDrag(null)
        if (!moved || !final || !final.overId || final.overId === task.id) return
        var beforeId = null
        if (final.after !== true) {
          beforeId = final.overId
        } else {
          var rows = rowEntries(listId)
          var at = -1
          for (var r = 0; r < rows.length; r += 1) if (rows[r].id === final.overId) at = r
          beforeId = at >= 0 && at + 1 < rows.length ? rows[at + 1].id : null
        }
        if (beforeId === task.id) return
        store.actions.moveTask(note.id, task.id, beforeId)
      }

      function onCancel() {
        moved = false
        stopListening()
        dragRef.current = null
        setDrag(null)
      }

      function onKey(keyEvent) {
        if (keyEvent.key !== 'Escape') return
        extraStop(keyEvent)
        onCancel()
      }

      window.addEventListener('pointermove', onMove, true)
      window.addEventListener('pointerup', onUp, true)
      window.addEventListener('pointercancel', onCancel, true)
      window.addEventListener('keydown', onKey, true)
    }

    var listTitle = typeof props.listFilter === 'string' ? props.listFilter.trim() : ''
    var groups = lists.map(function (list) {
      if (listTitle && String(list.title || '').trim() !== listTitle) return null
      var rows = []
      var total = 0
      var listDone = 0
      for (var j = 0; j < tasks.length; j += 1) {
        var task = tasks[j]
        if (task.listId !== list.id) continue
        total += 1
        if (task.done) listDone += 1
        if (hideDone && task.done) continue
        if (query && String(task.text || '').toLowerCase().indexOf(query) < 0) continue
        rows.push(task)
      }
      if (mode === 'view' && !rows.length) return null
      var nameNode = mode === 'view'
        ? (list.title ? h('span', { className: 'dsn-checklist-label' }, list.title) : null)
        : h('input', {
          className: 'dsn-checklist-title',
          type: 'text',
          defaultValue: list.title || '',
          placeholder: t('list.placeholder'),
          'aria-label': t('list.placeholder'),
          spellCheck: false,
          'data-dsn-nodrag': '1',
          onKeyDown: renameKeyDown,
          onBlur: function (event) {
            store.actions.renameList(note.id, list.id, event.target.value)
          },
        })
      // The aggregated view already shows the note's own progress bar, so an
      // unnamed single checklist needs no head row at all.
      var showHead = mode !== 'view' || !!list.title || lists.length > 1
      return h('div', { key: list.id, className: 'dsn-checklist', 'data-list-id': list.id },
        showHead
          ? h('div', { className: 'dsn-checklist-head' },
            nameNode,
            total
              ? h('span', { className: 'dsn-tasks-progress' }, t('task.progress', { done: listDone, total: total }))
              : null,
            mode === 'view'
              ? null
              : h('button', {
                type: 'button',
                className: 'dsn-checklist-remove',
                'aria-label': t('list.remove'),
                title: t('list.remove'),
                tabIndex: -1,
                'data-dsn-nodrag': '1',
                onPointerDown: extraPrevent,
                onClick: function (event) {
                  extraStop(event)
                  store.actions.removeList(note.id, list.id)
                },
              }, h(DSN.Icon, { name: 'close', size: 11 })))
          : null,
        rows.map(function (task) {
          return h(DSN.TaskRow, {
            key: task.id,
            store: store,
            t: t,
            note: note,
            task: task,
            drag: drag,
            onRowPointerDown: beginRowDrag,
          })
        }),
        h('div', { className: 'dsn-task-add', 'data-dsn-nodrag': '1' },
          h(DSN.Icon, { name: 'plus', size: 12 }),
          h('input', {
            ref: bindInput(list.id),
            className: 'dsn-task-input',
            type: 'text',
            placeholder: t('task.placeholder'),
            'aria-label': t('task.add'),
            spellCheck: false,
            'data-dsn-nodrag': '1',
            onKeyDown: addKeyDown(list.id),
          })))
    })

    var head = (props.sheet || tasks.length)
      ? h('div', { className: 'dsn-tasks-head' },
        props.sheet ? h('span', { className: 'dsn-tasks-title' }, t('task.title')) : null,
        tasks.length
          ? h('span', { className: 'dsn-tasks-progress' }, t('task.progress', { done: done, total: tasks.length }))
          : null,
        tasks.length
          ? h('span', { className: 'dsn-tasks-bar', 'aria-hidden': 'true' },
            h('span', {
              className: 'dsn-tasks-bar-fill',
              style: { width: (tasks.length ? Math.round((done / tasks.length) * 100) : 0) + '%' },
            }))
          : null,
        done > 0
          ? h('button', {
            type: 'button',
            className: 'dsn-tasks-clear',
            'data-dsn-nodrag': '1',
            onPointerDown: extraPrevent,
            onClick: function (event) {
              extraStop(event)
              store.actions.clearDoneTasks(note.id)
            },
          }, t('task.clearDone'))
          : null)
      : null

    return h('div', {
      ref: bodyRef,
      className: 'dsn-tasks' + (props.sheet ? ' dsn-tasks--sheet' : '') + (mode === 'view' ? ' dsn-tasks--view' : ''),
      'data-dsn-nodrag': '1',
    },
      head,
      groups,
      mode === 'view'
        ? null
        : h('button', {
          type: 'button',
          className: 'dsn-checklist-new',
          'data-dsn-nodrag': '1',
          onPointerDown: extraPrevent,
          onClick: function (event) {
            extraStop(event)
            store.actions.addList(note.id, '')
          },
        },
          h(DSN.Icon, { name: 'plus', size: 12 }),
          h('span', null, t('list.new'))))
  }

  /* ------------------------------------------------------------------ *
   * comments
   * ------------------------------------------------------------------ */

  DSN.CommentThread = function CommentThread(props) {
    var React = DSN.React
    var store = props.store
    var t = props.t || DSN.fallbackT
    var note = props.note || {}
    var comments = Array.isArray(note.comments) ? note.comments : []
    var compact = props.compact === true
    var draftRef = React.useRef(null)

    function send() {
      var node = draftRef.current
      if (!node) return
      var value = String(node.value || '').trim()
      if (!value) return
      var html = typeof DSN.textToHtml === 'function' ? DSN.textToHtml(value) : value
      var id = store.actions.addComment(note.id, html, value)
      if (!id) return
      node.value = ''
      node.focus()
      DSN.toast(t('comment.send'), 'info')
    }

    function onDraftKeyDown(event) {
      if (event.key === 'Enter' && !event.shiftKey) {
        extraPrevent(event)
        extraStop(event)
        send()
      }
    }

    var rows = comments.map(function (comment) {
      var safe = ''
      try {
        safe = typeof DSN.sanitizeHtml === 'function' ? DSN.sanitizeHtml(comment.html || '') : ''
      } catch (error) {
        DSN.log('comment render failed', error)
      }
      return h('div', { key: comment.id, className: 'dsn-comment', 'data-dsn-nodrag': '1' },
        h('div', { className: 'dsn-comment-main' },
          h('div', { className: 'dsn-comment-head' },
            h('span', { className: 'dsn-comment-name' }, t('comment.author')),
            h('span', { className: 'dsn-comment-dot', 'aria-hidden': 'true' }, '·'),
            h('span', { className: 'dsn-comment-age' }, DSN.formatAge(comment.createdAt, t)),
            h('button', {
              type: 'button',
              className: 'dsn-comment-remove',
              'aria-label': t('comment.remove'),
              title: t('comment.remove'),
              tabIndex: -1,
              onPointerDown: extraPrevent,
              onClick: function (event) {
                extraStop(event)
                store.actions.removeComment(note.id, comment.id)
              },
            }, h(DSN.Icon, { name: 'close', size: 11 }))),
          h('div', { className: 'dsn-comment-body' },
            h(DSN.Content, { html: safe, kind: 'text' }))))
    })

    return h('div', {
      className: 'dsn-comments' + (compact ? ' dsn-comments--compact' : ''),
      'data-dsn-comments': '1',
      'data-dsn-comments-compact': compact ? '1' : undefined,
    },
      h('div', { className: 'dsn-comments-head' },
        h('span', { className: 'dsn-comments-title' }, t('comment.title')),
        h('span', { className: 'dsn-comments-count' }, String(comments.length))),
      comments.length
        ? h('div', { className: 'dsn-comment-list' }, rows)
        : h('p', { className: 'dsn-comments-empty' }, t('comment.empty')),
      h('div', { className: 'dsn-comment-form', 'data-dsn-nodrag': '1' },
        h('textarea', {
          ref: draftRef,
          className: 'dsn-comment-input',
          rows: compact ? 1 : 2,
          placeholder: t('comment.placeholder'),
          'aria-label': t('comment.title'),
          spellCheck: false,
          'data-dsn-nodrag': '1',
          onKeyDown: onDraftKeyDown,
          onPointerDown: function (event) { event.stopPropagation() },
        }),
        h('div', { className: 'dsn-comment-formbar' },
          h('span', { className: 'dsn-comment-hint' }, t('comment.hint')),
          h('button', {
            type: 'button',
            className: 'dsn-btn dsn-btn-tiny dsn-btn-primary',
            'data-dsn-nodrag': '1',
            onPointerDown: extraPrevent,
            onClick: function (event) {
              extraStop(event)
              send()
            },
          }, h('span', null, t('comment.send'))))))
  }

  /* ------------------------------------------------------------------ *
   * detail sheet — the full note: body, checklist, comments
   * ------------------------------------------------------------------ */

  DSN.NoteSheet = function NoteSheet(props) {
    var React = DSN.React
    var t = props.t || DSN.fallbackT
    var note = props.note
    if (!note) return null
    var store = props.store
    var cardRef = React.useRef(null)
    /* Focus the sheet so Escape lands here first: we preventDefault before the
       document handler sees the key, which keeps the panel itself open. */
    React.useEffect(function () {
      var node = cardRef.current
      if (!node) return undefined
      try {
        node.focus({ preventScroll: true })
      } catch (error) { /* older engines ignore the options object */ }
      function onKeyDown(event) {
        if (event.key !== 'Escape') return
        event.preventDefault()
        event.stopPropagation()
        store.actions.setDetail(null)
      }
      node.addEventListener('keydown', onKeyDown)
      return function () { node.removeEventListener('keydown', onKeyDown) }
    }, [note.id])
    var safe = ''
    try {
      safe = typeof DSN.sanitizeHtml === 'function' ? DSN.sanitizeHtml(note.html || '') : ''
    } catch (error) {
      DSN.log('sheet sanitize failed', error)
    }
    var title = note.title || DSN.headline(note.text || '', 80) || t('detail.title')
    return h('div', {
      className: 'dsn-sheet',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': t('detail.title'),
      onPointerDown: function (event) { event.stopPropagation() },
    },
      h('div', { className: 'dsn-sheet-card', ref: cardRef, tabIndex: -1 },
        h('div', { className: 'dsn-sheet-head' },
          h('span', { className: 'dsn-sheet-title', title: title }, title),
          h(DSN.PrioritySelect, { store: store, t: t, note: note }),
          h('button', {
            type: 'button',
            className: 'dsn-sheet-close',
            'aria-label': t('detail.close'),
            title: t('detail.close'),
            onPointerDown: extraPrevent,
            onClick: function (event) {
              extraStop(event)
              store.actions.setDetail(null)
            },
          }, h(DSN.Icon, { name: 'close', size: 13 }))),
        h('div', { className: 'dsn-sheet-meta' },
          h('span', { className: 'dsn-comment-age' }, DSN.formatAge(note.updatedAt, t)),
          note.source && (note.source.sessionTitle || note.source.workspaceTitle)
            ? h('span', { className: 'dsn-chip dsn-note-source', title: DSN.sourceTooltip(note.source) },
              h(DSN.Icon, { name: 'note', size: 11 }),
              h('span', null, t('list.source', { name: DSN.sourceName(note.source) })))
            : null),
        h('div', { className: 'dsn-sheet-body' },
          safe ? h('div', { className: 'dsn-sheet-content' }, h(DSN.Content, { html: safe, kind: note.kind })) : null,
          h(DSN.TaskList, { store: store, t: t, note: note, sheet: true }),
          h(DSN.CommentThread, { store: store, t: t, note: note }),
          typeof DSN.HistoryPanel === 'function' ? h(DSN.HistoryPanel, { store: store, t: t, note: note }) : null)))
  }

  /* ------------------------------------------------------------------ *
   * one input that appends a to-do (or creates the list note)
   * ------------------------------------------------------------------ */

  DSN.TaskAdder = function TaskAdder(props) {
    var React = DSN.React
    var store = props.store
    var t = props.t || DSN.fallbackT
    var noteId = props.noteId || ''
    var create = props.create === true
    var inputRef = React.useRef(null)

    function submit() {
      var node = inputRef.current
      if (!node) return
      var value = String(node.value || '').trim()
      if (!value) return
      var target = noteId
      if (!target && create) target = store.actions.addNote({ title: t('tasks.listTitle'), html: '', text: '' })
      if (!target) return
      if (!store.actions.addTask(target, value)) return
      node.value = ''
      node.focus()
    }

    function onKeyDown(event) {
      if (event.key === 'Enter') {
        extraPrevent(event)
        extraStop(event)
        submit()
      } else if (event.key === 'Escape') {
        extraStop(event)
        if (inputRef.current) inputRef.current.value = ''
      }
    }

    var placeholder = create ? t('tasks.addFirst') : t('task.placeholder')
    return h('div', {
      className: 'dsn-task-add' + (create ? ' dsn-task-add--create' : ''),
      'data-dsn-nodrag': '1',
    },
      h(DSN.Icon, { name: 'plus', size: 12 }),
      h('input', {
        ref: inputRef,
        className: 'dsn-task-input',
        type: 'text',
        placeholder: placeholder,
        'aria-label': create ? t('tasks.addFirst') : t('task.add'),
        spellCheck: false,
        'data-dsn-nodrag': '1',
        onKeyDown: onKeyDown,
      }))
  }

  /* ------------------------------------------------------------------ *
   * aggregated to-do view
   * ------------------------------------------------------------------ */

  DSN.TasksView = function TasksView(props) {
    var React = DSN.React
    var t = props.t || DSN.fallbackT
    var store = props.store
    var state = props.state || {}
    var ui = state.ui || {}
    var notes = Array.isArray(state.notes) ? state.notes : []
    var query = typeof ui.search === 'string' ? ui.search.toLowerCase() : ''
    var hideDone = ui.hideDone === true
    var sectionId = props.sectionId || ''
    var filterPair = React.useState('')
    var listFilter = filterPair[0]
    var setListFilter = filterPair[1]
    var groups = []
    var titles = []
    var titleOpen = {}
    var titleSeen = {}
    var openCount = 0
    var i
    var j

    for (i = 0; i < notes.length; i += 1) {
      var note = notes[i]
      if (!note || note.deletedAt) continue
      if (sectionId && note.sectionId !== sectionId) continue
      var tasks = Array.isArray(note.tasks) ? note.tasks : []
      if (!tasks.length) continue
      var lists = Array.isArray(note.lists) ? note.lists : []
      var titleOf = {}
      for (j = 0; j < lists.length; j += 1) titleOf[lists[j].id] = String(lists[j].title || '').trim()
      var rows = []
      var open = 0
      for (j = 0; j < tasks.length; j += 1) {
        var task = tasks[j]
        var listTitle = titleOf[task.listId] || ''
        if (listTitle && !titleSeen[listTitle]) {
          titleSeen[listTitle] = true
          titles.push(listTitle)
          titleOpen[listTitle] = 0
        }
        if (listTitle && !task.done) titleOpen[listTitle] = (titleOpen[listTitle] || 0) + 1
        if (listFilter && listTitle !== listFilter) continue
        if (hideDone && task.done) continue
        if (!task.done) open += 1
        rows.push({ note: note, task: task })
      }
      if (!rows.length) continue
      if (query && String(note.text || '').toLowerCase().indexOf(query) < 0) {
        var matched = rows.filter(function (row) {
          return String(row.task.text || '').toLowerCase().indexOf(query) >= 0
        })
        rows = matched
        if (!rows.length) continue
      }
      openCount += open
      groups.push({ note: note, rows: rows, open: open })
    }

    groups.sort(function (a, b) {
      var rankA = DSN.PRIORITY_RANK[a.note.priority] || 0
      var rankB = DSN.PRIORITY_RANK[b.note.priority] || 0
      if (rankA !== rankB) return rankB - rankA
      return (b.note.updatedAt || 0) - (a.note.updatedAt || 0)
    })

    /* One chip per checklist name across every note: the same "发布前" list in
     * two notes is one type, so the view can show a single kind of to-do. */
    var chips = titles.length > 1 || listFilter
      ? h('div', { className: 'dsn-taskschips', role: 'tablist', 'aria-label': t('list.all') },
        h('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': listFilter ? 'false' : 'true',
          className: 'dsn-taskschip' + (listFilter ? '' : ' is-on'),
          'data-dsn-nodrag': '1',
          onClick: function () { setListFilter('') },
        }, t('list.all')),
        titles.map(function (title) {
          var active = listFilter === title
          return h('button', {
            key: title,
            type: 'button',
            role: 'tab',
            'aria-selected': active ? 'true' : 'false',
            className: 'dsn-taskschip' + (active ? ' is-on' : ''),
            'data-dsn-nodrag': '1',
            onClick: function () { setListFilter(active ? '' : title) },
          }, title, h('span', { className: 'dsn-taskschip-count' }, String(titleOpen[title] || 0)))
        }))
      : null

    if (!groups.length) {
      return h('div', { className: 'dsn-tasksview' },
        chips,
        h('div', { className: 'dsn-empty' },
          h('span', { className: 'dsn-empty-icon', 'aria-hidden': 'true' },
            h(DSN.Icon, { name: 'check', size: 20 })),
          h('p', { className: 'dsn-empty-text' }, t(listFilter ? 'tasks.emptyList' : 'tasks.empty', { name: listFilter })),
          h('p', { className: 'dsn-empty-hint' }, t('tasks.emptyHint'))),
        h(DSN.TaskAdder, { store: store, t: t, create: true }))
    }

    return h('div', { className: 'dsn-tasksview', 'data-open-tasks': String(openCount) },
      h('div', { className: 'dsn-tasks-summary' },
        h(DSN.Icon, { name: 'check', size: 12 }),
        h('span', null, t('tasks.summary', { open: openCount, notes: groups.length }))),
      chips,
      groups.map(function (group) {
        var note = group.note
        var title = note.title || DSN.headline(note.text || '', 48) || t('detail.title')
        return h('div', { key: note.id, className: 'dsn-tasksgroup' },
          h('button', {
            type: 'button',
            className: 'dsn-tasksgroup-title',
            title: t('detail.open'),
            onClick: function () { store.actions.setDetail(note.id) },
          },
            h(DSN.PriorityPill, { t: t, priority: note.priority }),
            h('span', { className: 'dsn-tasksgroup-label' }, title),
            h('span', { className: 'dsn-tasksgroup-count' }, t('tasks.openTasks', { n: group.open }))),
          h(DSN.TaskList, {
            store: store,
            t: t,
            note: note,
            mode: 'view',
            hideDone: hideDone,
            query: query,
            listFilter: listFilter,
          }))
      }))
  }

  /* ------------------------------------------------------------------ *
   * styles
   * ------------------------------------------------------------------ */

  DSN.addCss('extra', [
    /* priority pill */
    '.dsn-prio { display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto;',
    '  height: 18px; padding: 0 7px; border-radius: 999px; border: none;',
    '  background: transparent; color: var(--dsw-alias-label-secondary, #6b7280);',
    '  font-family: inherit; font-size: 11px; font-weight: 500; line-height: 18px; white-space: nowrap; }',
    '.dsn-prio--urgent { color: var(--dsw-alias-label-error, #d9534f); background: color-mix(in srgb, var(--dsw-alias-label-error, #d9534f) 13%, transparent); }',
    '.dsn-prio--high { color: var(--dsw-alias-state-business-primary, #4176e6); background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 13%, transparent); }',
    '.dsn-prio--normal { background: color-mix(in srgb, var(--dsw-alias-label-secondary, #6b7280) 10%, transparent); }',
    '.dsn-prio--low { color: var(--dsw-alias-label-tertiary, #adb2b8); background: color-mix(in srgb, var(--dsw-alias-label-tertiary, #adb2b8) 8%, transparent); }',
    '.dsn-prio-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: 0 0 auto; }',
    '.dsn-prio-text { max-width: 44px; overflow: hidden; text-overflow: ellipsis; }',
    '.dsn-prio--pick { padding: 0 5px 0 7px; gap: 4px; cursor: pointer; transition: background-color 0.14s ease; }',
    '.dsn-prio--pick:hover { background: color-mix(in srgb, currentColor 18%, transparent); }',
    '.dsn-prio--pick:focus-visible { outline: 2px solid var(--dsw-alias-interactive-bg-hover-accent, #b9c6f5); outline-offset: -1px; }',
    '.dsn-prio--pick .dsn-select-text { max-width: 44px; overflow: hidden; text-overflow: ellipsis; }',
    /* select trigger + popover menu */
    '.dsn-select-wrap { display: inline-flex; align-items: center; flex: 0 0 auto; }',
    '.dsn-select { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 5px 0 7px;',
    '  border: 1px solid transparent; border-radius: 7px; background: transparent;',
    '  color: var(--dsw-alias-label-secondary, #6b7280); font-family: inherit; font-size: 11.5px;',
    '  font-weight: 500; line-height: 1; cursor: pointer; transition: background-color 0.14s ease, color 0.14s ease; }',
    '.dsn-select:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.06)); color: var(--dsw-alias-label-primary, #0f1115); }',
    '.dsn-select.is-open { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.06)); color: var(--dsw-alias-label-primary, #0f1115); }',
    '.dsn-select:focus-visible { outline: 2px solid var(--dsw-alias-interactive-bg-hover-accent, #b9c6f5); outline-offset: -1px; }',
    '.dsn-select-text { max-width: 76px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '.dsn-select-chevron { display: inline-flex; align-items: center; opacity: 0.55; transition: transform 0.14s ease; }',
    '.dsn-select.is-open .dsn-select-chevron { transform: rotate(180deg); opacity: 0.8; }',
    '.dsn-menu { position: fixed; z-index: 2147483005; display: block; padding: 4px; margin: 0;',
    '  min-width: 132px; max-width: 240px; box-sizing: border-box; border-radius: 10px;',
    '  background: var(--dsw-alias-bg-layer-1, #ffffff); border: 1px solid var(--dsw-alias-border-l2, rgba(11,12,15,0.12));',
    '  box-shadow: 0 10px 28px color-mix(in srgb, #000 18%, transparent), 0 1px 2px color-mix(in srgb, #000 10%, transparent); }',
    '.dsn-menu-item { display: flex; align-items: center; gap: 7px; width: 100%; box-sizing: border-box;',
    '  height: 28px; padding: 0 8px; border: 0; border-radius: 7px; background: transparent;',
    '  color: var(--dsw-alias-label-primary, #0f1115); font-family: inherit; font-size: 12px;',
    '  font-weight: 500; line-height: 1; text-align: left; cursor: pointer; }',
    '.dsn-menu-item:hover, .dsn-menu-item.is-active { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.06)); }',
    '.dsn-menu-item.is-selected { font-weight: 600; }',
    '.dsn-menu-dot { width: 7px; height: 7px; border-radius: 50%; flex: 0 0 auto; }',
    '.dsn-menu-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '.dsn-menu-check { flex: 0 0 auto; display: inline-flex; align-items: center;',
    '  color: var(--dsw-alias-state-business-primary, #4176e6); }',
    /* checklist */
    '.dsn-tasks { display: flex; flex-direction: column; gap: 2px; padding: 6px 0 0; }',
    '.dsn-tasks--sheet { padding-top: 10px; border-top: 1px solid var(--dsw-alias-border-l2, rgba(11,12,15,0.08)); margin-top: 10px; }',
    '.dsn-tasks-head { display: flex; align-items: center; gap: 6px; padding: 0 2px 4px; }',
    '.dsn-tasks-title { flex: 0 0 auto; font-size: 11px; font-weight: 600; color: var(--dsw-alias-label-secondary, #6b7280); letter-spacing: 0.02em; }',
    '.dsn-tasks-progress { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #adb2b8); flex: 0 0 auto; }',
    '.dsn-tasks-bar { flex: 1 1 auto; height: 3px; border-radius: 2px; background: color-mix(in srgb, var(--dsw-alias-label-primary, #0f1115) 10%, transparent); overflow: hidden; }',
    '.dsn-tasks-bar-fill { display: block; height: 100%; border-radius: 2px; background: var(--dsw-alias-state-business-primary, #4176e6); transition: width 160ms ease; }',
    '.dsn-tasks-clear { border: 0; background: transparent; color: var(--dsw-alias-label-tertiary, #adb2b8);',
    '  font-size: 10.5px; cursor: pointer; padding: 2px 4px; border-radius: 4px; }',
    '.dsn-tasks-clear:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.06)); color: var(--dsw-alias-label-secondary, #6b7280); }',
    '.dsn-task { display: flex; align-items: center; gap: 6px; padding: 2px 2px; border-radius: 5px; touch-action: none; }',
    '.dsn-task:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.04)); }',
    '.dsn-task-check { width: 13px; height: 13px; margin: 2px 0 0; flex: 0 0 auto; accent-color: var(--dsw-alias-state-business-primary, #4176e6); cursor: pointer; }',
    '.dsn-task-text { flex: 1 1 auto; font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-primary, #0f1115);',
    '  word-break: break-word; min-width: 0; }',
    '.dsn-task.is-done .dsn-task-text { color: var(--dsw-alias-label-tertiary, #adb2b8); text-decoration: line-through; }',
    '.dsn-task-remove { flex: 0 0 auto; width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center;',
    '  border: 0; background: transparent; color: var(--dsw-alias-label-tertiary, #adb2b8); opacity: 0; cursor: pointer;',
    '  border-radius: 4px; padding: 0; }',
    '.dsn-task:hover .dsn-task-remove, .dsn-task-remove:focus-visible { opacity: 1; }',
    '.dsn-task-add { display: flex; align-items: center; gap: 6px; padding: 3px 2px 0; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-task-input { flex: 1 1 auto; border: 0; background: transparent; outline: none; font-size: 12px;',
    '  color: var(--dsw-alias-label-primary, #0f1115); padding: 3px 0; min-width: 0; }',
    '.dsn-task-input::placeholder { color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    /* named checklists: one group per list, each with its own add field */
    '.dsn-checklist { display: flex; flex-direction: column; gap: 1px; padding: 2px 0 0; }',
    '.dsn-checklist + .dsn-checklist { margin-top: 6px; padding-top: 6px; border-top: 1px dashed var(--dsw-alias-border-l2, rgba(11,12,15,0.08)); }',
    '.dsn-checklist-head { display: flex; align-items: center; gap: 6px; padding: 0 2px 2px; }',
    '.dsn-checklist-title { flex: 1 1 auto; min-width: 0; border: 0; background: transparent; outline: none;',
    '  font-family: inherit; font-size: 11px; font-weight: 600; letter-spacing: 0.02em; padding: 1px 0;',
    '  color: var(--dsw-alias-label-secondary, #6b7280); border-bottom: 1px dashed transparent; }',
    '.dsn-checklist-title:hover { border-bottom-color: var(--dsw-alias-border-l2, rgba(11,12,15,0.12)); }',
    '.dsn-checklist-title:focus { color: var(--dsw-alias-label-primary, #0f1115); border-bottom-color: var(--dsw-alias-state-business-primary, #4176e6); }',
    '.dsn-checklist-title::placeholder { color: var(--dsw-alias-label-tertiary, #adb2b8); font-weight: 500; }',
    '.dsn-checklist-label { flex: 1 1 auto; min-width: 0; font-size: 11px; font-weight: 600; letter-spacing: 0.02em;',
    '  color: var(--dsw-alias-label-secondary, #6b7280); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '.dsn-checklist-remove { flex: 0 0 auto; width: 16px; height: 16px; display: inline-flex; align-items: center;',
    '  justify-content: center; border: 0; background: transparent; border-radius: 4px; padding: 0; cursor: pointer;',
    '  color: var(--dsw-alias-label-tertiary, #adb2b8); opacity: 0; }',
    '.dsn-checklist:hover .dsn-checklist-remove, .dsn-checklist-remove:focus-visible { opacity: 1; }',
    '.dsn-checklist-new { display: inline-flex; align-items: center; gap: 5px; margin: 6px 0 0; padding: 4px 8px;',
    '  border: 1px dashed var(--dsw-alias-border-l2, rgba(11,12,15,0.14)); border-radius: 7px; background: transparent;',
    '  color: var(--dsw-alias-label-tertiary, #adb2b8); font-family: inherit; font-size: 11px; cursor: pointer; }',
    '.dsn-checklist-new:hover { color: var(--dsw-alias-label-secondary, #6b7280); background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.04)); }',
    '.dsn-task-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }',
    '.dsn-task-text { flex: 0 0 auto; font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-primary, #0f1115);',
    '  word-break: break-word; min-width: 0; }',
    '.dsn-task-time { flex: 0 0 auto; margin-left: auto; padding-left: 8px; text-align: right; white-space: nowrap;',
    '  font-size: 10px; line-height: 1.3; color: var(--dsw-alias-label-tertiary, #adb2b8); font-variant-numeric: tabular-nums; }',
    '.dsn-task.is-dragging { opacity: 0.45; }',
    '.dsn-task.is-dragging .dsn-task-time { opacity: 0.6; }',
    '.dsn-task.is-drop-before { box-shadow: inset 0 2px 0 var(--dsw-alias-state-business-primary, #4176e6); }',
    '.dsn-task.is-drop-after { box-shadow: inset 0 -2px 0 var(--dsw-alias-state-business-primary, #4176e6); }',
    'body.dsn-task-dragging, body.dsn-task-dragging * { cursor: grabbing !important; }',
    /* checklist chips: one kind of to-do at a time in the aggregated view */
    '.dsn-taskschips { display: flex; flex-wrap: wrap; gap: 5px; padding: 0 1px 2px; }',
    '.dsn-taskschip { display: inline-flex; align-items: center; gap: 5px; box-sizing: border-box; height: 22px;',
    '  padding: 0 8px; border: 1px solid var(--dsw-alias-border-l2, rgba(11,12,15,0.12)); border-radius: 999px;',
    '  background: transparent; color: var(--dsw-alias-label-secondary, #6b7280); font-family: inherit; font-size: 11px;',
    '  cursor: pointer; transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease; }',
    '.dsn-taskschip:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.04)); color: var(--dsw-alias-label-primary, #0f1115); }',
    '.dsn-taskschip.is-on { background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 12%, transparent);',
    '  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 42%, transparent);',
    '  color: var(--dsw-alias-state-business-primary, #4176e6); font-weight: 600; }',
    '.dsn-taskschip-count { font-size: 10px; opacity: 0.7; }',
    '.dsn-tasks--view .dsn-task-add { padding-top: 2px; }',
    '.dsn-tasks--view .dsn-checklist-title { font-size: 10.5px; }',
    '.dsn-tasks--view .dsn-checklist-new { display: none; }',
    '.dsn-tasks--view .dsn-checklist-remove { display: none; }',
    /* comments */
    '.dsn-comments { display: flex; flex-direction: column; gap: 6px; padding: 10px 0 0; margin-top: 10px;',
    '  border-top: 1px solid var(--dsw-alias-border-l2, rgba(11,12,15,0.08)); }',
    '.dsn-comments-head { display: flex; align-items: center; gap: 6px; }',
    '.dsn-comments-title { font-size: 11px; font-weight: 600; color: var(--dsw-alias-label-secondary, #6b7280); letter-spacing: 0.02em; }',
    '.dsn-comments-count { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-comments-empty { margin: 0; font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-comment-list { display: flex; flex-direction: column; gap: 8px; }',
    '.dsn-comment { display: flex; gap: 7px; align-items: flex-start; }',
    '.dsn-comment-main { flex: 1 1 auto; min-width: 0; }',
    '.dsn-comment-head { display: flex; align-items: center; gap: 5px; }',
    '.dsn-comment-name { font-size: 11.5px; font-weight: 600; color: var(--dsw-alias-label-primary, #0f1115); }',
    '.dsn-comment-dot { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-comment-age { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-comment-remove { margin-left: auto; width: 16px; height: 16px; border: 0; background: transparent;',
    '  color: var(--dsw-alias-label-tertiary, #adb2b8); opacity: 0; cursor: pointer; border-radius: 4px; padding: 0;',
    '  display: inline-flex; align-items: center; justify-content: center; }',
    '.dsn-comment:hover .dsn-comment-remove { opacity: 1; }',
    '.dsn-comment-body { font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-primary, #0f1115); word-break: break-word; }',
    '.dsn-comment-body .dsn-content { font-size: 12px; line-height: 1.6; }',
    '.dsn-comment-form { display: flex; flex-direction: column; gap: 4px; padding-top: 2px; }',
    '.dsn-comment-input { width: 100%; box-sizing: border-box; resize: vertical; min-height: 44px; max-height: 140px;',
    '  border: 1px solid var(--dsw-alias-border-l2, rgba(11,12,15,0.12)); border-radius: 8px; padding: 6px 8px;',
    '  font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-primary, #0f1115);',
    '  background: var(--dsw-alias-bg-layer-1, #fff); outline: none; font-family: inherit; }',
    '.dsn-comment-input:focus { border-color: var(--dsw-alias-border-l4, rgba(15,17,21,0.3)); }',
    '.dsn-comment-input::placeholder { color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-comment-formbar { display: flex; align-items: center; gap: 6px; }',
    '.dsn-comment-hint { flex: 1 1 auto; font-size: 10px; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    /* compact thread (detached windows) */
    '.dsn-comments--compact { gap: 4px; padding-top: 8px; margin-top: 8px; }',
    '.dsn-comments--compact .dsn-comments-title { font-size: 10.5px; }',
    '.dsn-comments--compact .dsn-comments-count { font-size: 10px; }',
    '.dsn-comments--compact .dsn-comment { gap: 6px; }',
    '.dsn-comments--compact .dsn-comment-name { font-size: 11px; }',
    '.dsn-comments--compact .dsn-comment-age { font-size: 10px; }',
    '.dsn-comments--compact .dsn-comment-body,',
    '.dsn-comments--compact .dsn-comment-body .dsn-content { font-size: 11.5px; line-height: 1.5; }',
    '.dsn-comments--compact .dsn-comment-input { min-height: 32px; padding: 5px 7px; font-size: 11.5px; }',
    '.dsn-comments--compact .dsn-comment-formbar { gap: 4px; }',
    '.dsn-comments--compact .dsn-comment-hint { font-size: 9.5px; }',
    '.dsn-comments--compact .dsn-btn-tiny { height: 22px; padding: 0 8px; font-size: 11px; }',
    /* detail sheet */
    '.dsn-sheet { position: absolute; inset: 0; z-index: 6; display: flex; align-items: flex-start; justify-content: center;',
    '  padding: 8px; background: var(--dsw-alias-bg-mask-1, rgba(15,17,21,0.3)); }',
    '.dsn-sheet-card { flex: 0 1 auto; display: flex; flex-direction: column; min-height: 0; max-height: 100%;',
    '  border-radius: 12px; border: 1px solid var(--dsw-alias-border-l2, rgba(11,12,15,0.1));',
    '  background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: var(--dsw-elevation-panel, 0 12px 32px rgba(0,0,0,0.18));',
    '  overflow: hidden; outline: none; }',
    '.dsn-sheet-card:focus, .dsn-sheet-card:focus-visible { outline: none; }',
    '.dsn-sheet-head { display: flex; align-items: center; gap: 8px; padding: 9px 10px 7px; }',
    '.dsn-sheet-title { flex: 1 1 auto; min-width: 0; font-size: 13px; font-weight: 600;',
    '  color: var(--dsw-alias-label-primary, #0f1115); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '.dsn-sheet-close { flex: 0 0 auto; width: 22px; height: 22px; border: 0; background: transparent; padding: 0;',
    '  border-radius: 6px; color: var(--dsw-alias-label-secondary, #6b7280); cursor: pointer;',
    '  display: inline-flex; align-items: center; justify-content: center; }',
    '.dsn-sheet-close:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.06)); }',
    '.dsn-sheet-meta { display: flex; align-items: center; gap: 6px; padding: 0 10px 8px; flex-wrap: wrap; }',
    '.dsn-sheet-body { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 0 10px 12px; }',
    '.dsn-sheet-content { font-size: 12.5px; }',
    /* aggregated to-do view */
    '.dsn-tasksview { display: flex; flex-direction: column; gap: 10px; padding: 2px 0 6px; }',
    '.dsn-tasks-summary { display: flex; align-items: center; gap: 5px; padding: 0 2px;',
    '  font-size: 11px; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-tasksgroup { display: flex; flex-direction: column; gap: 1px; }',
    '.dsn-tasksgroup-title { display: flex; align-items: center; gap: 6px; width: 100%; box-sizing: border-box;',
    '  border: 0; background: transparent; padding: 3px 2px; border-radius: 6px; cursor: pointer; text-align: left; }',
    '.dsn-tasksgroup-title:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.04)); }',
    '.dsn-tasksgroup-label { flex: 1 1 auto; min-width: 0; font-size: 11.5px; font-weight: 600;',
    '  color: var(--dsw-alias-label-secondary, #6b7280); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '.dsn-tasksgroup-count { flex: 0 0 auto; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-tasksgroup .dsn-task { padding-left: 2px; }',
    '.dsn-tasksview .dsn-task-add { height: 30px; box-sizing: border-box; padding: 0 8px; border-radius: 8px;',
    '  border: 0.5px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.12));',
    '  background: color-mix(in srgb, var(--dsw-alias-label-primary, #0f1115) 2%, transparent); }',
    '.dsn-tasksview .dsn-task-add:focus-within { border-color: var(--dsw-alias-state-business-primary, #4176e6);',
    '  background: var(--dsw-alias-bg-layer-1, #ffffff); }',
    '.dsn-tasks-empty-add { padding: 0 4px; }',
    '.dsn-task-add--create { width: 100%; max-width: 320px; box-sizing: border-box; margin: 2px auto 0; padding: 0 8px; }',
    '.dsn-task-add--create .dsn-task-input { font-size: 12px; }',
    '.dsn-empty-hint { margin: 2px 0 0; font-size: 11px; line-height: 1.5; text-align: center;',
    '  color: var(--dsw-alias-label-tertiary, #adb2b8); max-width: 260px; }',
    /* card meta chips */
    '.dsn-note-meta { display: flex; align-items: center; gap: 5px; padding: 2px 0 0; flex-wrap: wrap; }',
    '.dsn-chip--btn { border: 0; cursor: pointer; background: color-mix(in srgb, var(--dsw-alias-label-primary, #0f1115) 6%, transparent);',
    '  color: var(--dsw-alias-label-secondary, #6b7280); font: inherit; }',
    '.dsn-chip--btn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.08)); color: var(--dsw-alias-label-primary, #0f1115); }',
    '.dsn-chip--warn { color: var(--dsw-alias-state-business-primary, #4176e6);',
    '  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 12%, transparent); }',
    '.dsn-chip--warn:hover { background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4176e6) 20%, transparent); color: var(--dsw-alias-state-business-primary, #4176e6); }',
    /* filters row */
    '.dsn-filters { display: flex; align-items: center; gap: 2px; padding: 0 12px 8px; flex-wrap: wrap; }',
    '.dsn-filter-group { display: inline-flex; align-items: center; gap: 1px; height: 22px;',
    '  padding: 0; border-radius: 999px; background: transparent; }',
    '.dsn-filter-label { padding-left: 6px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #adb2b8); }',
    '.dsn-filter-toggle { height: 22px; padding: 0 9px; margin-left: 4px; border-radius: 999px; border: 0; cursor: pointer;',
    '  background: color-mix(in srgb, var(--dsw-alias-label-primary, #0f1115) 5%, transparent);',
    '  color: var(--dsw-alias-label-secondary, #6b7280); font: inherit; font-size: 11px;',
    '  transition: background-color 0.14s ease, color 0.14s ease; }',
    '.dsn-filter-toggle.is-on { background: var(--dsw-alias-label-primary, #0f1115); color: var(--dsw-alias-label-primary-inverted, #fff); }',
    '.dsn-filter-toggle:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(15,17,21,0.08)); }',
    '.dsn-filter-toggle:focus-visible { outline: 2px solid var(--dsw-alias-interactive-bg-hover-accent, #b9c6f5); outline-offset: -1px; }',
  ].join('\n'))
})()