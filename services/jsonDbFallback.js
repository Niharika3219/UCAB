/**
 * jsonDbFallback.js
 * ------------------
 * A tiny file-backed datastore that mimics just enough of a Mongo-style
 * collection API (find, findOne, findById, create, updateById, deleteById)
 * so controllers can run identically whether MongoDB is available or not.
 * Data is persisted as JSON under /data so it survives restarts.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function filePath(collection) {
  return path.join(DATA_DIR, `${collection}.json`);
}

function readCollection(collection) {
  const fp = filePath(collection);
  if (!fs.existsSync(fp)) return [];
  try {
    const raw = fs.readFileSync(fp, 'utf-8');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeCollection(collection, data) {
  fs.writeFileSync(filePath(collection), JSON.stringify(data, null, 2));
}

function genId() {
  return crypto.randomBytes(12).toString('hex');
}

const jsonDb = {
  find(collection, predicate = () => true) {
    return readCollection(collection).filter(predicate);
  },
  findOne(collection, predicate) {
    return readCollection(collection).find(predicate) || null;
  },
  findById(collection, id) {
    return readCollection(collection).find((doc) => doc._id === id) || null;
  },
  create(collection, doc) {
    const items = readCollection(collection);
    const newDoc = { _id: genId(), createdAt: new Date().toISOString(), ...doc };
    items.push(newDoc);
    writeCollection(collection, items);
    return newDoc;
  },
  updateById(collection, id, updates) {
    const items = readCollection(collection);
    const idx = items.findIndex((doc) => doc._id === id);
    if (idx === -1) return null;
    items[idx] = { ...items[idx], ...updates, updatedAt: new Date().toISOString() };
    writeCollection(collection, items);
    return items[idx];
  },
  deleteById(collection, id) {
    const items = readCollection(collection);
    const filtered = items.filter((doc) => doc._id !== id);
    writeCollection(collection, filtered);
    return filtered.length !== items.length;
  },
  count(collection, predicate = () => true) {
    return readCollection(collection).filter(predicate).length;
  },
};

module.exports = jsonDb;
