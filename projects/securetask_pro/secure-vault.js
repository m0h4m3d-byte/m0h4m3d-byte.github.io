/* SecureTask Pro vault crypto. No deps. */
(function (global) {
  'use strict';

  const ITERATIONS = 600000;
  const SALT_BYTES = 16;
  const IV_BYTES = 12;
  const CHECK_TEXT = 'securetask-pro-check-v1';
  const STORE_KEY = 'secureTaskVault.v2';
  const LEGACY_KEY = 'secureTasks';

  function subtle() {
    if (!global.crypto || !global.crypto.subtle) {
      throw new Error('No Web Crypto here.');
    }
    return global.crypto.subtle;
  }

  function toB64(bytes) {
    const a = new Uint8Array(bytes);
    let s = '';
    for (let i = 0; i < a.length; i++) {
      s += String.fromCharCode(a[i]);
    }
    return btoa(s);
  }

  function fromB64(str) {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function random(n) {
    const a = new Uint8Array(n);
    return global.crypto.getRandomValues(a);
  }

  async function deriveKey(pass, salt, rounds) {
    const raw = new TextEncoder().encode(pass);
    const base = await subtle().importKey(
      'raw', raw, 'PBKDF2', false, ['deriveKey']);
    const algo = { name: 'AES-GCM', length: 256 };
    return subtle().deriveKey({
      name: 'PBKDF2',
      salt: salt,
      iterations: rounds,
      hash: 'SHA-256'
    }, base, algo, false, ['encrypt', 'decrypt']);
  }

  async function seal(key, text) {
    const iv = random(IV_BYTES);
    const ct = await subtle().encrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      new TextEncoder().encode(text));
    return { iv: toB64(iv), ct: toB64(ct) };
  }

  async function open(key, rec) {
    const pt = await subtle().decrypt(
      { name: 'AES-GCM', iv: fromB64(rec.iv) },
      key,
      fromB64(rec.ct));
    return new TextDecoder().decode(pt);
  }

  async function create(pass) {
    const salt = random(SALT_BYTES);
    const key = await deriveKey(
      pass, salt, ITERATIONS);
    const vault = {
      v: 2,
      kdf: {
        name: 'PBKDF2',
        hash: 'SHA-256',
        iterations: ITERATIONS,
        salt: toB64(salt)
      },
      check: await seal(key, CHECK_TEXT),
      tasks: []
    };
    return { vault: vault, key: key };
  }

  async function unlock(vault, pass) {
    const kdf = vault.kdf;
    const key = await deriveKey(
      pass, fromB64(kdf.salt), kdf.iterations);
    let probe = null;
    try {
      probe = await open(key, vault.check);
    } catch (e) {
      probe = null;
    }
    if (probe !== CHECK_TEXT) {
      throw new Error('WRONG_PASSPHRASE');
    }
    return key;
  }

  function read() {
    const store = global.localStorage;
    const raw = store.getItem(STORE_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function write(vault) {
    global.localStorage.setItem(
      STORE_KEY, JSON.stringify(vault));
  }

  function readLegacy() {
    const store = global.localStorage;
    const raw = store.getItem(LEGACY_KEY);
    if (!raw) {
      return [];
    }
    try {
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function dropLegacy() {
    global.localStorage.removeItem(LEGACY_KEY);
  }

  async function saveTasks(vault, key, tasks) {
    const sealed = [];
    for (const t of tasks) {
      const body = JSON.stringify({
        text: t.text,
        done: !!t.done,
        at: t.at
      });
      const rec = await seal(key, body);
      sealed.push({
        id: t.id, iv: rec.iv, ct: rec.ct
      });
    }
    vault.tasks = sealed;
    write(vault);
  }

  async function loadTasks(vault, key) {
    const out = [];
    for (const rec of vault.tasks) {
      try {
        const txt = await open(key, rec);
        const data = JSON.parse(txt);
        out.push({
          id: rec.id,
          text: data.text,
          done: !!data.done,
          at: data.at || ''
        });
      } catch (e) {
        /* unreadable records are skipped */
      }
    }
    return out;
  }

  global.SecureVault = {
    ITERATIONS: ITERATIONS,
    STORE_KEY: STORE_KEY,
    LEGACY_KEY: LEGACY_KEY,
    create: create,
    unlock: unlock,
    seal: seal,
    open: open,
    read: read,
    write: write,
    saveTasks: saveTasks,
    loadTasks: loadTasks,
    readLegacy: readLegacy,
    dropLegacy: dropLegacy
  };
})(globalThis.window || globalThis);
