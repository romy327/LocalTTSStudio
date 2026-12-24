let activePicker;
let nextPickerId = 0;

document.addEventListener('pointerdown', (event) => {
  if (activePicker && !activePicker.root.contains(event.target)) activePicker.close();
});

export function createSelectPicker(select, button, list, label) {
  const root = button.parentElement;

  function close(restoreFocus = false) {
    if (activePicker?.root === root) activePicker = undefined;
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus();
  }

  function createItem(option) {
    const item = document.createElement('button');
    item.type = 'button';
    item.tabIndex = -1;
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', String(option.selected));
    item.textContent = option.textContent;
    item.addEventListener('click', () => {
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      close(true);
    });
    return item;
  }

  function open() {
    if (select.disabled) return;
    const options = Array.from(select.options).filter((option) => !option.disabled && !option.parentElement.disabled);
    if (!options.length) return;
    const groups = new Map();
    const content = document.createDocumentFragment();
    for (const option of options) {
      const item = createItem(option);
      const group = option.parentElement;
      if (group.tagName !== 'OPTGROUP') {
        content.append(item);
        continue;
      }
      if (!groups.has(group)) {
        const container = document.createElement('div');
        container.setAttribute('role', 'group');
        container.setAttribute('aria-label', group.label);
        const heading = document.createElement('div');
        heading.className = 'voice-picker-group-label';
        heading.setAttribute('aria-hidden', 'true');
        heading.textContent = group.label;
        container.append(heading);
        content.append(container);
        groups.set(group, container);
      }
      groups.get(group).append(item);
    }
    list.replaceChildren(content);
    if (activePicker?.root !== root) activePicker?.close();
    activePicker = { root, close };
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    (list.querySelector('[aria-selected="true"]') || list.querySelector('[role="option"]')).focus();
  }

  button.addEventListener('click', () => list.hidden ? open() : close());
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    open();
  });
  list.addEventListener('keydown', (event) => {
    const items = Array.from(list.querySelectorAll('[role="option"]'));
    const index = items.indexOf(document.activeElement);
    let target;
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        close(true);
        return;
      case 'ArrowDown': target = items[Math.min(index + 1, items.length - 1)]; break;
      case 'ArrowUp': target = items[Math.max(index - 1, 0)]; break;
      case 'Home': target = items[0]; break;
      case 'End': target = items.at(-1); break;
      default:
        if (event.key.length === 1 && event.key !== ' ' && !event.altKey && !event.ctrlKey && !event.metaKey) {
          const prefix = event.key.toLowerCase();
          target = [...items.slice(index + 1), ...items.slice(0, index + 1)]
            .find((item) => item.textContent.toLowerCase().startsWith(prefix));
        }
    }
    if (target) {
      event.preventDefault();
      target.focus();
    }
  });
  root.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !root.contains(event.relatedTarget)) close();
  });
  const selection = button.querySelector('span');
  function sync() {
    selection.textContent = select.selectedOptions[0]?.textContent || 'Select an option';
    button.disabled = select.disabled;
    if (select.disabled) close();
    button.title = selection.textContent;
    if (label) button.setAttribute('aria-label', `${label}, ${selection.textContent}`);
  }
  select.addEventListener('input', sync);
  select.addEventListener('change', sync);
  sync();
  return sync;
}

export function enhanceSelect(select) {
  const labelElement = select.labels[0];
  const label = Array.from(labelElement?.childNodes ?? [])
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent).join(' ').trim() || 'Options';
  let root = select.parentElement;
  if (!root.classList.contains('select-wrap')) {
    root = document.createElement('span');
    root.className = 'select-wrap';
    select.before(root);
    root.append(select);
  }
  root.classList.add('voice-picker', 'generic-picker');
  const id = `studio-picker-${++nextPickerId}`;
  const button = document.createElement('button');
  button.id = id;
  button.type = 'button';
  button.className = 'voice-picker-trigger';
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', `${id}-options`);
  button.append(document.createElement('span'));
  const list = document.createElement('div');
  list.id = `${id}-options`;
  list.hidden = true;
  list.className = 'voice-picker-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', label);
  select.hidden = true;
  if (labelElement) labelElement.htmlFor = id;
  root.append(button, list);
  return createSelectPicker(select, button, list, label);
}
