import assert from 'node:assert/strict';
import { getRootDomain } from '../src/utils/domain.ts';

assert.equal(getRootDomain('https://www.docs.example.com/path'), 'example.com');
assert.equal(getRootDomain('https://127.0.0.1:5173'), '127.0.0.1');
assert.equal(getRootDomain('https://localhost:5173'), 'localhost');
assert.equal(getRootDomain('chrome://settings'), null);
