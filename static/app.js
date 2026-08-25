/* Miniature task board. No framework, no build step, no virtual DOM.
 * This is genuinely how the real SkyTerra SPA is written. */

(function () {
  'use strict';

  var state = {
    areaId: null,
    tag: '',
    tasks: [],
    count: 0
  };

  // DOM rows already built, keyed by task id. An unchanged task's <select>
  // is never destroyed, which is what lets an open dropdown survive a poll.
  var rows = {};

  function el(id) { return document.getElementById(id); }

  function loadAreas() {
    return fetch('/api/areas')
      .then(function (r) { return r.json(); })
      .then(function (body) {
        var select = el('area-select');
        select.innerHTML = '';
        body.areas.filter(function (a) { return !a.archived; })
          .forEach(function (a) {
            var option = document.createElement('option');
            option.value = a.id;
            option.textContent = a.name;
            select.appendChild(option);
          });
        if (!state.areaId && body.areas.length) {
          state.areaId = Number(select.value);
        }
      });
  }

  function loadTasks() {
    if (!state.areaId) { return Promise.resolve(); }
    var url = '/api/tasks?area=' + encodeURIComponent(state.areaId);
    if (state.tag) { url += '&tag=' + encodeURIComponent(state.tag); }
    return fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (body) {
        state.tasks = body.tasks || [];
        state.count = body.count || 0;
        renderTasks();
      });
  }

  function buildRow(task) {
    var row = document.createElement('div');
    row.className = 'task';

    var title = document.createElement('span');
    title.className = 'task-title';
    row.appendChild(title);

    var status = document.createElement('select');
    status.className = 'task-status';
    ['open', 'in_progress', 'done'].forEach(function (value) {
      var option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      status.appendChild(option);
    });
    row.appendChild(status);

    return { row: row, title: title, status: status };
  }

  function renderTasks() {
    var list = el('task-list');
    var seen = {};

    state.tasks.forEach(function (task) {
      var entry = rows[task.id];
      if (!entry) {
        entry = rows[task.id] = buildRow(task);
        list.appendChild(entry.row);
      }

      // Touch a field only when its value actually changed. A task with
      // nothing new this poll keeps the exact DOM node it already had,
      // including its <select>, open or not.
      if (entry.title.textContent !== task.title) {
        entry.title.textContent = task.title;
      }
      if (entry.status.value !== task.status) {
        entry.status.value = task.status;
      }

      seen[task.id] = true;
    });

    Object.keys(rows).forEach(function (id) {
      if (!seen[id]) {
        list.removeChild(rows[id].row);
        delete rows[id];
      }
    });

    el('task-count').textContent = state.count + ' matching';
  }

  function addTask() {
    var input = el('new-title');
    var title = (input.value || '').trim();
    if (!title) { return; }

    fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title,
        areaId: state.areaId
      })
    })
      .then(function (r) { return r.json(); })
      .then(function () {
        input.value = '';
        loadTasks();
      });
  }

  function wire() {
    el('area-select').addEventListener('change', function (event) {
      state.areaId = Number(event.target.value);
      loadTasks();
    });
    el('tag-filter').addEventListener('input', function (event) {
      state.tag = event.target.value.trim();
      loadTasks();
    });
    el('add-task').addEventListener('click', addTask);
  }

  loadAreas().then(function () {
    wire();
    loadTasks();
    // Poll, so the board stays current while somebody else is working on it.
    setInterval(loadTasks, 1000);
  });
})();
