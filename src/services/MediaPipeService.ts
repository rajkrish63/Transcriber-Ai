import { NativeModules } from 'react-native';

const { MediaPipeLLM } = NativeModules;

interface IMediaPipeLLM {
    initialize(modelPath: string): Promise<boolean>;
    generateResponse(prompt: string): Promise<string>;
    release(): Promise<boolean>;
}

export default MediaPipeLLM as IMediaPipeLLM;
