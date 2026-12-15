(() => {
  'use strict';

  function inOrder(bank, ids) {
    const questions = new Map(bank.map(question => [question.id, question]));
    const uniqueIds = Array.isArray(ids) ? [...new Set(ids)] : [];
    return uniqueIds.map(id => questions.get(id)).filter(Boolean);
  }

  function open(container, bank, savedOrder, onApply, onCancel) {
    let selected = inOrder(bank, savedOrder).map(question => question.id);
    container.innerHTML = `
      <div class="section-head">
        <h1 tabindex="-1">Choose interview questions</h1>
        <p class="muted">The panel asks the questions in the order you set.</p>
      </div>
      <div class="bank-tools">
        <article class="card">
          <h2>Available questions</h2>
          <label class="field">Search questions<input data-search type="search" placeholder="Try Class practice"></label>
          <button type="button" data-add>Select all shown</button>
          <div data-options class="stack" style="max-height:25rem;overflow:auto;margin-top:12px"></div>
        </article>
        <article class="card">
          <div class="row spread"><h2>Interview order</h2><button type="button" data-clear>Clear selection</button></div>
          <p data-count class="muted" role="status"></p>
          <ol data-order class="stack" style="padding-left:1.5rem"></ol>
          <div class="row">
            <button type="button" data-cancel>Cancel</button>
            <button type="button" class="primary" data-apply>Use these questions</button>
          </div>
        </article>
      </div>`;

    const document = container.ownerDocument;
    const find = selector => container.querySelector(selector);
    const search = find('[data-search]');
    const options = find('[data-options]');
    const list = find('[data-order]');
    const add = find('[data-add]');
    const clear = find('[data-clear]');
    const apply = find('[data-apply]');
    const available = () => {
      const term = search.value.trim().toLowerCase();
      return bank.filter(q => `${q.category} ${q.text} ${q.id}`.toLowerCase().includes(term));
    };
    const button = (label, title, action) => {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = label;
      control.setAttribute('aria-label', title);
      control.addEventListener('click', action);
      return control;
    };

    function renderOrder() {
      list.replaceChildren();
      const questions = inOrder(bank, selected);
      questions.forEach((q, index) => {
        const item = document.createElement('li');
        const text = document.createElement('p');
        text.textContent = q.text;
        const actions = document.createElement('div');
        actions.className = 'row';
        const move = offset => {
          const next = index + offset;
          [selected[index], selected[next]] = [selected[next], selected[index]];
          renderOrder();
          list.children[next].querySelector('button:not(:disabled)')?.focus();
        };
        const earlier = button('↑', 'Move question ' + (index + 1) + ' earlier', () => move(-1));
        const later = button('↓', 'Move question ' + (index + 1) + ' later', () => move(1));
        earlier.disabled = index === 0;
        later.disabled = index === questions.length - 1;
        actions.append(earlier, later, button('Remove', 'Remove question ' + (index + 1), () => {
          selected = selected.filter(id => id !== q.id);
          renderOrder();
          list.children[Math.min(index, list.children.length - 1)]?.querySelector('button:not(:disabled)')?.focus();
        }));
        item.append(text, actions);
        list.append(item);
      });
      for (const checkbox of options.querySelectorAll('input')) checkbox.checked = selected.includes(checkbox.value);
      add.disabled = !available().some(q => !selected.includes(q.id));
      clear.disabled = apply.disabled = !questions.length;
      find('[data-count]').textContent = questions.length
        ? questions.length + (questions.length === 1 ? ' question selected' : ' questions selected')
        : 'Select at least one question.';
    }

    function renderOptions() {
      options.replaceChildren();
      for (const q of available()) {
        const row = document.createElement('label');
        row.className = 'check';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = q.id;
        checkbox.addEventListener('change', () => {
          selected = checkbox.checked ? [...selected, q.id] : selected.filter(id => id !== q.id);
          renderOrder();
        });
        row.append(checkbox, document.createTextNode(`${q.category} · ${q.text}`));
        options.append(row);
      }
      if (!options.children.length) options.textContent = 'No matching questions.';
      renderOrder();
    }

    search.addEventListener('input', renderOptions);
    add.addEventListener('click', () => {
      selected = [...new Set([...selected, ...available().map(q => q.id)])];
      renderOrder();
    });
    clear.addEventListener('click', () => {
      selected = [];
      renderOrder();
    });
    find('[data-cancel]').addEventListener('click', onCancel);
    apply.addEventListener('click', () => onApply([...selected]));
    renderOptions();
    find('h1').focus();
  }

  async function embed(copy) {
    const script = copy.querySelector('#interviewQuestionPicker[src]');
    if (!script) return;
    const response = await fetch(script.getAttribute('src'), { credentials: 'omit' });
    if (!response.ok) throw Error('Could not include the question picker in the HTML export.');
    script.removeAttribute('src');
    script.textContent = await response.text();
  }

  window.MayneInterviewQuestionPicker = { inOrder, open, embed };
})();
