<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { socketService } from '$lib/services/socket';
	import type { PeakMetersData } from '$lib/services/socket';
	import Meter from './Meter.svelte';

	let { passthroughCount = 6 }: { passthroughCount?: number } = $props();

	const DB_MARKS = [0, 6, 12, 18, 24, 35, 45, 60];
	const DB_RANGE = 60;

	let inputLevel = $state(0);
	let stemLevels = $state([0, 0, 0, 0, 0, 0]);
	let passthroughLevels = $state<number[]>([]);

	let inputPeakDb = $state(-60);
	let stemPeakDbs = $state([-60, -60, -60, -60, -60, -60]);
	let passthroughPeakDbs = $state<number[]>([]);

	let metersRowEl: HTMLDivElement;

	$effect(() => {
		if (passthroughLevels.length !== passthroughCount) {
			passthroughLevels = Array(passthroughCount).fill(0);
			passthroughPeakDbs = Array(passthroughCount).fill(-60);
			setTimeout(() => {
				if (metersRowEl) {
					metersRowEl.scrollLeft = metersRowEl.scrollWidth;
				}
			}, 0);
		}
	});

	function dbToNormalized(db: number): number {
		if (!Number.isFinite(db) || db <= -DB_RANGE) return 0;
		if (db >= 0) return 1;
		return (db + DB_RANGE) / DB_RANGE;
	}

	function formatDb(db: number): string {
		if (!Number.isFinite(db) || db <= -DB_RANGE) return '-60.0';
		return Math.max(-DB_RANGE, Math.min(0, db)).toFixed(1);
	}

	let inputPeakDbDisplay = $derived(formatDb(inputPeakDb));
	let stemPeakDbsDisplay = $derived(stemPeakDbs.map(formatDb));
	let passthroughPeakDbsDisplay = $derived(passthroughPeakDbs.map(formatDb));

	function parseBackendData(data: unknown): PeakMetersData | null {
		let str: string;
		if (typeof data === 'string') {
			str = data;
		} else if (typeof data === 'object' && data !== null) {
			return data as PeakMetersData;
		} else {
			return null;
		}

		try {
			const cleanedStr = str
				.replace(/'/g, '"')
				.replace(/-inf/gi, '"-Infinity"')
				.replace(/(\{|,)\s*(\d+):/g, '$1"$2":');
			const parsed = JSON.parse(cleanedStr, (_key, value) => {
				if (value === '-Infinity') return -Infinity;
				return value;
			});
			return parsed;
		} catch {
			return null;
		}
	}

	function handlePeakMeters(data: unknown) {
		const parsed = parseBackendData(data);
		if (!parsed) return;

		if (parsed.input_ch_peak !== undefined) {
			const db = typeof parsed.input_ch_peak === 'string'
				? (parsed.input_ch_peak === '-Infinity' ? -Infinity : parseFloat(parsed.input_ch_peak))
				: parsed.input_ch_peak;
			inputLevel = dbToNormalized(db);
			inputPeakDb = db;
		}

		if (parsed.stems_peak) {
			const newLevels: number[] = [];
			const newPeaks: number[] = [];
			for (let i = 0; i < 6; i++) {
				const key = i.toString();
				const rawDb = parsed.stems_peak[key];
				const db = typeof rawDb === 'string'
					? (rawDb === '-Infinity' ? -Infinity : parseFloat(rawDb))
					: (rawDb ?? -Infinity);
				newLevels.push(dbToNormalized(db));
				newPeaks.push(db);
			}
			stemLevels = newLevels;
			stemPeakDbs = newPeaks;
		}

		if (parsed.passthrough_out_peak) {
			const keys = Object.keys(parsed.passthrough_out_peak).sort((a, b) => Number(a) - Number(b));
			const newLevels: number[] = [];
			const newPeaks: number[] = [];
			for (const key of keys) {
				const rawDb = parsed.passthrough_out_peak[key];
				const db = typeof rawDb === 'string'
					? (rawDb === '-Infinity' ? -Infinity : parseFloat(rawDb))
					: (rawDb ?? -Infinity);
				newLevels.push(dbToNormalized(db));
				newPeaks.push(db);
			}
			if (newLevels.length > 0) {
				passthroughLevels = newLevels;
				passthroughPeakDbs = newPeaks;
			}
		}
	}

	function setupPeakMeters() {
		socketService.subscribePeakMeters();
		socketService.onPeakMeters(handlePeakMeters);
	}

	onMount(() => {
		if (socketService.isConnected()) {
			setupPeakMeters();
		} else {
			const checkConnection = setInterval(() => {
				if (socketService.isConnected()) {
					clearInterval(checkConnection);
					setupPeakMeters();
				}
			}, 100);
			setTimeout(() => clearInterval(checkConnection), 10000);
		}
	});

	onDestroy(() => {
		socketService.offPeakMeters(handlePeakMeters);
	});
</script>

<div class="level-meters">
	<div class="meters-container">
		<div class="meters-row" bind:this={metersRowEl}>
			<div class="db-scale">
				{#each DB_MARKS as db}
					<div class="db-mark" style="top: {(db / DB_RANGE) * 100}%">
						<span class="db-label">{db === 0 ? '0' : `-${db}`}</span>
						<span class="db-tick"></span>
					</div>
				{/each}
			</div>

			<div class="meter-group input-group">
				<div class="meters-wrapper">
					<div class="meter-column">
						<div class="peak-value">{inputPeakDbDisplay}</div>
						<Meter meterLevel={inputLevel} state={true} />
					</div>
				</div>
				<span class="label">INPUT</span>
			</div>

			<div class="meter-group stem-group">
				<div class="meters-wrapper">
					{#each stemLevels as level, index (index)}
						<div class="meter-column">
							<div class="peak-value">{stemPeakDbsDisplay[index]}</div>
							<Meter meterLevel={level} state={true} />
							<div class="meter-number">{index + 1}</div>
						</div>
					{/each}
				</div>
				<span class="label">STEM OUTPUT</span>
			</div>

			<div class="meter-group passthrough-group">
				<div class="meters-wrapper">
					{#each passthroughLevels as level, index (index)}
						<div class="meter-column">
							<div class="peak-value">{passthroughPeakDbsDisplay[index]}</div>
							<Meter meterLevel={level} state={true} />
							<div class="meter-number">{index + 1}</div>
						</div>
					{/each}
				</div>
				<span class="label">PASS THROUGH</span>
			</div>
		</div>
	</div>
</div>

<style>
	.level-meters {
		background: var(--bg-color);
		padding: 20px;
		width: 850px;
		height: 730px;
		display: flex;
		flex-direction: column;
		border: 2px solid var(--border-color);
	}

	.meters-container {
		flex: 1;
		display: flex;
		flex-direction: column;
	}

	.meters-row {
		flex: 1;
		display: flex;
		position: relative;
		gap: 40px;
		overflow-x: auto;
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	.meters-row::-webkit-scrollbar {
		display: none;
	}

	.db-scale {
		width: 25px;
		position: relative;
		flex-shrink: 0;
		margin-top: 24px;
		margin-bottom: 20px;
	}

	.db-mark {
		position: absolute;
		right: 0;
		display: flex;
		align-items: center;
		transform: translateY(-50%);
	}

	.db-label {
		font-size: 9px;
		color: var(--text-color);
		text-align: right;
		width: 14px;
		margin-right: 3px;
	}

	.db-tick {
		width: 6px;
		height: 1px;
		background: var(--text-color);
	}

	.meter-group {
		display: flex;
		flex-direction: column;
		align-items: center;
		flex-shrink: 0;
	}

	.meters-wrapper {
		display: flex;
		gap: 8px;
		flex: 1;
	}

	.input-group {
		margin-left: 5px;
	}

	.meter-column {
		display: flex;
		flex-direction: column;
		align-items: center;
		height: 100%;
	}

	.peak-value {
		width: 35px;
		font-size: 9px;
		text-align: center;
		color: var(--text-color);
		background: #111;
		border: 1px solid var(--border-color);
		padding: 2px 2px;
		font-family: monospace;
		margin-bottom: 6px;
	}

	.meter-number {
		font-size: 9px;
		color: var(--text-color);
		text-align: center;
		margin-top: 4px;
	}

	.label {
		text-transform: uppercase;
		font-size: 10px;
		color: var(--text-color);
		font-weight: bold;
		text-align: center;
		margin-top: 12px;
		white-space: nowrap;
	}
</style>
