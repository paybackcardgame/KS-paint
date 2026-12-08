// @ts-check

/** Extra ImageData copies gif.js keeps for every frame. */
const DEFAULT_MAX_COPY_BYTES = 64 * 1024 * 1024;
const DEFAULT_MAX_DIMENSION = 1280;
/** Kept for callers; frames are no longer dropped to meet this cap. */
const DEFAULT_MAX_FRAMES = Infinity;
/** Frame duration for Render History As GIF. GIF stores delay in 1/100s, so 3 = 30ms. */
const HISTORY_GIF_FRAME_DELAY_MS = 30;

/**
 * @param {unknown} error
 * @returns {boolean}
 */
function is_out_of_memory_error(error) {
	if (!error) {
		return false;
	}
	const name = /** @type {{name?: string}} */ (error).name;
	const message = String(/** @type {{message?: string}} */ (error).message || error);
	return name === "RangeError" ||
		/out of memory/i.test(message) ||
		/allocation failed/i.test(message) ||
		/Maximum call stack/i.test(message);
}

/**
 * Keep the first and last frames, drop every other in-between frame.
 * @param {number[]} indices
 * @returns {number[]}
 */
function drop_every_other_indices(indices) {
	if (indices.length <= 2) {
		return indices.slice();
	}
	/** @type {number[]} */
	const kept = [];
	for (let i = 0; i < indices.length; i++) {
		if (i % 2 === 0) {
			kept.push(indices[i]);
		}
	}
	const last = indices[indices.length - 1];
	if (kept[kept.length - 1] !== last) {
		kept.push(last);
	}
	return kept;
}

/**
 * Evenly spaced indices that always include the first and last frame.
 * @param {number} length
 * @param {number} max_count
 * @returns {number[]}
 */
function subsample_indices(length, max_count) {
	const count = Math.max(0, length | 0);
	const cap = Math.max(0, max_count | 0);
	if (count <= 0 || cap <= 0) {
		return [];
	}
	if (count <= cap) {
		return Array.from({ length: count }, (_, i) => i);
	}
	if (cap === 1) {
		return [count - 1];
	}
	const indices = [];
	for (let i = 0; i < cap; i++) {
		indices.push(Math.round(i * (count - 1) / (cap - 1)));
	}
	return [...new Set(indices)];
}

/**
 * @typedef {object} HistoryGifPlan
 * @property {number} width
 * @property {number} height
 * @property {number[]} frame_indices
 * @property {boolean} scaled
 * @property {boolean} subsampled
 */

/**
 * Plan a history GIF at the document's exact resolution with every history frame.
 * The legacy limit options remain accepted for caller compatibility, but intentionally
 * do not change the dimensions or drop frames.
 * @param {object} options
 * @param {number} options.frame_count
 * @param {number} options.width
 * @param {number} options.height
 * @param {number=} options.max_copy_bytes
 * @param {number=} options.max_dimension
 * @param {number=} options.max_frames unused; all frames are kept
 * @returns {HistoryGifPlan}
 */
function plan_history_gif({
	frame_count,
	width,
	height,
}) {
	const source_width = Math.max(1, Math.round(Number(width) || 1));
	const source_height = Math.max(1, Math.round(Number(height) || 1));
	const count = Math.max(0, frame_count | 0);
	const frame_indices = Array.from({ length: count }, (_, i) => i);

	return {
		width: source_width,
		height: source_height,
		frame_indices,
		scaled: false,
		subsampled: false,
	};
}

export {
	DEFAULT_MAX_COPY_BYTES,
	DEFAULT_MAX_DIMENSION,
	DEFAULT_MAX_FRAMES,
	HISTORY_GIF_FRAME_DELAY_MS,
	drop_every_other_indices,
	is_out_of_memory_error,
	plan_history_gif,
	subsample_indices
};
