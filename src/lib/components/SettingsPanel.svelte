<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { socketService } from '$lib/services/socket';
	import type { DeviceList, AudioDevice, ModelIndex } from '$lib/services/socket';
	import {
	selectedInputDeviceId,
	selectedOutputDeviceId,
	availableInputDevices as inputDevicesStore,
	availableOutputDevices as outputDevicesStore
} from '$lib/stores/deviceStore';

	let { activeTab = $bindable<'settings' | 'stem' | 'passthrough'>('settings') } = $props();

	let modelSelection = $state('');
	let modelFamily = $state('MixIt');
	let inputDevice = $state('0');
	let outputDevice = $state('0');
	let inputChannel = $state('0');
	let modelSR = $state('48000');
	let deviceSR = $state('48000');

	let showAdvanced = $state(false);
	let deviceBlocksize = $state('256');
	let passthroughDelay = $state('0');
	let modelWindowSize = $state('4096');
	let inferencePer = $state('1024');
	let normalizeInput = $state(false);
	let normTargetRms = $state('-15');

	let availableModels = $state<Array<{name: string, family: string}>>([]);
	let availableInputDevices = $state<AudioDevice[]>([]);
	let availableOutputDevices = $state<AudioDevice[]>([]);

	let settingsUpdateTimeout: ReturnType<typeof setTimeout> | null = null;

	function debounceSettingsUpdate() {
		if (settingsUpdateTimeout) {
			clearTimeout(settingsUpdateTimeout);
		}
		settingsUpdateTimeout = setTimeout(() => {
			socketService.updateSettings({
				modelSelection,
				modelFamily,
				inputDevice,
				outputDevice,
				modelSR,
				deviceSR,
				inputChannel,
				deviceBlocksize,
				passthroughDelay,
				modelWindowSize,
				inferencePer,
				normalizeInput,
				normTargetRms
			});
		}, 500);
	}

	$effect(() => {
		modelSelection;
		modelFamily;
		inputDevice;
		outputDevice;
		modelSR;
		deviceSR;
		inputChannel;
		deviceBlocksize;
		passthroughDelay;
		modelWindowSize;
		inferencePer;
		normalizeInput;
		normTargetRms;
		debounceSettingsUpdate();
	});

	function handleDeviceList(data: DeviceList) {
		if (data.inputs?.length) {
			availableInputDevices = data.inputs;
			inputDevicesStore.set(data.inputs);
			if (inputDevice === '0' && data.inputs.length > 0) {
				inputDevice = data.inputs[0].id.toString();
				selectedInputDeviceId.set(inputDevice);
			}
		}
		if (data.outputs?.length) {
			availableOutputDevices = data.outputs;
			outputDevicesStore.set(data.outputs);
			if (outputDevice === '0' && data.outputs.length > 0) {
				outputDevice = data.outputs[0].id.toString();
				selectedOutputDeviceId.set(outputDevice);
			}
		}
	}

	function handlePackagedModels(data: ModelIndex) {
		const models: Array<{name: string, family: string}> = [];
		for (const family in data) {
			for (const modelName in data[family]) {
				models.push({ name: modelName, family });
			}
		}
		availableModels = models;
		if (models.length > 0 && !modelSelection) {
			modelSelection = models[0].name;
			modelFamily = models[0].family;
		}
	}

	function handleModelChange(event: Event) {
		const target = event.target as HTMLSelectElement;
		modelSelection = target.value;
		const selectedModel = availableModels.find(m => m.name === target.value);
		if (selectedModel) {
			modelFamily = selectedModel.family;
		}
	}

	$effect(() => {
		inputDevice;
		selectedInputDeviceId.set(inputDevice);
	});

	$effect(() => {
		outputDevice;
		selectedOutputDeviceId.set(outputDevice);
	});

	onMount(() => {
		socketService.connect();
		socketService.onDeviceList(handleDeviceList);
		socketService.onPackagedModels(handlePackagedModels);
	});

	onDestroy(() => {
		socketService.offDeviceList(handleDeviceList);
		socketService.offPackagedModels(handlePackagedModels);
		if (settingsUpdateTimeout) {
			clearTimeout(settingsUpdateTimeout);
		}
	});
</script>

<div class="settings-panel">
	<div class="panel-header">
		<div class="tab-buttons">
			<button
				class="tab-btn"
				class:active={activeTab === 'settings'}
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
				onclick={() => activeTab = 'passthrough'}
			>
				Passthrough Mapping
			</button>
		</div>
	</div>

	<div class="panel-content">
		<div class="settings-grid">
			<label>Model Selection</label>
			<select value={modelSelection} onchange={handleModelChange}>
				{#each availableModels as model}
					<option value={model.name}>{model.name}</option>
				{/each}
			</select>

			<label>Input Device</label>
			<select bind:value={inputDevice}>
				{#each availableInputDevices as device}
					<option value={device.id.toString()}>{device.name}</option>
				{/each}
			</select>

			<label>Output Device</label>
			<select bind:value={outputDevice}>
				{#each availableOutputDevices as device}
					<option value={device.id.toString()}>{device.name}</option>
				{/each}
			</select>

			<label>Model SR</label>
			<input type="number" bind:value={modelSR} />

			<label>Device SR</label>
			<input type="number" bind:value={deviceSR} />

			<label>Input Channel</label>
			<select bind:value={inputChannel}>
				<option value="0">0</option>
				<option value="1">1</option>
				<option value="2">2</option>
				<option value="3">3</option>
			</select>
		</div>

		<div class="normalization-section">
			<div class="normalization-header">
				<span class="normalization-label">Input Normalization</span>
				<label class="switch">
					<input type="checkbox" bind:checked={normalizeInput} />
					<span class="slider"></span>
				</label>
				<span class="spacer"></span>
			</div>
			{#if normalizeInput}
				<div class="normalization-control">
					<label>Target RMS Level</label>
					<input
						type="number"
						class="db-input"
						bind:value={normTargetRms}
						min="-60"
						max="0"
						step="0.5"
					/>
					<span class="db-unit">dB</span>
				</div>
			{/if}
		</div>

		<div class="advanced-popup">
			<h3>Advanced Settings</h3>

			<div class="advanced-row">
				<label>Device Blocksize</label>
				<input type="text" bind:value={deviceBlocksize} />
				<span>samples</span>
			</div>

			<div class="advanced-row">
				<label>Passthrough Delay</label>
				<input type="text" bind:value={passthroughDelay} />
				<span>samples</span>
			</div>

			<div class="advanced-row">
				<label>Model Window Size</label>
				<input type="text" bind:value={modelWindowSize} />
				<span>samples</span>
			</div>

			<div class="advanced-row">
				<label>Inference Per</label>
				<input type="text" bind:value={inferencePer} />
				<span>samples</span>
			</div>
		</div>
	</div>
</div>

<style>
	.settings-panel {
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
		position: relative;
	}

	.settings-grid {
		display: grid;
		grid-template-columns: 0.35fr 1fr;
		gap: 10px 10px;
		align-items: center;
		margin-bottom: 15px;
	}

	label {
		font-size: 16px;
		color: var(--text-color);
	}

	select,
	.settings-grid input[type="number"] {
		padding: 5px 8px;
		font-size: 16px;
		border: 1px solid var(--border-color);
		border-radius: 3px;
		background: var(--bg-color);
		color: var(--text-color);
	}

	select {
		padding-right: 25px;
		appearance: none;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath fill='%23f09c23' d='M0 0l6 8 6-8z'/%3E%3C/svg%3E");
		background-repeat: no-repeat;
		background-position: right 6px center;
		cursor: pointer;
	}

	.value {
		padding: 5px 8px;
		font-size: 16px;
		background: transparent;
	}

	.advanced-btn {
		position: absolute;
		bottom: 20px;
		left: 20px;
		right: 20px;
		padding: 8px;
		background: transparent;
		border: 2px solid var(--border-color);
		border-radius: 5px;
		font-size: 16px;
		text-transform: uppercase;
		cursor: pointer;
	}

	.advanced-btn:hover {
		background: rgba(0, 0, 0, 0.05);
	}

	.advanced-popup {
		position: absolute;
		bottom: 20px;
		left: 20px;
		right: 20px;
		background: var(--bg-color);
		border: 2px solid var(--border-color);
		border-radius: 5px;
		padding: 15px;
	}

	.advanced-popup h3 {
		font-size: 16px;
		text-transform: uppercase;
		margin-bottom: 12px;
		color: var(--text-color);
	}

	.advanced-row {
		display: grid;
		grid-template-columns: 1fr auto auto;
		gap: 10px;
		align-items: center;
		margin-bottom: 8px;
	}

	.advanced-row:last-child {
		margin-bottom: 0;
	}

	.advanced-row label {
		font-size: 16px;
	}

	.advanced-row input {
		width: 80px;
		padding: 4px 6px;
		font-size: 16px;
		border: 1px solid var(--border-color);
		border-radius: 3px;
		text-align: center;
		background: var(--bg-color);
		color: var(--text-color);
	}

	.advanced-row span {
		font-size: 16px;
		width: 60px;
	}

	.normalization-section {
		border: 2px solid var(--border-color);
		border-radius: 5px;
		padding: 15px;
		margin-top: 10px;
		margin-bottom: 15px;
	}

	.normalization-header {
		display: grid;
		grid-template-columns: 1fr auto auto;
		gap: 10px;
		align-items: center;
	}

	.normalization-label {
		font-size: 16px;
		text-transform: uppercase;
		color: var(--text-color);
	}

	.switch {
		position: relative;
		display: inline-block;
		width: 56px;
		height: 24px;
	}

	.switch input {
		opacity: 0;
		width: 0;
		height: 0;
	}

	.slider {
		position: absolute;
		cursor: pointer;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: #333;
		transition: 0.3s;
		border-radius: 24px;
		border: 1px solid var(--border-color);
	}

	.slider:before {
		position: absolute;
		content: "";
		height: 16px;
		width: 16px;
		left: 3px;
		bottom: 3px;
		background-color: var(--gray);
		transition: 0.3s;
		border-radius: 50%;
	}

	.switch input:checked + .slider {
		background-color: var(--green-button);
		border-color: var(--orange);
	}

	.switch input:checked + .slider:before {
		transform: translateX(32px);
		background-color: white;
	}

	.normalization-control {
		display: grid;
		grid-template-columns: 1fr auto auto;
		gap: 10px;
		align-items: center;
		margin-top: 15px;
	}

	.normalization-control label {
		font-size: 16px;
	}

	.db-input {
		width: 80px;
		padding: 6px 8px;
		font-size: 16px;
		border: 1px solid var(--border-color);
		border-radius: 3px;
		text-align: center;
		background: var(--bg-color);
		color: var(--text-color);
	}

	.db-input::-webkit-inner-spin-button,
	.db-input::-webkit-outer-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}

	.db-input[type=number] {
		-moz-appearance: textfield;
		appearance: textfield;
	}

	.db-unit {
		font-size: 16px;
		color: var(--text-color);
		width: 60px;
	}

	.spacer {
		width: 60px;
	}
</style>
