function main() {
  const V = window.SecureVault;
  const $ = (id) => document.getElementById(id);
  const form = $('vault-form');
  const passEl = $('passphrase');
  const confEl = $('passphrase-confirm');
  const noteEl = $('vault-note');
  const statusEl = $('vault-status');
  const submitBtn = $('unlock-btn');
  const lockBtn = $('lock-btn');
  const input = $('new-task');
  const addBtn = $('add-task-btn');
  const list = $('task-list');

  let vault = null;
  let key = null;
  let tasks = [];

  const say = (msg, bad) => {
    statusEl.textContent = msg;
    statusEl.className = bad
      ? 'vault-status bad' : 'vault-status';
  };

  const uid = () => {
    if (crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 't' + Date.now() +
      Math.random().toString(16).slice(2);
  };

  const setOpen = (on) => {
    input.disabled = !on;
    addBtn.disabled = !on;
    input.placeholder = on
      ? 'Add a new secure task...'
      : 'Unlock the vault to add tasks';
    form.hidden = on;
    lockBtn.hidden = !on;
  };

  const row = (task) => {
    const li = document.createElement('li');
    li.className = 'task-item';
    if (task.done) {
      li.classList.add('completed');
    }
    const span = document.createElement('span');
    span.textContent = task.text;
    const box = document.createElement('div');
    box.className = 'task-actions';
    const done = document.createElement('button');
    done.className = 'complete-btn';
    done.textContent = task.done
      ? 'Completed' : 'Complete';
    done.addEventListener('click', () => {
      task.done = !task.done;
      persist();
    });
    const del = document.createElement('button');
    del.className = 'delete-btn';
    del.textContent = 'Delete';
    del.addEventListener('click', () => {
      tasks = tasks.filter((t) => t !== task);
      persist();
    });
    box.appendChild(done);
    box.appendChild(del);
    li.appendChild(span);
    li.appendChild(box);
    return li;
  };

  const render = () => {
    list.textContent = '';
    tasks.forEach((t) => list.appendChild(row(t)));
  };

  const persist = async () => {
    try {
      await V.saveTasks(vault, key, tasks);
      render();
    } catch (e) {
      say('Could not save: ' + e.message, true);
    }
  };

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const pass = passEl.value;
    if (!vault) {
      if (pass.length < 12) {
        say('Use at least 12 characters.', true);
        return;
      }
      if (pass !== confEl.value) {
        say('The two passphrases differ.', true);
        return;
      }
    }
    submitBtn.disabled = true;
    say('Working...');
    try {
      if (!vault) {
        const made = await V.create(pass);
        vault = made.vault;
        key = made.key;
        tasks = V.readLegacy().map((t) => ({
          id: uid(),
          text: String(t.text || '').trim(),
          done: !!t.completed,
          at: new Date().toISOString()
        })).filter((t) => t.text);
        await V.saveTasks(vault, key, tasks);
        V.dropLegacy();
        const n = tasks.length;
        const word = n === 1 ? ' task' : ' tasks';
        say('Vault created. ' + n + word +
          ' encrypted.');
      } else {
        key = await V.unlock(vault, pass);
        tasks = await V.loadTasks(vault, key);
        say('Vault unlocked.');
      }
      passEl.value = '';
      confEl.value = '';
      noteEl.textContent =
        'Vault is open in this tab. ' +
        'Locking clears the key from memory.';
      setOpen(true);
      render();
    } catch (e) {
      key = null;
      const msg = e.message === 'WRONG_PASSPHRASE'
        ? 'Wrong passphrase.'
        : 'Could not open the vault: ' + e.message;
      say(msg, true);
    }
    submitBtn.disabled = false;
  });

  const add = async () => {
    const text = input.value.trim();
    if (!text || !key) {
      return;
    }
    tasks.push({
      id: uid(),
      text: text,
      done: false,
      at: new Date().toISOString()
    });
    input.value = '';
    await persist();
  };

  addBtn.addEventListener('click', add);

  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      add();
    }
  });

  lockBtn.addEventListener('click', () => {
    key = null;
    tasks = [];
    render();
    setOpen(false);
    say('Locked. Tasks stay encrypted on device.');
    passEl.focus();
  });

  const boot = () => {
    if (!V) {
      say('secure-vault.js did not load.', true);
      return;
    }
    if (!window.crypto || !window.crypto.subtle) {
      say('This browser has no Web Crypto.', true);
      return;
    }
    vault = V.read();
    setOpen(false);
    if (vault) {
      noteEl.textContent =
        'This browser holds an encrypted vault. ' +
        'Enter the passphrase to open it.';
      confEl.hidden = true;
      submitBtn.textContent = 'Unlock';
    } else {
      noteEl.textContent =
        'No vault yet. Choose a passphrase of 12 ' +
        'characters or more. No recovery exists, ' +
        'so save it in a password manager first.';
      confEl.hidden = false;
      submitBtn.textContent = 'Create vault';
    }
    render();
  };

  boot();
}

document.addEventListener('DOMContentLoaded', main);
