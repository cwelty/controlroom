<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { socketService } from '$lib/services/socket';

	let { isRunning = $bindable(true) } = $props();
	let isConnected = $state(false);

	let connectionCheckInterval: ReturnType<typeof setInterval> | null = null;

	function checkConnection() {
		isConnected = socketService.isConnected();
	}

	onMount(() => {
		checkConnection();
		connectionCheckInterval = setInterval(checkConnection, 1000);
	});

	onDestroy(() => {
		if (connectionCheckInterval) {
			clearInterval(connectionCheckInterval);
		}
	});
</script>

<header>
	<h1>
		<span class="title">Model Streamer</span>
		<span class="connection" class:connected={isConnected}>{isConnected ? '●' : '○'}</span>
	</h1>
</header>

<style>
	header {
		padding: 40px 20px 10px 20px;
	}

	h1 {
		font-size: 24px;
		text-transform: uppercase;
		display: flex;
		gap: 12px;
		align-items: center;
		justify-content: center;
	}

	.title {
		color: var(--text-color);
	}

	.status {
		color: #d00;
	}

	.status.running {
		color: var(--green);
	}

	.connection {
		color: var(--red);
		font-size: 16px;
	}

	.connection.connected {
		color: var(--green);
	}
</style>
