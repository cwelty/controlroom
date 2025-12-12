import { io, Socket } from 'socket.io-client';

interface Settings {
	modelSelection: string;
	modelFamily: string;
	inputDevice: string;
	outputDevice: string;
	modelSR: string;
	deviceSR: string;
	inputChannel: string;
	deviceBlocksize: string;
	passthroughDelay: string;
	modelWindowSize: string;
	inferencePer: string;
	normalizeInput: boolean;
	normTargetRms: string;
}

interface StemMapping {
	id: number;
	label: string;
	output: string;
}

interface PassthroughMapping {
	id: number;
	label: string;
	output: string;
}

interface LevelData {
	input: number;
	stemOutputs: number[];
	passthrough: number[];
}

interface PeakMetersData {
	input_ch_peak: number;
	stems_peak: Record<string, number>;
	passthrough_in_peak: Record<string, number>;
	passthrough_out_peak: Record<string, number>;
}

interface AudioDevice {
	id: number;
	name: string;
	max_input_channels?: number;
	max_output_channels?: number;
	hostapi: string;
}

interface DeviceList {
	inputs: AudioDevice[];
	outputs: AudioDevice[];
}

interface ModelInfo {
	info_json: {
		model_name: string;
		model_family: string;
		[key: string]: any;
	};
}

interface ModelIndex {
	[family: string]: {
		[modelName: string]: ModelInfo;
	};
}

interface BackendConfig {
	model_name: string;
	model_family: string;
	in_dev: number;
	out_dev: number;
	in_ch: number;
	device_sr: number;
	model_sr: number;
	stem_out_ch_mapping: Record<string, number[]>;
	passthrough_mapping: Record<string, number[]>;
	passthrough_delay: number;
	model_window: number;
	chunk_size: number;
	block_size: number;
	normalize_input: boolean;
	norm_target_rms: number;
}

class SocketService {
	private socket: Socket | null = null;
	private reconnectAttempts = 0;
	private maxReconnectAttempts = 5;
	private currentSettings: Settings | null = null;
	private currentStemMapping: StemMapping[] = [];
	private currentPassthroughMapping: PassthroughMapping[] = [];

	connect(url: string = 'http://localhost:8000'): Socket {
		if (this.socket?.connected) {
			console.log('Already connected to backend');
			return this.socket;
		}

		console.log('Connecting to backend at', url);
		this.socket = io(url, {
			reconnection: true,
			reconnectionDelay: 1000,
			reconnectionAttempts: this.maxReconnectAttempts
		});

		this.socket.on('connect', () => {
			console.log('Connected to backend successfully');
			this.reconnectAttempts = 0;
			this.requestDeviceList();
			this.requestPackagedModels();
		});

		this.socket.on('disconnect', () => {
			console.log('Disconnected from backend');
		});

		this.socket.on('connect_error', (error) => {
			console.error('Connection error:', error);
			this.reconnectAttempts++;
		});

		return this.socket;
	}

	disconnect(): void {
		if (this.socket) {
			this.socket.disconnect();
			this.socket = null;
		}
	}

	isConnected(): boolean {
		return this.socket?.connected ?? false;
	}

	requestDeviceList(): void {
		this.socket?.emit('list_devices', JSON.stringify({ method: 'GET' }));
	}

	requestStatus(): void {
		this.socket?.emit('status', JSON.stringify({ method: 'GET' }));
	}

	requestModelSR(): void {
		this.socket?.emit('model_sr', JSON.stringify({ method: 'GET' }));
	}

	requestDeviceSR(): void {
		this.socket?.emit('device_sr', JSON.stringify({ method: 'GET' }));
	}

	requestPackagedModels(): void {
		this.socket?.emit('packaged_models', JSON.stringify({ method: 'GET' }));
	}

	updateSettings(settings: Settings): void {
		this.currentSettings = settings;
	}

	updateStemMapping(mapping: StemMapping[]): void {
		this.currentStemMapping = mapping;
	}

	updatePassthroughMapping(mapping: PassthroughMapping[]): void {
		this.currentPassthroughMapping = mapping;
	}

	private buildConfig(): BackendConfig | null {
		if (!this.currentSettings) {
			console.error('Cannot build config: settings not set');
			return null;
		}

		const stemOutChMapping: Record<string, number[]> = {};
		this.currentStemMapping.forEach((stem) => {
			if (stem.output && stem.output !== 'None') {
				const outputMatch = stem.output.match(/Output (\d+)/);
				if (outputMatch) {
					const channelNum = parseInt(outputMatch[1], 10);
					stemOutChMapping[stem.id.toString()] = [channelNum];
				}
			}
		});

		const passthroughMapping: Record<string, number[]> = {};
		this.currentPassthroughMapping.forEach((pt) => {
			if (pt.output && pt.output !== 'None') {
				const outputMatch = pt.output.match(/Output (\d+)/);
				if (outputMatch) {
					const channelNum = parseInt(outputMatch[1], 10);
					passthroughMapping[pt.id.toString()] = [channelNum];
				}
			}
		});

		return {
			model_name: this.currentSettings.modelSelection,
			model_family: this.currentSettings.modelFamily,
			in_dev: parseInt(this.currentSettings.inputDevice, 10),
			out_dev: parseInt(this.currentSettings.outputDevice, 10),
			in_ch: parseInt(this.currentSettings.inputChannel, 10),
			device_sr: parseInt(this.currentSettings.deviceSR, 10),
			model_sr: parseInt(this.currentSettings.modelSR, 10),
			stem_out_ch_mapping: stemOutChMapping,
			passthrough_mapping: passthroughMapping,
			passthrough_delay: parseInt(this.currentSettings.passthroughDelay, 10),
			model_window: parseInt(this.currentSettings.modelWindowSize, 10),
			chunk_size: parseInt(this.currentSettings.inferencePer, 10),
			block_size: parseInt(this.currentSettings.deviceBlocksize, 10),
			normalize_input: this.currentSettings.normalizeInput,
			norm_target_rms: parseFloat(this.currentSettings.normTargetRms)
		};
	}

	start(): void {
		const config = this.buildConfig();
		if (!config) {
			console.error('Cannot start: invalid configuration');
			return;
		}

		const payload = {
			method: 'POST',
			state: 'start',
			config
		};

		console.log('Sending start command:', JSON.stringify(payload, null, 2));
		this.socket?.emit('control', JSON.stringify(payload));
	}

	stop(): void {
		this.socket?.emit('control', JSON.stringify({
			method: 'POST',
			state: 'stop'
		}));
	}

	refreshBuffers(): void {
		this.socket?.emit('control', JSON.stringify({
			method: 'POST',
			state: 'refresh'
		}));
	}

	onLevelsUpdate(callback: (data: LevelData) => void): void {
		this.socket?.on('levels:update', callback);
	}

	onDeviceList(callback: (data: DeviceList) => void): void {
		this.socket?.on('list_devices', callback);
	}

	onStatusUpdate(callback: (status: string) => void): void {
		this.socket?.on('status', callback);
	}

	onControlResponse(callback: (response: string) => void): void {
		this.socket?.on('control', callback);
	}

	onModelSR(callback: (sr: number) => void): void {
		this.socket?.on('model_sr', callback);
	}

	onDeviceSR(callback: (sr: number) => void): void {
		this.socket?.on('device_sr', callback);
	}

	onPackagedModels(callback: (models: ModelIndex) => void): void {
		this.socket?.on('packaged_models', callback);
	}

	onError(callback: (error: string) => void): void {
		this.socket?.on('error', callback);
	}

	offLevelsUpdate(callback: (data: LevelData) => void): void {
		this.socket?.off('levels:update', callback);
	}

	subscribePeakMeters(): void {
		this.socket?.emit('peak_meters_sub', JSON.stringify({ method: 'GET' }));
	}

	onPeakMeters(callback: (data: PeakMetersData) => void): void {
		this.socket?.on('peak_meters_sub', callback);
	}

	offPeakMeters(callback: (data: PeakMetersData) => void): void {
		this.socket?.off('peak_meters_sub', callback);
	}

	offDeviceList(callback: (data: DeviceList) => void): void {
		this.socket?.off('list_devices', callback);
	}

	offStatusUpdate(callback: (status: string) => void): void {
		this.socket?.off('status', callback);
	}

	offControlResponse(callback: (response: string) => void): void {
		this.socket?.off('control', callback);
	}

	offModelSR(callback: (sr: number) => void): void {
		this.socket?.off('model_sr', callback);
	}

	offDeviceSR(callback: (sr: number) => void): void {
		this.socket?.off('device_sr', callback);
	}

	offPackagedModels(callback: (models: ModelIndex) => void): void {
		this.socket?.off('packaged_models', callback);
	}

	offError(callback: (error: string) => void): void {
		this.socket?.off('error', callback);
	}
}

export const socketService = new SocketService();
export type { Settings, StemMapping, PassthroughMapping, LevelData, PeakMetersData, DeviceList, AudioDevice, ModelIndex, ModelInfo };
