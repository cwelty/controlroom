<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { socketService } from '$lib/services/socket';

	let { isRunning = $bindable(true) } = $props();

	function toggleRunning() {
		isRunning = !isRunning;
		if (isRunning) {
			socketService.start();
		} else {
			socketService.stop();
		}
	}

	function refreshBuffers() {
		socketService.refreshBuffers();
	}

	function handleStatusUpdate(status: string) {
		isRunning = status === 'started';
	}

	function handleControlResponse(response: string) {
		console.log('Control response:', response);
	}

	onMount(() => {
		socketService.onStatusUpdate(handleStatusUpdate);
		socketService.onControlResponse(handleControlResponse);
	});

	onDestroy(() => {
		socketService.offStatusUpdate(handleStatusUpdate);
		socketService.offControlResponse(handleControlResponse);
	});
</script>

<div class="main-buttons">
	<button class="btn btn-refresh" onclick={refreshBuffers}>
		Refresh Buffers
	</button>
	<button class="btn btn-toggle" class:running={isRunning} onclick={toggleRunning}>
		{isRunning ? 'Stop' : 'Start'}
	</button>
</div>

<style>
	.main-buttons {
		padding: 20px;
		display: flex;
		gap: 25px;
		justify-content: flex-start;
	}

	.btn {
		padding: 12px 35px;
		font-size: 16px;
		-webkit-text-stroke: 1px currentColor;
		text-transform: uppercase;
		border: 2px solid var(--border-color);
		border-radius: 8px;
		cursor: pointer;
		transition: all 0.2s;
		text-align: center;
	}

	.btn-toggle {
		width: 120px;
		padding-left: 0;
		padding-right: 0;
	}

	.btn:hover {
		opacity: 0.9;
		transform: translateY(-1px);
	}

	.btn:active {
		transform: translateY(0);
	}

	.btn-refresh {
		background: var(--orange);
		color: black;
	}

	.btn-toggle {
		background: var(--green-button);
		color: white;
	}

	.btn-toggle.running {
		background: var(--red-button);
		color: white;
	}
</style>
