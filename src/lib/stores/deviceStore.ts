import { writable, derived } from 'svelte/store';
import type { AudioDevice } from '$lib/services/socket';

export const selectedInputDeviceId = writable<string>('0');
export const selectedOutputDeviceId = writable<string>('0');
export const availableInputDevices = writable<AudioDevice[]>([]);
export const availableOutputDevices = writable<AudioDevice[]>([]);

export const selectedInputDevice = derived(
	[selectedInputDeviceId, availableInputDevices],
	([$deviceId, $devices]) => {
		return $devices.find(d => d.id.toString() === $deviceId);
	}
);

export const selectedOutputDevice = derived(
	[selectedOutputDeviceId, availableOutputDevices],
	([$deviceId, $devices]) => {
		return $devices.find(d => d.id.toString() === $deviceId);
	}
);

export const maxInputChannels = derived(
	selectedInputDevice,
	($device) => {
		return $device?.max_input_channels || 0;
	}
);

export const maxOutputChannels = derived(
	selectedOutputDevice,
	($device) => {
		return $device?.max_output_channels || 0;
	}
);
