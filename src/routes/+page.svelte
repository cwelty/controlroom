<script lang="ts">
	import Header from '$lib/components/Header.svelte';
	import LevelMeters from '$lib/components/LevelMeters.svelte';
	import SettingsPanel from '$lib/components/SettingsPanel.svelte';
	import StemOutMapping from '$lib/components/StemOutMapping.svelte';
	import PassthroughMapping from '$lib/components/PassthroughMapping.svelte';
	import MainButtons from '$lib/components/MainButtons.svelte';

	let activeTab = $state<'settings' | 'stem' | 'passthrough'>('settings');
	let isRunning = $state(false);
	let passthroughCount = $state(6);
</script>

<div class="app">
	<Header {isRunning} />

	<div class="main-content">
		<div class="left-section">
			<div class="left-panel">
				<div class:hidden={activeTab !== 'settings'}>
					<SettingsPanel bind:activeTab />
				</div>
				<div class:hidden={activeTab !== 'stem'}>
					<StemOutMapping bind:activeTab />
				</div>
				<div class:hidden={activeTab !== 'passthrough'}>
					<PassthroughMapping bind:activeTab bind:passthroughCount />
				</div>
			</div>
			<MainButtons bind:isRunning />
		</div>

		<LevelMeters {passthroughCount} />
	</div>
</div>

<style>
	.app {
		width: 100vw;
		height: 100vh;
		display: flex;
		flex-direction: column;
		background: var(--bg-color);
		overflow: auto;
	}

	.main-content {
		display: flex;
		flex: 1;
		gap: 20px;
		padding: 0 20px 20px 20px;
		justify-content: center;
		align-items: flex-start;
		min-height: 0;
	}

	.left-section {
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
	}

	.left-panel {
		flex-shrink: 0;
	}

	.hidden {
		display: none;
	}
</style>
