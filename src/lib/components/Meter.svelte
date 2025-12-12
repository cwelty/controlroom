<script lang="ts">
    let { state = true, meterLevel = 0 }: { state?: boolean; meterLevel?: number } = $props();
</script>

<div class="meter-container" class:muted={!state} style="--meter-level:{meterLevel}">
    <div class="meter" class:muted={!state}></div>
</div>

<style>
    .meter-container {
        --meter-level: 0;
        padding: 4px;
        width: fit-content;
        height: calc(100% - 8px);
        background: linear-gradient(0deg, #0d330d, #0d330d 70%, #404000 80%, #400000);
    }
    .meter-container.muted {
        background: rgb(12, 12, 12);
    }
    .meter {
        width: 2px;
        height: 100%;
        clip-path: polygon(0 calc(100% - var(--meter-level) * 100%),
            100% calc(100% - var(--meter-level) * 100%),
            100% 100%, 0% 100%);
        transition: clip-path .1s;
        background: linear-gradient(0deg, limegreen, limegreen 70%, yellow 80%, red);
    }
    .meter.muted {
        background: linear-gradient(0deg, rgb(50, 50, 50), grey 70%, grey 80%, white);
    }
</style>
