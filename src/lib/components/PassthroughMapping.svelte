<script lang="ts">
	import { socketService } from '$lib/services/socket';
	import {
		maxInputChannels,
		maxOutputChannels,
		selectedInputDevice,
		selectedOutputDevice
	} from '$lib/stores/deviceStore';

	let {
		activeTab = $bindable<'settings' | 'stem' | 'passthrough'>('passthrough'),
		passthroughCount = $bindable(6)
	} = $props();

	type PassthroughMapping = {
		id: number;
		inputChannel: string;
		outputChannel: string;
	};

	let mappings = $state<PassthroughMapping[]>([]);

	let previousMaxInput = $state(0);
	let previousMaxOutput = $state(0);

	$effect(() => {
		const maxIn = $maxInputChannels;
		const maxOut = $maxOutputChannels;
		if (maxIn > 0 && maxOut > 0 && (maxIn !== previousMaxInput || maxOut !== previousMaxOutput)) {
			const maxMappings = Math.min(maxIn, maxOut);
			if (mappings.length === 0) {
				mappings = Array.from({ length: maxMappings }, (_, i) => ({
					id: i + 1,
					inputChannel: `Input ${i + 1}`,
					outputChannel: `Output ${i + 1}`
				}));
			} else {
				mappings = mappings.filter((m, i) => {
					const inputNum = parseInt(m.inputChannel.replace('Input ', ''), 10);
					const outputNum = parseInt(m.outputChannel.replace('Output ', ''), 10);
					return inputNum <= maxIn && outputNum <= maxOut;
				}).map(m => {
					const inputNum = parseInt(m.inputChannel.replace('Input ', ''), 10);
					const outputNum = parseInt(m.outputChannel.replace('Output ', ''), 10);
					return {
						...m,
						inputChannel: inputNum <= maxIn ? m.inputChannel : `Input 1`,
						outputChannel: outputNum <= maxOut ? m.outputChannel : `Output 1`
					};
				});
			}
			previousMaxInput = maxIn;
			previousMaxOutput = maxOut;
		}
	});

	let inputOptions = $derived(Array.from({ length: $maxInputChannels }, (_, i) => `Input ${i + 1}`));
	let outputOptions = $derived(Array.from({ length: $maxOutputChannels }, (_, i) => `Output ${i + 1}`));

	let inputDeviceName = $derived($selectedInputDevice?.name ?? 'No device');
	let outputDeviceName = $derived($selectedOutputDevice?.name ?? 'No device');

	function normalizeInput(value: string): string {
		if (!value) return 'Input 1';
		const numMatch = value.match(/^\d+$/);
		if (numMatch) {
			const num = parseInt(numMatch[0], 10);
			if (num >= 1 && num <= $maxInputChannels) {
				return `Input ${num}`;
			}
		}
		if (value.startsWith('Input ')) {
			const num = parseInt(value.substring(6), 10);
			if (num >= 1 && num <= $maxInputChannels) {
				return value;
			}
		}
		return 'Input 1';
	}

	function normalizeOutput(value: string): string {
		if (!value) return 'Output 1';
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
		return 'Output 1';
	}

	let inputSearchTerms = $state<Record<number, string>>({});
	let outputSearchTerms = $state<Record<number, string>>({});
	let showInputDropdowns = $state<Record<number, boolean>>({});
	let showOutputDropdowns = $state<Record<number, boolean>>({});

	let mappingsListEl: HTMLDivElement;

	function handleInputFocus(id: number, type: 'input' | 'output') {
		if (type === 'input') {
			showInputDropdowns[id] = true;
		} else {
			showOutputDropdowns[id] = true;
		}
	}

	function handleInputBlur(id: number, type: 'input' | 'output') {
		setTimeout(() => {
			const mapping = mappings.find(m => m.id === id);
			if (mapping) {
				if (type === 'input' && inputSearchTerms[id]) {
					mapping.inputChannel = normalizeInput(inputSearchTerms[id]);
					mappings = [...mappings];
					inputSearchTerms[id] = '';
				} else if (type === 'output' && outputSearchTerms[id]) {
					mapping.outputChannel = normalizeOutput(outputSearchTerms[id]);
					mappings = [...mappings];
					outputSearchTerms[id] = '';
				}
			}
			if (type === 'input') {
				showInputDropdowns[id] = false;
			} else {
				showOutputDropdowns[id] = false;
			}
		}, 200);
	}

	function selectInputOption(id: number, option: string) {
		const mapping = mappings.find(m => m.id === id);
		if (mapping) {
			mapping.inputChannel = option;
			mappings = [...mappings];
		}
		inputSearchTerms[id] = '';
		showInputDropdowns[id] = false;
	}

	function selectOutputOption(id: number, option: string) {
		const mapping = mappings.find(m => m.id === id);
		if (mapping) {
			mapping.outputChannel = option;
			mappings = [...mappings];
		}
		outputSearchTerms[id] = '';
		showOutputDropdowns[id] = false;
	}

	function getFilteredInputOptions(id: number): string[] {
		const term = (inputSearchTerms[id] || '').toLowerCase();
		if (!term) return inputOptions.slice(0, 50);
		return inputOptions.filter(opt => opt.toLowerCase().includes(term)).slice(0, 50);
	}

	function getFilteredOutputOptions(id: number): string[] {
		const term = (outputSearchTerms[id] || '').toLowerCase();
		if (!term) return outputOptions.slice(0, 50);
		return outputOptions.filter(opt => opt.toLowerCase().includes(term)).slice(0, 50);
	}

	$effect(() => {
		passthroughCount = mappings.length;
		socketService.updatePassthroughMapping(mappings.map(m => ({
			id: m.id,
			label: m.inputChannel,
			output: m.outputChannel
		})));
	});

	function addMapping() {
		const newId = Math.max(...mappings.map(m => m.id), 0) + 1;
		mappings = [...mappings, {
			id: newId,
			inputChannel: 'Input 1',
			outputChannel: 'Output 1'
		}];
		setTimeout(() => {
			if (mappingsListEl) {
				mappingsListEl.scrollTop = mappingsListEl.scrollHeight;
			}
		}, 0);
	}

	function setMappingCount(targetCount: number) {
		if (targetCount === mappings.length) return;

		if (targetCount > mappings.length) {
			const toAdd = targetCount - mappings.length;
			const newMappings = [...mappings];

			for (let i = 0; i < toAdd; i++) {
				const newId = Math.max(...newMappings.map(m => m.id), 0) + 1;
				newMappings.push({
					id: newId,
					inputChannel: 'Input 1',
					outputChannel: 'Output 1'
				});
			}

			mappings = newMappings;
			setTimeout(() => {
				if (mappingsListEl) {
					mappingsListEl.scrollTop = mappingsListEl.scrollHeight;
				}
			}, 0);
		} else {
			mappings = mappings.slice(0, targetCount);
		}
	}

	function removeMapping(id: number) {
		mappings = mappings.filter(m => m.id !== id);
	}
</script>

<div class="passthrough-mapping">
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
				onclick={() => activeTab = 'stem'}
			>
				Stem Out Mapping
			</button>
			<button
				class="tab-btn"
				class:active={activeTab === 'passthrough'}
				onclick={() => activeTab = 'passthrough'}
			>
				Passthrough Mapping
			</button>
		</div>
	</div>

	<div class="panel-content">
		<div class="device-info">
			<div class="device-row">
				<span class="device-label">Input:</span>
				<span class="device-name">{inputDeviceName}</span>
				<span class="channel-count">({$maxInputChannels} ch)</span>
			</div>
			<div class="device-row">
				<span class="device-label">Output:</span>
				<span class="device-name">{outputDeviceName}</span>
				<span class="channel-count">({$maxOutputChannels} ch)</span>
			</div>
		</div>

		<div class="mapping-header">
			<div class="header-number"></div>
			<div class="header-label">Input Channel</div>
			<div class="header-arrow"></div>
			<div class="header-label">Output Channel</div>
			<div class="header-spacer"></div>
		</div>

		<div class="mappings-list" bind:this={mappingsListEl}>
			{#each mappings as mapping, index (mapping.id)}
				<div class="mapping-row">
					<div class="row-number">{index + 1}</div>
					<div class="autocomplete-container">
						<input
							type="text"
							class="autocomplete-input"
							placeholder={mapping.inputChannel}
							bind:value={inputSearchTerms[mapping.id]}
							onfocus={() => handleInputFocus(mapping.id, 'input')}
							onblur={() => handleInputBlur(mapping.id, 'input')}
						/>
						{#if showInputDropdowns[mapping.id]}
							<div class="autocomplete-dropdown">
								{#each getFilteredInputOptions(mapping.id) as option}
									<button
										class="autocomplete-option"
										class:selected={option === mapping.inputChannel}
										onmousedown={() => selectInputOption(mapping.id, option)}
									>
										{option}
									</button>
								{/each}
							</div>
						{/if}
					</div>

					<div class="arrow">→</div>

					<div class="autocomplete-container">
						<input
							type="text"
							class="autocomplete-input"
							placeholder={mapping.outputChannel}
							bind:value={outputSearchTerms[mapping.id]}
							onfocus={() => handleInputFocus(mapping.id, 'output')}
							onblur={() => handleInputBlur(mapping.id, 'output')}
						/>
						{#if showOutputDropdowns[mapping.id]}
							<div class="autocomplete-dropdown">
								{#each getFilteredOutputOptions(mapping.id) as option}
									<button
										class="autocomplete-option"
										class:selected={option === mapping.outputChannel}
										onmousedown={() => selectOutputOption(mapping.id, option)}
									>
										{option}
									</button>
								{/each}
							</div>
						{/if}
					</div>

					<button class="remove-btn" onclick={() => removeMapping(mapping.id)}>
						<span class="remove-icon">−</span>
					</button>
				</div>
			{/each}
		</div>

		<div class="add-controls">
			<button class="add-btn" onclick={addMapping}>
				+ Add Pass Through
			</button>
			<div class="batch-input-container">
				<span class="batch-label">Set to...</span>
				<input
					type="number"
					class="batch-input"
					min="0"
					max="512"
					value={mappings.length}
					onkeydown={(e) => {
						if (e.key === 'Enter') {
							const target = e.target as HTMLInputElement;
							const value = parseInt(target.value);
							if (value >= 0 && value <= 512) {
								setMappingCount(value);
							}
							target.blur();
						}
					}}
					onblur={(e) => {
						const target = e.target as HTMLInputElement;
						const value = parseInt(target.value);
						if (value >= 0 && value <= 512) {
							setMappingCount(value);
						} else {
							target.value = String(mappings.length);
						}
					}}
				/>
			</div>
		</div>
	</div>
</div>

<style>
	.passthrough-mapping {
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
		display: flex;
		flex-direction: column;
	}

	.device-info {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin-bottom: 15px;
		padding: 8px 10px;
		background: rgba(0, 0, 0, 0.2);
		border-radius: 4px;
		font-size: 12px;
	}

	.device-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.device-label {
		color: var(--text-color);
		opacity: 0.7;
		width: 50px;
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

	.mapping-header {
		display: grid;
		grid-template-columns: 30px 1fr auto 1fr auto;
		gap: 12px;
		margin-bottom: 20px;
		align-items: center;
	}

	.header-number {
		width: 30px;
	}

	.header-label {
		font-size: 16px;
		text-transform: uppercase;
		text-align: center;
		padding: 8px;
		background: transparent;
		color: var(--text-color);
		border-radius: 3px;
	}

	.header-arrow {
		width: 30px;
	}

	.header-spacer {
		width: 28px;
	}

	.mappings-list {
		flex: 1;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin-bottom: 15px;
	}

	.mapping-row {
		display: grid;
		grid-template-columns: 30px 1fr auto 1fr auto;
		gap: 12px;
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
		padding: 6px 10px;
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

	.arrow {
		font-size: 16px;
		width: 30px;
		text-align: center;
		color: var(--text-color);
	}

	.remove-btn {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: var(--red-button);
		border: none;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: all 0.2s;
	}

	.remove-btn:hover {
		opacity: 0.8;
		transform: scale(1.1);
	}

	.remove-icon {
		color: white;
		font-size: 16px;
		line-height: 1;
	}

	.add-controls {
		display: flex;
		gap: 10px;
	}

	.add-btn {
		flex: 1;
		padding: 10px;
		background: var(--bg-color);
		border: 2px solid var(--border-color);
		border-radius: 5px;
		font-size: 16px;
		-webkit-text-stroke: 1px currentColor;
		text-transform: uppercase;
		cursor: pointer;
		transition: all 0.2s;
		color: var(--text-color);
	}

	.add-btn:hover {
		background: #222;
	}

	.batch-input-container {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 10px;
		background: var(--bg-color);
		border: 2px solid var(--border-color);
		border-radius: 5px;
		min-width: 140px;
	}

	.batch-label {
		font-size: 14px;
		text-transform: uppercase;
		color: var(--text-color);
		white-space: nowrap;
	}

	.batch-input {
		width: 50px;
		padding: 8px 4px;
		background: transparent;
		border: none;
		font-size: 16px;
		color: var(--text-color);
		text-align: center;
	}

	.batch-input::-webkit-outer-spin-button,
	.batch-input::-webkit-inner-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}

	.batch-input[type=number] {
		-moz-appearance: textfield;
	}

	.batch-input::placeholder {
		color: var(--text-color);
		opacity: 0.5;
	}

	.batch-input:focus {
		outline: none;
	}
</style>
