// Run with: node scripts/test-storage-eviction.mjs
import assert from "node:assert/strict";

// Minimal localStorage with a size limit; methods live on the prototype so Object.keys() sees only stored keys.
class FakeStorage {
	getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; }
	removeItem(k) { delete this[k]; }
	setItem(k, v) {
		const others = Object.keys(this).filter((key) => key !== k).reduce((n, key) => n + key.length + this[key].length, 0);
		if (others + k.length + String(v).length > 1000) {
			throw Object.assign(new Error("full"), { name: "QuotaExceededError", code: 22 });
		}
		this[k] = String(v);
	}
}
globalThis.localStorage = new FakeStorage();

const { localStore, note_backup_saved, remove_oldest_backup } = await import("../src/storage.js");

// Same loop as LocalSession.save_image_to_storage_immediately.
const save = (key, payload) => new Promise((resolve) => {
	const attempt = () => localStore.set(key, payload, (err) => {
		if (!err) { note_backup_saved(key); return resolve("saved"); }
		if (err.quotaExceeded && remove_oldest_backup(key)) { return attempt(); }
		resolve("warn");
	});
	attempt();
});

localStorage.setItem("image#legacy", JSON.stringify("x".repeat(100))); // saved before times were recorded
localStorage.setItem("other-setting", "keep");
assert.equal(await save("image#a", "a".repeat(250)), "saved");
await new Promise((r) => setTimeout(r, 5));
assert.equal(await save("image#b", "b".repeat(250)), "saved");
await new Promise((r) => setTimeout(r, 5));

// Doesn't fit: legacy goes first, then the oldest timed backup (a). b and non-image keys stay.
assert.equal(await save("image#c", "c".repeat(400)), "saved");
assert.equal(localStorage.getItem("image#legacy"), null);
assert.equal(localStorage.getItem("image#a"), null);
assert.ok(localStorage.getItem("image#b"));
assert.equal(localStorage.getItem("other-setting"), "keep");

// Re-saving the current document never evicts itself; too big on its own still warns.
assert.equal(await save("image#c", "c".repeat(2000)), "warn");
assert.ok(localStorage.getItem("image#c"));

console.log("storage eviction tests passed");
