<script lang="ts">
	import { socketService } from '$lib/services/socket';
	import { maxOutputChannels, selectedOutputDevice } from '$lib/stores/deviceStore';

	let { activeTab = $bindable<'settings' | 'stem' | 'passthrough'>('stem') } = $props();

	let stemOutputs = $state([
		{ id: 0, label: 'Stem Output 0', output: 'None' },
		{ id: 1, label: 'Stem Output 1', output: 'None' },
		{ id: 2, label: 'Stem Output 2', output: 'None' },
		{ id: 3, label: 'Stem Output 3', output: 'None' },
		{ id: 4, label: 'Stem Output 4', output: 'None' },
		{ id: 5, label: 'Stem Output 5', output: 'None' }
	]);

	let previousMaxChannels = $state(0);

	$effect(() => {
		const maxCh = $maxOutputChannels;
		if (maxCh > 0 && maxCh !== previousMaxChannels) {
			stemOutputs = stemOutputs.map((stem, i) => {
				const desiredOutput = i + 1;
				if (desiredOutput <= maxCh) {
					return { ...stem, output: `Output ${desiredOutput}` };
				}
				return { ...stem, output: 'None' };
			});
			previousMaxChannels = maxCh;
		}
	});

	let outputOptions = $derived(['None', ...Array.from({ length: $maxOutputChannels }, (_, i) => `Output ${i + 1}`)]);

	let usedOutputs = $derived(
		stemOutputs
			.map(s => s.output)
			.filter(o => o !== 'None')
	);

	let deviceName = $derived($selectedOutputDevice?.name ?? 'No device selected');

	function getAvailableOutputs(currentOutput: string): string[] {
		return outputOptions.filter(opt =>
			opt === 'None' || opt === currentOutput || !usedOutputs.includes(opt)
		);
	}

	function normalizeOutput(value: string): string {
		if (!value || value === 'None') return 'None';
		const numMatch = value.match(/^\d+$/);
		if (numMatch) {
			const num = parseInt(numMatch[0], 10);
			if (num >= 1 && num <= $maxOutputChannels) {
				return `Output ${num}`;
			}
		}
		if (value.startsWith('Output ')) {
			const num = parseInt(value.substring(7), 10);
			if (num >= 1 && num <= $maxOutputChannels) {
				return value;
			}
		}
		return 'None';
	}

	let searchTerms = $state<Record<number, string>>({});
	let showDropdowns = $state<Record<number, boolean>>({});

	function handleInputFocus(id: number) {
		showDropdowns[id] = true;
	}

	function handleInputChange(id: number, value: string) {
		searchTerms[id] = value;

		const numMatch = value.match(/^[1-6]$/);
		if (numMatch) {
			const num = parseInt(numMatch[0], 10);
			if (num >= 1 && num <= 6) {
				const stem = stemOutputs.find(s => s.id === id);
				if (stem) {
					stem.output = `Output ${num}`;
					stemOutputs = [...stemOutputs];
					searchTerms[id] = '';
					showDropdowns[id] = false;
				}
			}
		}
	}

	function handleInputBlur(id: number) {
		setTimeout(() => {
			const stem = stemOutputs.find(s => s.id === id);
			if (stem && searchTerms[id]) {
				const normalized = normalizeOutput(searchTerms[id]);
				stem.output = normalized;
				stemOutputs = [...stemOutputs];
			}
			searchTerms[id] = '';
			showDropdowns[id] = false;
		}, 200);
	}

	function selectOption(id: number, option: string) {
		const stem = stemOutputs.find(s => s.id === id);
		if (stem) {
			stem.output = option;
			stemOutputs = [...stemOutputs];
		}
		searchTerms[id] = '';
		showDropdowns[id] = false;
	}

	function getFilteredOptions(id: number, currentOutput: string): string[] {
		const available = getAvailableOutputs(currentOutput);
		const term = (searchTerms[id] || '').toLowerCase();
		if (!term) return available;
		return available.filter(opt => opt.toLowerCase().includes(term));
	}

	$effect(() => {
		stemOutputs;
		socketService.updateStemMapping(stemOutputs);
	});
</script>

<div class="stem-mapping">
	<div class="panel-header">
		<div class="tab-buttons">
			<button
				class="tab-btn"
				onclick={() => activeTab = 'settings'}
			>
				Settings
			</button>
			<button
				class="tab-btn"
				class:active={activeTab === 'stem'}
				onclick={() => activeTab = 'stem'}
			>
				Stem Out Mapping
			</button>
			<button
				class="tab-btn"
				onclick={() => activeTab = 'passthrough'}
			>
				Passthrough Mapping
			</button>
		</div>
	</div>

	<div class="panel-content">
		<div class="device-info">
			<span class="device-label">Output:</span>
			<span class="device-name">{deviceName}</span>
			<span class="channel-count">({$maxOutputChannels} ch)</span>
		</div>
		<div class="mappings">
			{#each stemOutputs as stem, index (stem.id)}
				<div class="row-number">{index + 1}</div>
				<div class="autocomplete-container">
					<input
						type="text"
						class="autocomplete-input"
						placeholder={stem.output}
						value={searchTerms[stem.id] || ''}
						oninput={(e) => handleInputChange(stem.id, e.currentTarget.value)}
						onfocus={() => handleInputFocus(stem.id)}
						onblur={() => handleInputBlur(stem.id)}
					/>
					{#if showDropdowns[stem.id]}
						<div class="autocomplete-dropdown">
							{#each getFilteredOptions(stem.id, stem.output) as option}
								<button
									class="autocomplete-option"
									class:selected={option === stem.output}
									class:disabled={option !== 'None' && option !== stem.output && usedOutputs.includes(option)}
									onmousedown={() => selectOption(stem.id, option)}
								>
									{option}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/each}
		</div>
	</div>
</div>

<style>
	.stem-mapping {
		background: var(--bg-color);
		width: 550px;
		height: 730px;
		display: flex;
		flex-direction: column;
		border: 2px solid var(--border-color);
	}

	.panel-header {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		padding: 10px 10px 0 10px;
		gap: 5px;
	}

	.tab-buttons {
		display: flex;
		gap: 5px;
		flex: 1;
	}

	.tab-btn {
		padding: 8px 15px;
		background: var(--bg-color);
		border: 2px solid var(--border-color);
		border-radius: 5px 5px 0 0;
		font-size: 16px;
		-webkit-text-stroke: 1px currentColor;
		text-transform: uppercase;
		cursor: pointer;
		transition: all 0.2s;
		position: relative;
		color: var(--text-color);
		flex: 1;
		text-align: center;
	}

	.tab-btn:hover:not(.active) {
		background: #222;
	}

	.tab-btn.active {
		background: var(--bg-color);
		border-bottom-color: var(--bg-color);
	}

	.panel-content {
		flex: 1;
		padding: 20px;
		border: 2px solid var(--border-color);
		border-top: none;
		margin: 0 10px 10px 10px;
		border-radius: 0 5px 5px 5px;
		background: transparent;
		overflow-y: auto;
	}

	.device-info {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 15px;
		padding: 8px 10px;
		background: rgba(0, 0, 0, 0.2);
		border-radius: 4px;
		font-size: 13px;
	}

	.device-label {
		color: var(--text-color);
		opacity: 0.7;
	}

	.device-name {
		color: var(--text-color);
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.channel-count {
		color: var(--green);
		font-weight: bold;
	}

	.mappings {
		display: grid;
		grid-template-columns: 30px 1fr;
		gap: 10px 10px;
		align-items: center;
	}

	.row-number {
		width: 30px;
		text-align: center;
		font-size: 14px;
		color: var(--text-color);
	}

	.autocomplete-container {
		position: relative;
	}

	.autocomplete-input {
		width: 100%;
		padding: 5px 8px;
		font-size: 16px;
		border: 1px solid var(--border-color);
		border-radius: 3px;
		background: var(--bg-color);
		color: var(--text-color);
	}

	.autocomplete-input::placeholder {
		color: var(--text-color);
		opacity: 1;
	}

	.autocomplete-dropdown {
		position: absolute;
		top: 100%;
		left: 0;
		right: 0;
		max-height: 200px;
		overflow-y: auto;
		background: var(--bg-color);
		border: 1px solid var(--border-color);
		border-radius: 3px;
		z-index: 100;
	}

	.autocomplete-option {
		display: block;
		width: 100%;
		padding: 6px 8px;
		text-align: left;
		background: none;
		border: none;
		color: var(--text-color);
		font-size: 14px;
		cursor: pointer;
	}

	.autocomplete-option:hover {
		background: #333;
	}

	.autocomplete-option.selected {
		background: var(--border-color);
		color: black;
	}

	.autocomplete-option.disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
</style>
